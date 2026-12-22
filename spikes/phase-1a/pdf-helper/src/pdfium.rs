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
