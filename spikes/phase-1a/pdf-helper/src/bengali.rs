//! Shapes text with HarfRust and writes it into a PDF as real glyphs.
//!
//! The hard part is copying the text back out. Bengali glyphs are drawn in a
//! different order from the typed letters (the sign in "কি" is drawn first), so
//! a glyph-by-glyph mapping gives wrong text. Instead the letters of a cluster
//! are dealt out to its glyphs in typing order, whatever each glyph looks like:
//! read in sequence they give the typed text. One glyph can then need several
//! meanings, so each distinct pair of glyph and text gets its own CID.

use crate::pdfium::Engine;
use harfrust::{shape, Buffer, Font, ShapeOptions, ShaperFont};
use pdfium_render::prelude::*;
use serde_json::{json, Value};

const FONT_SIZE: f32 = 24.0;
const LINE_HEIGHT: f32 = 40.0;
const MARGIN: f32 = 50.0;
/// Carried by a glyph when its cluster has fewer letters than glyphs.
const NO_TEXT: &str = "\u{200B}";

/// Deals the letters of a cluster out to `count` glyphs, in typing order.
fn deal_letters(cluster: &str, count: usize) -> Vec<String> {
    let mut letters: Vec<char> = cluster.chars().collect();
    if letters.len() < count {
        // The two-part vowel signs are drawn as two glyphs. Their canonical
        // decomposition is the same text to any Unicode-aware reader.
        letters = letters
            .into_iter()
            .flat_map(|c| match c {
                '\u{09CB}' => vec!['\u{09C7}', '\u{09BE}'],
                '\u{09CC}' => vec!['\u{09C7}', '\u{09D7}'],
                other => vec![other],
            })
            .collect();
    }
    (0..count)
        .map(|i| {
            let last = if i + 1 == count { letters.len() } else { i + 1 };
            let part: String = letters.get(i..last).unwrap_or_default().iter().collect();
            if part.is_empty() { NO_TEXT.to_string() } else { part }
        })
        .collect()
}

struct Glyph {
    id: u32,
    text: String,
    word: usize,
    x: f32,
    y: f32,
}

fn shape_line(font: &ShaperFont, units_per_em: f32, line: &str) -> Result<Vec<Glyph>, String> {
    let mut buffer = Buffer::new();
    buffer.push_str(line);
    buffer.guess_segment_properties();
    shape(font, &mut buffer, ShapeOptions::default()).map_err(|e| format!("shaping failed: {e:?}"))?;

    let infos = buffer.glyph_infos();
    let scale = FONT_SIZE / units_per_em;
    let mut starts: Vec<usize> = infos.iter().map(|info| info.cluster as usize).collect();
    starts.sort_unstable();
    starts.dedup();
    starts.push(line.len());

    let mut texts = Vec::with_capacity(infos.len());
    for group in infos.chunk_by(|a, b| a.cluster == b.cluster) {
        let start = group[0].cluster as usize;
        let end = starts[starts.partition_point(|s| *s <= start)];
        texts.extend(deal_letters(&line[start..end], group.len()));
    }

    let mut pen = 0.0;
    Ok(infos
        .iter()
        .zip(buffer.glyph_positions())
        .zip(texts)
        .map(|((info, position), text)| {
            let glyph = Glyph {
                id: info.glyph_id,
                text,
                word: line[..info.cluster as usize].matches(' ').count(),
                x: (pen + position.x_offset as f32) * scale,
                y: position.y_offset as f32 * scale,
            };
            pen += position.x_advance as f32;
            glyph
        })
        .collect())
}

fn to_unicode_cmap(cids: &[(u32, String)]) -> String {
    let mut map = String::from(
        "/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n\
         /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n\
         /CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n\
         1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n",
    );
    // The format allows at most 100 entries in one block.
    for (block, chunk) in cids.chunks(100).enumerate() {
        map += &format!("{} beginbfchar\n", chunk.len());
        for (i, (_, text)) in chunk.iter().enumerate() {
            let hex: String = text.encode_utf16().map(|unit| format!("{unit:04X}")).collect();
            map += &format!("<{:04X}> <{hex}>\n", block * 100 + i + 1); // CID 0 stays .notdef
        }
        map += "endbfchar\n";
    }
    map + "endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n"
}

pub fn write_text_pdf(engine: &Engine, font_path: &str, text: &str, out: &str) -> Result<Value, String> {
    let font_bytes = std::fs::read(font_path).map_err(|e| format!("cannot read font: {e}"))?;
    let font = Font::new(font_bytes.clone(), 0).ok_or("the font could not be parsed")?;
    let shaper = ShaperFont::new(&font);
    let units_per_em = font.units_per_em() as f32;

    let lines = text
        .lines()
        .map(|line| shape_line(&shaper, units_per_em, line))
        .collect::<Result<Vec<_>, _>>()?;

    let mut cids: Vec<(u32, String)> = Vec::new();
    let mut missing = 0;
    let codes: Vec<Vec<u32>> = lines
        .iter()
        .map(|line| {
            line.iter()
                .map(|glyph| {
                    missing += (glyph.id == 0) as usize;
                    let key = (glyph.id, glyph.text.clone());
                    let index = cids.iter().position(|c| *c == key).unwrap_or_else(|| {
                        cids.push(key);
                        cids.len() - 1
                    });
                    index as u32 + 1
                })
                .collect()
        })
        .collect();
    let mut cid_to_gid = vec![0u8, 0];
    for (glyph, _) in &cids {
        cid_to_gid.extend_from_slice(&(*glyph as u16).to_be_bytes());
    }

    let api = &engine.api;
    unsafe {
        let document = api.FPDF_CreateNewDocument();
        let page = api.FPDFPage_New(document, 0, 595.0, 842.0);
        let pdf_font = api.FPDFText_LoadCidType2Font(
            document,
            font_bytes.as_ptr(),
            font_bytes.len() as u32,
            &to_unicode_cmap(&cids),
            cid_to_gid.as_ptr(),
            cid_to_gid.len() as u32,
        );
        if pdf_font.is_null() {
            return Err("PDFium rejected the font".into());
        }
        for (row, (line, codes)) in lines.iter().zip(&codes).enumerate() {
            let baseline = 842.0 - MARGIN - LINE_HEIGHT * (row as f32 + 1.0);
            // One text object per word, or per part of a word on the same height.
            // Marks with a sideways offset leave a gap that readers take for a
            // space, so a word also states its own text (/ActualText).
            let mut start = 0;
            while start < line.len() {
                let first = &line[start];
                let length = line[start..].iter().take_while(|g| g.y == first.y && g.word == first.word).count();
                let run = start..start + length;
                let object = api.FPDFPageObj_CreateTextObj(document, pdf_font, FONT_SIZE);
                if api.FPDFText_SetCharcodes(object, codes[run.clone()].as_ptr(), length) == 0 {
                    return Err("PDFium rejected the glyphs".into());
                }
                let positions: Vec<f32> = line[run.clone()].iter().skip(1).map(|g| g.x - first.x).collect();
                if length > 1 && api.FPDFText_SetPositions(object, positions.as_ptr(), positions.len()) == 0 {
                    return Err("PDFium rejected the glyph positions".into());
                }
                let place = FS_MATRIX { a: 1.0, b: 0.0, c: 0.0, d: 1.0, e: MARGIN + first.x, f: baseline + first.y };
                api.FPDFPageObj_SetMatrix(object, &place);
                api.FPDFPage_InsertObject(page, object);
                let mark = api.FPDFPageObj_AddMark(object, "Span");
                let actual: Vec<u8> = std::iter::once(0xFEFF)
                    .chain(line[run].iter().flat_map(|g| g.text.encode_utf16().collect::<Vec<_>>()))
                    .flat_map(u16::to_be_bytes)
                    .collect();
                if api.FPDFPageObjMark_SetBlobParam(document, object, mark, "ActualText", actual.as_ptr(), actual.len() as _) == 0 {
                    return Err("PDFium rejected the word's text".into());
                }
                start += length;
            }
        }
        if api.FPDFPage_GenerateContent(page) == 0 {
            return Err("PDFium could not write the page content".into());
        }
        let bytes = engine.save(document, out)?;
        api.FPDFFont_Close(pdf_font);
        api.FPDF_ClosePage(page);
        api.FPDF_CloseDocument(document);
        let glyphs: Vec<Vec<u32>> = lines.iter().map(|l| l.iter().map(|g| g.id).collect()).collect();
        Ok(json!({ "bytes": bytes, "missingGlyphs": missing, "glyphs": glyphs }))
    }
}
