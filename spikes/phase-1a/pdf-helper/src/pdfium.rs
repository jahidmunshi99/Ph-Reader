//! Thin wrapper over the raw PDFium bindings.

use pdfium_render::prelude::*;
use serde_json::{json, Value};
use std::os::raw::{c_int, c_ulong, c_void};

pub struct Engine {
    pub api: Box<dyn PdfiumLibraryBindings>,
}

#[repr(C)]
struct FileSink {
    header: FPDF_FILEWRITE, // Must stay first: PDFium hands this pointer back.
    bytes: Vec<u8>,
}

unsafe extern "C" fn write_block(this: *mut FPDF_FILEWRITE, data: *const c_void, size: c_ulong) -> c_int {
    let sink = &mut *(this as *mut FileSink);
    sink.bytes.extend_from_slice(std::slice::from_raw_parts(data as *const u8, size as usize));
    1
}

impl Engine {
    pub fn load(library: &str) -> Result<Self, String> {
        if !std::path::Path::new(library).is_absolute() {
            return Err("the PDFium path must be absolute".into());
        }
        let api = Pdfium::bind_to_library(library).map_err(|e| format!("cannot load PDFium: {e:?}"))?;
        unsafe { api.FPDF_InitLibrary() };
        Ok(Self { api })
    }

    fn with_document<T>(&self, path: &str, work: impl FnOnce(FPDF_DOCUMENT) -> Result<T, String>) -> Result<T, String> {
        let bytes = std::fs::read(path).map_err(|e| format!("cannot read file: {e}"))?;
        unsafe {
            let document = self.api.FPDF_LoadMemDocument64(&bytes, None);
            if document.is_null() {
                return Err(format!("PDFium could not open the file (error {})", self.api.FPDF_GetLastError()));
            }
            let result = work(document);
            self.api.FPDF_CloseDocument(document);
            result
        }
    }

    fn with_page<T>(&self, path: &str, index: i32, work: impl FnOnce(FPDF_PAGE) -> Result<T, String>) -> Result<T, String> {
        self.with_document(path, |document| unsafe {
            let page = self.api.FPDF_LoadPage(document, index);
            if page.is_null() {
                return Err(format!("page {index} could not be loaded"));
            }
            let result = work(page);
            self.api.FPDF_ClosePage(page);
            result
        })
    }

    pub fn info(&self, path: &str) -> Result<Value, String> {
        self.with_document(path, |document| Ok(json!({ "pages": unsafe { self.api.FPDF_GetPageCount(document) } })))
    }

    pub fn page_text(&self, path: &str, index: i32) -> Result<Value, String> {
        self.with_page(path, index, |page| unsafe {
            let text_page = self.api.FPDFText_LoadPage(page);
            let count = self.api.FPDFText_CountChars(text_page).max(0);
            // A character can be more than one UTF-16 unit, so leave room.
            let mut units = vec![0u16; count as usize * 8 + 1];
            let written = self.api.FPDFText_GetText(text_page, 0, count, units.as_mut_ptr()).max(1) as usize;
            self.api.FPDFText_ClosePage(text_page);
            Ok(json!({ "text": String::from_utf16_lossy(&units[..written - 1]) }))
        })
    }

    /// Page text that trusts the file: where a run of text states its own
    /// wording (/ActualText) that wording is used once, and no spaces are
    /// guessed inside a line. Objects are read in the order they are drawn.
    pub fn stated_text(&self, path: &str, index: i32) -> Result<Value, String> {
        const TEXT_OBJECT: c_int = 1;
        self.with_page(path, index, |page| unsafe {
            let text_page = self.api.FPDFText_LoadPage(page);
            let mut out = String::new();
            let mut baseline: Option<f32> = None;
            let mut last_mark = std::ptr::null_mut();
            for i in 0..self.api.FPDFPage_CountObjects(page) {
                let object = self.api.FPDFPage_GetObject(page, i);
                if self.api.FPDFPageObj_GetType(object) != TEXT_OBJECT {
                    continue;
                }
                let mut place = FS_MATRIX { a: 1.0, b: 0.0, c: 0.0, d: 1.0, e: 0.0, f: 0.0 };
                self.api.FPDFPageObj_GetMatrix(object, &mut place);
                if baseline.is_some_and(|y| (y - place.f).abs() > 5.0) {
                    out.push('\n');
                }
                baseline = Some(place.f);
                match self.stated_wording(object) {
                    Some((mark, _)) if mark == last_mark => {}
                    Some((mark, wording)) => {
                        last_mark = mark;
                        out += &wording;
                    }
                    None => {
                        last_mark = std::ptr::null_mut();
                        let bytes = self.api.FPDFTextObj_GetText(object, text_page, std::ptr::null_mut(), 0);
                        let mut units = vec![0u16; bytes as usize / 2 + 1];
                        self.api.FPDFTextObj_GetText(object, text_page, units.as_mut_ptr() as *mut _, bytes);
                        let wording = until_nul(&units);
                        // PDFium keeps no text for an object that is only a space.
                        out += if wording.is_empty() { " " } else { &wording };
                    }
                }
            }
            self.api.FPDFText_ClosePage(text_page);
            Ok(json!({ "text": out }))
        })
    }

    unsafe fn stated_wording(&self, object: FPDF_PAGEOBJECT) -> Option<(FPDF_PAGEOBJECTMARK, String)> {
        for i in 0..self.api.FPDFPageObj_CountMarks(object).max(0) {
            let mark = self.api.FPDFPageObj_GetMark(object, i as c_ulong);
            // The string getter mangles UTF-16 text here, so ask for the bytes.
            let mut bytes = vec![0u8; 8192];
            let mut length: c_ulong = 0;
            if self.api.FPDFPageObjMark_GetParamBlobValue(mark, "ActualText", bytes.as_mut_ptr(), bytes.len() as c_ulong, &mut length) != 0 {
                bytes.truncate(length as usize);
                return Some((mark, pdf_string(&bytes)));
            }
        }
        None
    }

    /// Renders to a binary PPM: no image crate needed for a spike.
    pub fn render(&self, path: &str, index: i32, scale: f32, out: &str) -> Result<Value, String> {
        self.with_page(path, index, |page| unsafe {
            let width = (self.api.FPDF_GetPageWidthF(page) * scale).round() as i32;
            let height = (self.api.FPDF_GetPageHeightF(page) * scale).round() as i32;
            if width < 1 || height < 1 || width > 16_384 || height > 16_384 {
                return Err(format!("refusing a {width} x {height} bitmap"));
            }
            const BGRX: c_int = 3;
            const DRAW_ANNOTATIONS: c_int = 1;
            let bitmap = self.api.FPDFBitmap_CreateEx(width, height, BGRX, std::ptr::null_mut(), 0);
            if bitmap.is_null() {
                return Err("bitmap could not be allocated".into());
            }
            self.api.FPDFBitmap_FillRect(bitmap, 0, 0, width, height, 0xFFFF_FFFF);
            self.api.FPDF_RenderPageBitmap(bitmap, page, 0, 0, width, height, 0, DRAW_ANNOTATIONS);
            let stride = self.api.FPDFBitmap_GetStride(bitmap) as usize;
            let pixels = std::slice::from_raw_parts(self.api.FPDFBitmap_GetBuffer(bitmap) as *const u8, stride * height as usize);
            let mut image = format!("P6\n{width} {height}\n255\n").into_bytes();
            let mut dark = 0usize;
            for row in pixels.chunks(stride) {
                for p in row[..width as usize * 4].chunks(4) {
                    image.extend_from_slice(&[p[2], p[1], p[0]]);
                    dark += (p[0] < 128 && p[1] < 128 && p[2] < 128) as usize;
                }
            }
            self.api.FPDFBitmap_Destroy(bitmap);
            std::fs::write(out, image).map_err(|e| e.to_string())?;
            Ok(json!({ "width": width, "height": height, "darkPixels": dark }))
        })
    }

    /// Saves a full copy (never an incremental update).
    pub fn save(&self, document: FPDF_DOCUMENT, out: &str) -> Result<usize, String> {
        const NO_INCREMENTAL: FPDF_DWORD = 2;
        let mut sink = FileSink {
            header: FPDF_FILEWRITE { version: 1, WriteBlock: Some(write_block) },
            bytes: Vec::new(),
        };
        let saved = unsafe {
            self.api.FPDF_SaveAsCopy(document, &mut sink as *mut FileSink as *mut FPDF_FILEWRITE, NO_INCREMENTAL)
        };
        if saved == 0 {
            return Err("PDFium could not save the document".into());
        }
        std::fs::write(out, &sink.bytes).map_err(|e| e.to_string())?;
        Ok(sink.bytes.len())
    }
}

fn until_nul(units: &[u16]) -> String {
    let end = units.iter().position(|unit| *unit == 0).unwrap_or(units.len());
    String::from_utf16_lossy(&units[..end])
}

/// A PDF text string: UTF-16 or UTF-8 with a byte order mark, else one byte per letter.
fn pdf_string(bytes: &[u8]) -> String {
    match bytes {
        [0xFE, 0xFF, rest @ ..] => {
            let units: Vec<u16> = rest.chunks_exact(2).map(|b| u16::from_be_bytes([b[0], b[1]])).collect();
            String::from_utf16_lossy(&units)
        }
        [0xEF, 0xBB, 0xBF, rest @ ..] => String::from_utf8_lossy(rest).into_owned(),
        _ => bytes.iter().map(|b| *b as char).collect(),
    }
}
