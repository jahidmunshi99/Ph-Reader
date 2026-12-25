//! Printing on Windows with GDI, which every printer driver understands.
//!
//! Windows offers this only as C functions, so this is the one file of the app with `unsafe`. Every
//! such block says why it is sound. Text goes in as UTF-16 with a zero at the end, every buffer is as
//! large as Windows asked for, and what is opened is closed by a `Drop`.
#![allow(unsafe_code)]

use std::os::windows::ffi::OsStrExt;
use std::ptr::{null, null_mut};

use windows_sys::Win32::Foundation::{ERROR_CANCELLED, ERROR_PRINT_CANCELLED, GetLastError};
use windows_sys::Win32::Graphics::Gdi::{
    BI_RGB, BITMAPINFO, BITMAPINFOHEADER, CreateDCW, CreateICW, DEVMODEW, DIB_RGB_COLORS,
    DM_COLLATE, DM_COLOR, DM_COPIES, DM_DUPLEX, DM_IN_BUFFER, DM_ORIENTATION, DM_OUT_BUFFER,
    DM_PAPERSIZE, DM_SCALE, DMCOLLATE_TRUE, DMCOLOR_COLOR, DMCOLOR_MONOCHROME, DMDUP_HORIZONTAL,
    DMDUP_SIMPLEX, DMDUP_VERTICAL, DMORIENT_LANDSCAPE, DMORIENT_PORTRAIT, DeleteDC, GetDeviceCaps,
    HALFTONE, HDC, HORZRES, LOGPIXELSX, LOGPIXELSY, PHYSICALHEIGHT, PHYSICALOFFSETX,
    PHYSICALOFFSETY, PHYSICALWIDTH, ResetDCW, SRCCOPY, SetBrushOrgEx, SetStretchBltMode,
    StretchDIBits, VERTRES,
};
use windows_sys::Win32::Graphics::Printing::{
    ClosePrinter, DocumentPropertiesW, EnumPrintersW, GetDefaultPrinterW, OpenPrinterW,
    PRINTER_ATTRIBUTE_WORK_OFFLINE, PRINTER_ENUM_CONNECTIONS, PRINTER_ENUM_LOCAL, PRINTER_HANDLE,
    PRINTER_INFO_2W, PRINTER_STATUS_DOOR_OPEN, PRINTER_STATUS_ERROR, PRINTER_STATUS_NO_TONER,
    PRINTER_STATUS_NOT_AVAILABLE, PRINTER_STATUS_OFFLINE, PRINTER_STATUS_OUT_OF_MEMORY,
    PRINTER_STATUS_OUTPUT_BIN_FULL, PRINTER_STATUS_PAPER_JAM, PRINTER_STATUS_PAPER_OUT,
    PRINTER_STATUS_PAPER_PROBLEM, PRINTER_STATUS_PAUSED, PRINTER_STATUS_SERVER_OFFLINE,
    PRINTER_STATUS_SERVER_UNKNOWN, PRINTER_STATUS_USER_INTERVENTION,
};
use windows_sys::Win32::Storage::Xps::{
    AbortDoc, DC_COLLATE, DC_COPIES, DC_DUPLEX, DC_PAPERNAMES, DC_PAPERS, DC_PAPERSIZE, DOCINFOW,
    DeviceCapabilitiesW, EndDoc, EndPage, StartDocW, StartPage,
};

use super::{Abilities, MOST_COPIES, Margins, Paper, Printer, Sheet, Sides, State, Ticket};
use crate::errors::AppError;

/// Points in a tenth of a millimetre.
const POINTS: f64 = 72.0 / 254.0;
/// Letters that `DC_PAPERNAMES` keeps for each name.
const NAME_LENGTH: usize = 64;
/// How often a list is asked for again when it grew in between.
const TRIES: usize = 3;

/// Makes an error out of the last one of Windows. Its number says enough for the log.
fn failed(what: &str) -> AppError {
    // SAFETY: only reads a number that belongs to this thread.
    let code = unsafe { GetLastError() };
    AppError::PrinterFailed(format!("{what}: error {code}"))
}

fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16()
        .filter(|unit| *unit != 0)
        .chain([0])
        .collect()
}

/// Reads letters up to the first zero.
fn narrow(text: &[u16]) -> String {
    let end = text.iter().position(|unit| *unit == 0);
    String::from_utf16_lossy(&text[..end.unwrap_or(text.len())])
}

fn default_printer() -> Option<String> {
    let mut length = 0;
    // SAFETY: without a buffer it only writes the length that it needs.
    unsafe { GetDefaultPrinterW(null_mut(), &raw mut length) };
    let mut name = vec![0; length as usize];
    // SAFETY: the buffer has `length` letters.
    let is_there = unsafe { GetDefaultPrinterW(name.as_mut_ptr(), &raw mut length) } != 0;
    is_there.then(|| narrow(&name))
}

pub(super) fn printers() -> Result<Vec<Printer>, AppError> {
    let default = default_printer();
    let flags = PRINTER_ENUM_LOCAL | PRINTER_ENUM_CONNECTIONS;
    let (mut needed, mut count) = (0, 0);
    // The entries hold pointers, so the buffer begins where a pointer may.
    let mut buffer: Vec<u64> = Vec::new();
    for _ in 0..TRIES {
        let size = u32::try_from(buffer.len() * 8).unwrap_or(0);
        let to = if buffer.is_empty() {
            null_mut()
        } else {
            buffer.as_mut_ptr().cast()
        };
        // SAFETY: the buffer has `size` bytes, or there is none and `size` is 0.
        let is_done = unsafe {
            EnumPrintersW(flags, null(), 2, to, size, &raw mut needed, &raw mut count) != 0
        };
        if is_done {
            // SAFETY: Windows wrote `count` entries at the start of the buffer. Their names point into
            // the same buffer, which lives until the end of this function.
            let found = unsafe {
                std::slice::from_raw_parts(
                    buffer.as_ptr().cast::<PRINTER_INFO_2W>(),
                    count as usize,
                )
            };
            let found = if buffer.is_empty() { &[] } else { found };
            return Ok(found
                .iter()
                .map(|info| {
                    // SAFETY: as above; the name ends with a zero.
                    let name = unsafe { text_at(info.pPrinterName) };
                    Printer {
                        is_default: default.as_ref() == Some(&name),
                        state: state(info.Status, info.Attributes),
                        name,
                    }
                })
                .collect());
        }
        buffer = vec![0; (needed as usize).div_ceil(8)];
        if buffer.is_empty() {
            break;
        }
    }
    Err(failed("the printers cannot be listed"))
}

/// Reads a text of Windows.
///
/// # Safety
///
/// `text` must be null or point to letters that end with a zero.
unsafe fn text_at(text: *const u16) -> String {
    if text.is_null() {
        return String::new();
    }
    let mut length = 0;
    // SAFETY: the caller promises a zero, and nothing behind it is read.
    unsafe {
        while *text.add(length) != 0 {
            length += 1;
        }
        String::from_utf16_lossy(std::slice::from_raw_parts(text, length))
    }
}

fn state(status: u32, attributes: u32) -> State {
    const OFFLINE: u32 = PRINTER_STATUS_OFFLINE
        | PRINTER_STATUS_NOT_AVAILABLE
        | PRINTER_STATUS_SERVER_UNKNOWN
        | PRINTER_STATUS_SERVER_OFFLINE;
    const NEEDS_HELP: u32 = PRINTER_STATUS_ERROR
        | PRINTER_STATUS_PAPER_JAM
        | PRINTER_STATUS_PAPER_OUT
        | PRINTER_STATUS_PAPER_PROBLEM
        | PRINTER_STATUS_NO_TONER
        | PRINTER_STATUS_DOOR_OPEN
        | PRINTER_STATUS_OUTPUT_BIN_FULL
        | PRINTER_STATUS_OUT_OF_MEMORY
        | PRINTER_STATUS_USER_INTERVENTION;
    if attributes & PRINTER_ATTRIBUTE_WORK_OFFLINE != 0 || status & OFFLINE != 0 {
        State::Offline
    } else if status & PRINTER_STATUS_PAUSED != 0 {
        State::Paused
    } else if status & NEEDS_HELP != 0 {
        State::NeedsHelp
    } else {
        State::Ready
    }
}

/// An open printer.
struct Handle(PRINTER_HANDLE);

impl Handle {
    fn open(name: &[u16]) -> Result<Self, AppError> {
        let mut handle = PRINTER_HANDLE::default();
        // SAFETY: the name ends with a zero, and the handle is written only here.
        let is_open = unsafe { OpenPrinterW(name.as_ptr(), &raw mut handle, null()) } != 0;
        if is_open {
            Ok(Self(handle))
        } else {
            Err(failed("the printer cannot be opened"))
        }
    }
}

impl Drop for Handle {
    fn drop(&mut self) {
        // SAFETY: it was opened in `open` and is closed once.
        unsafe { ClosePrinter(self.0) };
    }
}

/// The settings of a printer: a structure that the driver may follow with its own data.
struct Settings(Vec<u64>);

impl Settings {
    /// Reads what the person has set as usual.
    fn usual(printer: &Handle, name: &[u16]) -> Result<Self, AppError> {
        // SAFETY: without buffers it only gives the size.
        let size = unsafe {
            DocumentPropertiesW(null_mut(), printer.0, name.as_ptr(), null_mut(), null(), 0)
        };
        let size = usize::try_from(size).unwrap_or(0);
        if size == 0 {
            return Err(failed("the printer has no settings"));
        }
        // Some drivers write a little more than they say, and none may have less than the structure.
        let bytes = size.max(size_of::<DEVMODEW>()) + 1024;
        let mut settings = Self(vec![0; bytes.div_ceil(8)]);
        settings.update(printer, name, false)?;
        Ok(settings)
    }

    /// Lets the driver write its settings, or check changed ones.
    fn update(&mut self, printer: &Handle, name: &[u16], is_changed: bool) -> Result<(), AppError> {
        let mode = self.0.as_mut_ptr().cast::<DEVMODEW>();
        let (from, flags) = if is_changed {
            (mode.cast_const(), DM_IN_BUFFER | DM_OUT_BUFFER)
        } else {
            (null(), DM_OUT_BUFFER)
        };
        // SAFETY: the buffer is as large as the driver asked for. Windows allows the same one for both
        // directions.
        let answer =
            unsafe { DocumentPropertiesW(null_mut(), printer.0, name.as_ptr(), mode, from, flags) };
        if answer < 0 {
            return Err(failed("the settings do not fit the printer"));
        }
        Ok(())
    }

    fn get(&self) -> &DEVMODEW {
        // SAFETY: the buffer is large enough, begins at a multiple of 8, and holds only numbers, for
        // which every value is allowed.
        unsafe { &*self.0.as_ptr().cast() }
    }

    fn get_mut(&mut self) -> &mut DEVMODEW {
        // SAFETY: as in `get`, and nobody else has the buffer.
        unsafe { &mut *self.0.as_mut_ptr().cast() }
    }

    fn set_paper(&mut self, paper: i16) {
        let mode = self.get_mut();
        mode.dmFields |= DM_PAPERSIZE | DM_SCALE;
        mode.Anonymous1.Anonymous1.dmPaperSize = paper;
        // The sheets are drawn in their final size.
        mode.Anonymous1.Anonymous1.dmScale = 100;
    }

    fn turn(&mut self, is_turned: bool) {
        let mode = self.get_mut();
        mode.dmFields |= DM_ORIENTATION;
        mode.Anonymous1.Anonymous1.dmOrientation = if is_turned {
            DMORIENT_LANDSCAPE as i16
        } else {
            DMORIENT_PORTRAIT as i16
        };
    }

    fn paper(&self) -> i16 {
        // SAFETY: both forms of this part hold only numbers.
        unsafe { self.get().Anonymous1.Anonymous1.dmPaperSize }
    }
}

/// Asks the driver for a number, or for a list when there is a buffer for it.
fn capability(name: &[u16], which: u16, to: *mut u16) -> usize {
    // SAFETY: the callers give a buffer for as many entries as the driver said, or none.
    let answer = unsafe { DeviceCapabilitiesW(name.as_ptr(), null(), which, to, null()) };
    usize::try_from(answer).unwrap_or(0)
}

fn papers(name: &[u16]) -> Vec<Paper> {
    let count = capability(name, DC_PAPERS, null_mut());
    if count == 0
        || capability(name, DC_PAPERNAMES, null_mut()) != count
        || capability(name, DC_PAPERSIZE, null_mut()) != count
    {
        return Vec::new();
    }
    let mut ids = vec![0u16; count];
    let mut names = vec![0u16; count * NAME_LENGTH];
    // Two numbers of 32 bits for each: width and height.
    let mut sizes = vec![[0i32; 2]; count];
    capability(name, DC_PAPERS, ids.as_mut_ptr());
    capability(name, DC_PAPERNAMES, names.as_mut_ptr());
    capability(name, DC_PAPERSIZE, sizes.as_mut_ptr().cast());
    ids.iter()
        .zip(names.chunks_exact(NAME_LENGTH))
        .zip(&sizes)
        .map(|((id, name), [width, height])| Paper {
            id: id.cast_signed(),
            name: narrow(name).trim().to_owned(),
            width: f64::from(*width) * POINTS,
            height: f64::from(*height) * POINTS,
        })
        .filter(|paper| paper.width > 0.0 && paper.height > 0.0 && !paper.name.is_empty())
        .collect()
}

/// Something of the printer to draw on or to measure.
struct Surface(HDC);

impl Surface {
    /// Number of pixels, or another property.
    fn get(&self, which: u32) -> i32 {
        // SAFETY: the surface is open.
        unsafe { GetDeviceCaps(self.0, which.cast_signed()) }
    }

    fn margins(&self) -> Margins {
        let across = 72.0 / f64::from(self.get(LOGPIXELSX).max(1));
        let down = 72.0 / f64::from(self.get(LOGPIXELSY).max(1));
        let (left, top) = (self.get(PHYSICALOFFSETX), self.get(PHYSICALOFFSETY));
        let right = self.get(PHYSICALWIDTH) - left - self.get(HORZRES);
        let bottom = self.get(PHYSICALHEIGHT) - top - self.get(VERTRES);
        Margins {
            left: f64::from(left.max(0)) * across,
            top: f64::from(top.max(0)) * down,
            right: f64::from(right.max(0)) * across,
            bottom: f64::from(bottom.max(0)) * down,
        }
    }
}

impl Drop for Surface {
    fn drop(&mut self) {
        // SAFETY: it was made by the owner of this value and is deleted once.
        unsafe { DeleteDC(self.0) };
    }
}

pub(super) fn abilities(printer: &str, paper: Option<i16>) -> Result<Abilities, AppError> {
    let name = wide(printer);
    let handle = Handle::open(&name)?;
    let mut settings = Settings::usual(&handle, &name)?;
    let papers = papers(&name);
    let is_known = |id: &i16| papers.iter().any(|paper| paper.id == *id);
    let usual = Some(settings.paper()).filter(is_known);
    let chosen = paper
        .filter(is_known)
        .or(usual)
        .or_else(|| papers.first().map(|paper| paper.id))
        .ok_or_else(|| AppError::PrinterFailed("the printer names no paper".into()))?;
    let has_both_sides = capability(&name, DC_DUPLEX, null_mut()) == 1;
    let sides = match settings.get().dmDuplex {
        DMDUP_VERTICAL if has_both_sides => Sides::LongEdge,
        DMDUP_HORIZONTAL if has_both_sides => Sides::ShortEdge,
        _ => Sides::One,
    };
    let copies = capability(&name, DC_COPIES, null_mut()).min(usize::from(MOST_COPIES));
    let can_collate = capability(&name, DC_COLLATE, null_mut()) == 1;

    settings.set_paper(chosen);
    settings.turn(false);
    settings.update(&handle, &name, true)?;
    // SAFETY: the names end with a zero, and the driver has checked the settings.
    let surface = unsafe {
        CreateICW(
            wide("WINSPOOL").as_ptr(),
            name.as_ptr(),
            null(),
            settings.get(),
        )
    };
    if surface.is_null() {
        return Err(failed("the printer does not tell its margins"));
    }
    Ok(Abilities {
        papers,
        paper: chosen,
        margins: Surface(surface).margins(),
        has_both_sides,
        sides,
        most_copies: if can_collate {
            u16::try_from(copies).unwrap_or(1).max(1)
        } else {
            1
        },
    })
}

/// A document that is being printed.
pub(super) struct Job {
    name: Vec<u16>,
    handle: Handle,
    settings: Settings,
    surface: Surface,
    is_turned: bool,
    is_open: bool,
}

impl Job {
    /// Begins a document. Gives nothing when the person cancels a question of the printer.
    pub(super) fn start(ticket: &Ticket) -> Result<Option<Self>, AppError> {
        let name = wide(&ticket.printer);
        let handle = Handle::open(&name)?;
        let mut settings = Settings::usual(&handle, &name)?;
        settings.set_paper(ticket.paper);
        settings.turn(false);
        let mode = settings.get_mut();
        mode.dmFields |= DM_COPIES | DM_COLLATE | DM_COLOR | DM_DUPLEX;
        mode.Anonymous1.Anonymous1.dmCopies = ticket.copies.cast_signed();
        mode.dmCollate = DMCOLLATE_TRUE;
        mode.dmColor = if ticket.is_gray {
            DMCOLOR_MONOCHROME
        } else {
            DMCOLOR_COLOR
        };
        mode.dmDuplex = match ticket.sides {
            Sides::One => DMDUP_SIMPLEX,
            Sides::LongEdge => DMDUP_VERTICAL,
            Sides::ShortEdge => DMDUP_HORIZONTAL,
        };
        settings.update(&handle, &name, true)?;

        // SAFETY: the names end with a zero, and the driver has checked the settings.
        let surface = unsafe {
            CreateDCW(
                wide("WINSPOOL").as_ptr(),
                name.as_ptr(),
                null(),
                settings.get(),
            )
        };
        if surface.is_null() {
            return Err(failed("the printer cannot be used"));
        }
        let mut job = Self {
            name,
            handle,
            settings,
            surface: Surface(surface),
            is_turned: false,
            is_open: false,
        };

        let title = wide(&ticket.title);
        let output = ticket
            .output
            .as_ref()
            .map(|path| -> Vec<u16> { path.as_os_str().encode_wide().chain([0]).collect() });
        let about = DOCINFOW {
            cbSize: size_of::<DOCINFOW>() as i32,
            lpszDocName: title.as_ptr(),
            lpszOutput: output.as_ref().map_or(null(), |path| path.as_ptr()),
            lpszDatatype: null(),
            fwType: 0,
        };
        // SAFETY: the texts live until the call is over, and end with a zero.
        if unsafe { StartDocW(job.surface.0, &raw const about) } <= 0 {
            // SAFETY: only reads a number that belongs to this thread.
            let code = unsafe { GetLastError() };
            if matches!(code, ERROR_CANCELLED | ERROR_PRINT_CANCELLED) {
                return Ok(None);
            }
            return Err(AppError::PrinterFailed(format!(
                "the printer does not begin: error {code}"
            )));
        }
        job.is_open = true;
        Ok(Some(job))
    }

    /// Prints one side of paper.
    pub(super) fn print(&mut self, sheet: &Sheet) -> Result<(), AppError> {
        if sheet.is_turned != self.is_turned {
            self.settings.turn(sheet.is_turned);
            self.settings.update(&self.handle, &self.name, true)?;
            // SAFETY: no page is open, and the driver has checked the settings.
            if unsafe { ResetDCW(self.surface.0, self.settings.get()) }.is_null() {
                return Err(failed("the paper cannot be turned"));
            }
            self.is_turned = sheet.is_turned;
        }
        let pixels = sheet.to_bgr();
        let picture = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: sheet.width.cast_signed(),
                // Less than zero means that the first row is the upper one.
                biHeight: -sheet.height.cast_signed(),
                biPlanes: 1,
                biBitCount: 24,
                biCompression: BI_RGB,
                ..Default::default()
            },
            ..Default::default()
        };
        // Zero is where the printer can begin to print, not the corner of the paper.
        let (left, top) = (
            -self.surface.get(PHYSICALOFFSETX),
            -self.surface.get(PHYSICALOFFSETY),
        );
        let (width, height) = (
            self.surface.get(PHYSICALWIDTH),
            self.surface.get(PHYSICALHEIGHT),
        );
        // SAFETY: the surface is open. `pixels` has three bytes for each pixel and rows with a multiple
        // of four bytes, as `picture` says.
        unsafe {
            if StartPage(self.surface.0) <= 0 {
                return Err(failed("the printer takes no page"));
            }
            SetStretchBltMode(self.surface.0, HALFTONE);
            SetBrushOrgEx(self.surface.0, 0, 0, null_mut());
            let rows = StretchDIBits(
                self.surface.0,
                left,
                top,
                width,
                height,
                0,
                0,
                sheet.width.cast_signed(),
                sheet.height.cast_signed(),
                pixels.as_ptr().cast(),
                &raw const picture,
                DIB_RGB_COLORS,
                SRCCOPY,
            );
            // 0 means that nothing was drawn, and -1 (`GDI_ERROR`) that the driver refused.
            if rows <= 0 {
                return Err(failed("the page was not drawn"));
            }
            if EndPage(self.surface.0) <= 0 {
                return Err(failed("the page was not finished"));
            }
        }
        Ok(())
    }

    /// Gives everything to the printer.
    pub(super) fn finish(mut self) -> Result<(), AppError> {
        self.is_open = false;
        // SAFETY: the document was started and no page is open.
        if unsafe { EndDoc(self.surface.0) } <= 0 {
            return Err(failed("the document was not finished"));
        }
        Ok(())
    }
}

impl Drop for Job {
    fn drop(&mut self) {
        if self.is_open {
            // SAFETY: the document was started and not ended.
            unsafe { AbortDoc(self.surface.0) };
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn says_what_is_wrong_with_a_printer() {
        assert_eq!(state(0, 0), State::Ready);
        assert_eq!(state(0, PRINTER_ATTRIBUTE_WORK_OFFLINE), State::Offline);
        assert_eq!(state(PRINTER_STATUS_PAUSED, 0), State::Paused);
        assert_eq!(state(PRINTER_STATUS_PAPER_OUT, 0), State::NeedsHelp);
    }

    #[test]
    fn reads_text_up_to_its_end() {
        assert_eq!(narrow(&wide("A4 é")), "A4 é");
        assert_eq!(narrow(&[65, 66]), "AB");
        // SAFETY: the text ends with a zero.
        assert_eq!(unsafe { text_at(wide("Büro").as_ptr()) }, "Büro");
    }
}
