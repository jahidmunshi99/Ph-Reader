//! Takes parts out of real files with the real helper program, and looks through everything in the
//! new files for what must be gone.

// A failed step is a failed test.
#![allow(clippy::unwrap_used, clippy::panic)]

use std::fmt::Write as _;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

use ph_reader_lib::documents::{Documents, Source};
use ph_reader_lib::errors::AppError;
use ph_reader_lib::helper::pages::Placed;
use ph_reader_lib::helper::redaction::{Flat, Place, Redaction, Removed};
use ph_reader_lib::helper::{Changes, Helper, Picture};
use qpdf::{
    EncryptionParams, EncryptionParamsR6, ObjectStreamMode, PrintPermission, QPdf,
    StreamDecodeLevel,
};
use tempfile::TempDir;

/// Writes a small PDF. The objects are numbered from 1, and the first one is the catalogue.
fn pdf(objects: &[&str], trailer: &str) -> Vec<u8> {
    let mut file = String::from("%PDF-1.7\n");
    let mut places = Vec::new();
    for (number, object) in (1..).zip(objects) {
        places.push(file.len());
        write!(file, "{number} 0 obj\n{object}\nendobj\n").unwrap();
    }
    let start = file.len();
    let size = objects.len() + 1;
    write!(file, "xref\n0 {size}\n0000000000 65535 f \n").unwrap();
    for place in places {
        writeln!(file, "{place:010} 00000 n ").unwrap();
    }
    write!(
        file,
        "trailer <</Size {size} /Root 1 0 R {trailer}>>\nstartxref\n{start}\n%%EOF\n"
    )
    .unwrap();
    file.into_bytes()
}

fn stream(about: &str, data: &str) -> String {
    format!(
        "<<{about} /Length {}>>\nstream\n{data}\nendstream",
        data.len()
    )
}

/// One page with this content and these resources, and more objects from number 5 on.
fn page(content: &str, resources: &str, more: &[&str]) -> Vec<u8> {
    let content = stream("", content);
    let page = format!(
        "<</Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R /Resources <<{resources}>> >>"
    );
    let mut objects = vec![
        "<</Type /Catalog /Pages 2 0 R>>",
        "<</Type /Pages /Kids [3 0 R] /Count 1>>",
        &page,
        &content,
    ];
    objects.extend(more);
    pdf(&objects, "")
}

const FONT: &str = "/Font <</F1 <</Type /Font /Subtype /Type1 /BaseFont /Helvetica>> >>";

/// What was made, and everything in it.
struct Made {
    removed: Removed,
    pdf: QPdf,
    everything: Vec<u8>,
}

impl Made {
    /// Whether the file has these letters anywhere, also as numbers.
    fn has(&self, words: &str) -> bool {
        let numbers: String = words.bytes().map(|byte| format!("{byte:02X}")).collect();
        [words.as_bytes(), numbers.as_bytes()].iter().any(|words| {
            self.everything
                .windows(words.len())
                .any(|part| part.eq_ignore_ascii_case(words))
        })
    }

    fn content(&self, page: u32) -> String {
        let page = self.pdf.get_page(page).unwrap();
        let data = page.get_page_content_data().unwrap();
        String::from_utf8_lossy(data.as_ref()).into_owned()
    }
}

/// The whole file without compression, and without its number. That is random and could have the
/// same digits as something that must be gone.
fn everything_in(pdf: &QPdf) -> Vec<u8> {
    let mut writer = pdf.writer();
    writer
        .compress_streams(false)
        .object_stream_mode(ObjectStreamMode::Disable)
        .stream_decode_level(StreamDecodeLevel::All);
    let mut file = writer.write_to_memory().unwrap();
    let number = file.windows(6).rposition(|part| part == b"/ID [<").unwrap();
    let end = file[number..]
        .iter()
        .position(|byte| *byte == b']')
        .unwrap();
    file.drain(number..=number + end);
    file
}

fn helper() -> Helper {
    Helper::at(
        env!("CARGO_BIN_EXE_ph-reader-helper"),
        Duration::from_secs(60),
    )
}

fn all_of(places: &[(u32, [f64; 4])]) -> Redaction {
    Redaction {
        places: places
            .iter()
            .map(|(page, rect)| Place {
                page: *page,
                rect: *rect,
            })
            .collect(),
        removes_comments: true,
        removes_metadata: true,
        removes_hidden: true,
        ..Redaction::default()
    }
}

fn redact_in(
    folder: &Path,
    file: &[u8],
    wanted: Redaction,
) -> Result<Result<Made, Vec<u32>>, AppError> {
    let path = folder.join("a.pdf");
    fs::write(&path, file).unwrap();
    let documents = Documents::default();
    let id = documents.open(std::slice::from_ref(&path)).documents[0].id;
    let source = Source {
        id,
        password: None,
        changes: Changes::default(),
    };
    let done = documents.redact(&helper(), source, wanted)?;
    Ok(done.map(|(new, removed)| {
        let target = folder.join("b.pdf");
        documents.keep(&new, &target).unwrap();
        assert_eq!(fs::read(&path).unwrap(), file, "the original changed");
        let pdf = QPdf::read(&target).unwrap();
        let everything = everything_in(&pdf);
        Made {
            removed,
            pdf,
            everything,
        }
    }))
}

fn redact(file: &[u8], wanted: Redaction) -> Made {
    let folder = TempDir::new().unwrap();
    let made = redact_in(folder.path(), file, wanted).unwrap();
    made.unwrap_or_else(|pages| panic!("needs pictures of {pages:?}"))
}

#[test]
fn letters_go_and_the_others_stay_where_they_are() {
    // In Helvetica at 10 points "Account " is 38.36 wide and each digit 5.56.
    let content = "BT /F1 10 Tf 20 100 Td (Account 12345678 here) Tj 0 -30 Td (Second line) Tj ET";
    let made = redact(
        &page(content, FONT, &[]),
        all_of(&[(1, [58.4, 97.0, 102.8, 109.0])]),
    );
    assert_eq!(made.removed.letters, 8);
    assert!(!made.has("12345678"));
    assert!(!made.has("345"));
    assert!(made.has("Account "));
    assert!(made.has(" here"));
    assert!(made.content(0).contains("(Second line) Tj"));
    // The space of eight digits, for the letters after them.
    assert!(made.content(0).contains("-4448 "), "{}", made.content(0));
    assert!(made.content(0).contains("58.4 97 44.4 12 re f"));
}

#[test]
fn all_ways_to_write_and_place_letters_are_followed() {
    let ways = [
        "BT /F1 10 Tf 14 TL 20 114 Td (top) Tj T* (SECRET) Tj ET",
        "BT /F1 10 Tf 14 TL 20 114 Td (top) Tj (SECRET) ' ET",
        "BT /F1 10 Tf 14 TL 20 114 Td (top) Tj 2 1 (SECRET) \" ET",
        "BT /F1 1 Tf 10 0 0 10 20 100 Tm [(SEC) -50 (RET)] TJ ET",
        "q 2 0 0 2 0 0 cm BT /F1 5 Tf 10 50 Td <534543524554> Tj ET Q",
        "BT /F1 10 Tf 200 Tz 20 80 TD 20 Ts (SECRET) Tj ET",
        "BT /F1 10 Tf 3 Tr 20 100 Td (SECRET) Tj ET",
        // Upwards.
        "BT /F1 10 Tf 0 1 -1 0 30 95 Tm (SECRET) Tj ET",
        // After too many of these the page goes on.
        "Q Q BT /F1 10 Tf 20 100 Td (SECRET) Tj ET q q",
    ];
    for way in ways {
        let made = redact(
            &page(way, FONT, &[]),
            all_of(&[(1, [15.0, 92.0, 120.0, 140.0])]),
        );
        assert_eq!(made.removed.letters % 3, 0, "{way}");
        for part in ["SECRET", "SEC", "RET", "CRE"] {
            assert!(!made.has(part), "{part} in {way}");
        }
    }
}

#[test]
fn letters_in_parts_of_pages_go_only_where_they_are_marked() {
    let form = stream(
        "/Type /XObject /Subtype /Form /BBox [0 0 100 20] /Matrix [1 0 0 1 0 0] /Resources <</Font <</F1 <</Type /Font /Subtype /Type1 /BaseFont /Helvetica>> >> >>",
        "BT /F1 10 Tf 0 5 Td (SECRET) Tj ET",
    );
    let file = page(
        "q 1 0 0 1 20 100 cm /X Do Q q 1 0 0 1 20 20 cm /X Do Q",
        "/XObject <</X 5 0 R>>",
        &[&form],
    );
    let made = redact(&file, all_of(&[(1, [10.0, 100.0, 90.0, 120.0])]));
    assert_eq!(made.removed.letters, 6);
    // The other place still shows it.
    assert!(made.has("SECRET"));
    let both = [
        (1, [10.0, 100.0, 90.0, 120.0]),
        (1, [10.0, 20.0, 90.0, 40.0]),
    ];
    assert!(!redact(&file, all_of(&both)).has("SECRET"));
}

#[test]
fn lines_and_shapes_are_cut() {
    let content =
        "0 0 200 200 re f 1 w 10 50 m 190 50 l S 90 100 20 60 re f 10 10 m 20 40 60 90 100 20 c b*";
    let made = redact(
        &page(content, "", &[]),
        all_of(&[(1, [50.0, 40.0, 150.0, 120.0])]),
    );
    assert_eq!(made.removed.drawings, 3);
    let content = made.content(0);
    // The page behind it all shows nothing about the area.
    assert!(content.contains("0 0 200 200 re\nf"));
    assert!(
        content.contains("10 50 m\n50 50 l\n150 50 m\n190 50 l\nS"),
        "{content}"
    );
    assert!(!content.contains("90 100 20 60 re"));
    assert!(content.contains("90 120"));
}

#[test]
fn pixels_go_and_the_rest_of_the_picture_stays() {
    // Four by two pixels in grey, as digits, 40 by 20 points on the page.
    let picture = stream(
        "/Type /XObject /Subtype /Image /Width 4 /Height 2 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /ASCIIHexDecode",
        "4142434445464748>",
    );
    let file = page(
        "q 40 0 0 20 10 10 cm /P Do Q",
        "/XObject <</P 5 0 R>>",
        &[&picture],
    );
    // The two pixels in the middle of the upper row.
    let made = redact(&file, all_of(&[(1, [20.5, 21.0, 39.5, 29.0])]));
    assert_eq!(made.removed.pictures, 1);
    assert!(made.everything.windows(8).any(|part| part == b"A\0\0DEFGH"));
    assert!(!made.has("ABCD"));

    let inline =
        "q 40 0 0 20 10 10 cm BI /W 4 /H 2 /CS /G /BPC 8 /F /AHx ID 4142434445464748> EI Q";
    let made = redact(
        &page(inline, "", &[]),
        all_of(&[(1, [20.5, 21.0, 39.5, 29.0])]),
    );
    assert!(made.everything.windows(8).any(|part| part == b"A\0\0DEFGH"));
    assert!(!made.has("41424344"));
}

#[test]
fn a_photo_and_its_mask_are_cleaned() {
    let mut photo = Vec::new();
    let pixels = [230_u8; 64 * 64 * 3];
    jpeg_encoder::Encoder::new(&mut photo, 90)
        .encode(&pixels, 64, 64, jpeg_encoder::ColorType::Rgb)
        .unwrap();
    let digits: String = photo.iter().map(|byte| format!("{byte:02x}")).collect();
    let picture = stream(
        "/Type /XObject /Subtype /Image /Width 64 /Height 64 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /SMask 6 0 R",
        &format!("{digits}>"),
    );
    let mask = stream(
        "/Type /XObject /Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /ASCIIHexDecode",
        "5152>",
    );
    let file = page(
        "q 64 0 0 64 0 0 cm /P Do Q",
        "/XObject <</P 5 0 R>>",
        &[&picture, &mask],
    );
    let made = redact(&file, all_of(&[(1, [0.0, 0.0, 31.0, 64.0])]));
    assert_eq!(made.removed.pictures, 1);
    let light = made
        .everything
        .windows(64)
        .filter(|part| part.iter().all(|value| *value > 200));
    let dark = made
        .everything
        .windows(64)
        .filter(|part| part.iter().all(|value| *value < 30));
    assert!(light.count() > 0 && dark.count() > 0);
    assert!(made.everything.windows(2).any(|part| part == [0, 0x52]));
}

#[test]
fn a_page_that_cannot_be_taken_apart_has_to_be_a_picture() {
    let fax = stream(
        "/Type /XObject /Subtype /Image /Width 8 /Height 1 /ImageMask true /Filter /JBIG2Decode",
        "x",
    );
    let vertical = "/Font <</F1 <</Type /Font /Subtype /Type0 /BaseFont /A /Encoding /UniJIS-UTF16-V /DescendantFonts [<</Subtype /CIDFontType2 /DW 1000>>]>> >>";
    let place = || all_of(&[(1, [0.0, 0.0, 50.0, 50.0])]);
    let folder = TempDir::new().unwrap();
    for file in [
        page(
            "q 40 0 0 40 0 0 cm /P Do Q",
            "/XObject <</P 5 0 R>>",
            &[&fax],
        ),
        page("BT /F1 10 Tf 10 10 Td <00410042> Tj ET", vertical, &[]),
        page("BT /Gone 10 Tf 10 10 Td (a) Tj ET", FONT, &[]),
        page("(never ends", FONT, &[]),
    ] {
        let done = redact_in(folder.path(), &file, place()).unwrap();
        assert_eq!(done.err(), Some(vec![1]));
    }
    // Outside the area it can stay as it is.
    let far = page(
        "q 40 0 0 40 90 90 cm /P Do Q",
        "/XObject <</P 5 0 R>>",
        &[&fax],
    );
    assert!(redact_in(folder.path(), &far, place()).unwrap().is_ok());
}

#[test]
fn what_repeats_the_page_goes_too() {
    let content = stream(
        "",
        "/Span <</ActualText (SECRET) /MCID 0>> BDC BT /F1 10 Tf 20 100 Td (SECRET) Tj ET EMC /Span /M BDC EMC",
    );
    let page = format!(
        "<</Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R /Annots [5 0 R 6 0 R 7 0 R 8 0 R 9 0 R] /Resources <<{FONT} /XObject <</Unused 13 0 R>> /Properties <</M <</Alt (SECRET)>> >> >> /PieceInfo <</A (SECRET)>> >>"
    );
    let secret = stream("/Subtype /Form /BBox [0 0 1 1]", "SECRET");
    let file = pdf(
        &[
            "<</Type /Catalog /Pages 2 0 R /Metadata 11 0 R /StructTreeRoot 12 0 R /AcroForm <</Fields [6 0 R] /XFA (SECRET)>> >>",
            "<</Type /Pages /Kids [3 0 R] /Count 1>>",
            &page,
            &content,
            "<</Type /Annot /Subtype /Highlight /Rect [10 90 100 120] /QuadPoints [20 110 60 110 20 98 60 98] /Contents (SECRET)>>",
            "<</Type /Annot /Subtype /Widget /FT /Tx /T (name) /V (SECRET) /Rect [20 95 60 110]>>",
            "<</Type /Annot /Subtype /Link /Rect [20 95 60 110] /A <</S /URI /URI (https://example.com/SECRET)>> >>",
            "<</Type /Annot /Subtype /Text /IRT 5 0 R /Rect [150 10 160 20] /Contents (An answer: SECRET)>>",
            "<</Type /Annot /Subtype /Text /Rect [150 10 160 20] /Contents (Far away)>>",
            "<</Author (Somebody)>>",
            &stream("/Type /Metadata /Subtype /XML", "Somebody"),
            "<</Type /StructTreeRoot /K [<</S /Figure /Alt (SECRET) /K [<</Type /MCR /Pg 3 0 R /MCID 0>>]>>]>>",
            &secret,
        ],
        "/Info 10 0 R",
    );
    let place = [(1, [15.0, 92.0, 65.0, 112.0])];
    let made = redact(&file, all_of(&place));
    assert!(!made.has("SECRET"));
    assert!(!made.has("Somebody"));
    assert!(made.has("Far away"));
    assert_eq!(made.removed.annotations, 3);

    // Only what the person chose.
    let wanted = Redaction {
        removes_comments: false,
        removes_metadata: false,
        ..all_of(&place)
    };
    let made = redact(&file, wanted);
    assert_eq!(made.removed.annotations, 2);
    assert!(made.has("Somebody"));
    assert!(made.has("An answer: SECRET"));
    assert!(!made.has("example.com"));
}

#[test]
fn hidden_layers_and_letters_go_from_all_pages() {
    let content = stream(
        "",
        "/OC /Off BDC BT /F1 10 Tf 20 150 Td (HIDDEN) Tj ET 0 0 9 9 re f /X Do EMC /OC /On BDC BT /F1 10 Tf 20 150 Td (SHOWN) Tj ET EMC BT /F1 10 Tf 3 Tr 20 20 Td (UNSEEN) Tj 0 Tr (after) Tj ET",
    );
    let page = format!(
        "<</Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R /Resources <<{FONT} /XObject <</X 7 0 R>> /Properties <</Off 5 0 R /On 6 0 R>> >> >>"
    );
    let form = stream("/Subtype /Form /BBox [0 0 1 1]", "% INSIDE");
    let file = pdf(
        &[
            "<</Type /Catalog /Pages 2 0 R /OCProperties <</OCGs [5 0 R 6 0 R] /D <</OFF [5 0 R]>> >> >>",
            "<</Type /Pages /Kids [3 0 R 3 0 R] /Count 1>>",
            &page,
            &content,
            "<</Type /OCG /Name (LAYER A)>>",
            "<</Type /OCG /Name (LAYER B)>>",
            &form,
        ],
        "",
    );
    let made = redact(&file, all_of(&[(1, [100.0, 100.0, 110.0, 110.0])]));
    for gone in ["HIDDEN", "UNSEEN", "INSIDE", "LAYER A"] {
        assert!(!made.has(gone), "{gone}");
    }
    assert!(made.has("SHOWN"));
    assert!(made.has("after"));
}

#[test]
fn a_picture_that_other_pages_show_is_named() {
    let picture = stream(
        "/Type /XObject /Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /ASCIIHexDecode",
        "4142>",
    );
    let first = stream("", "q 100 0 0 100 0 0 cm /P Do Q");
    let second = stream("", "BT ET");
    // Both pages share their list of pictures.
    let file = |second_content: &str| {
        let page = |content: &str| {
            format!("<</Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents {content} 0 R>>")
        };
        pdf(
            &[
                "<</Type /Catalog /Pages 2 0 R>>",
                "<</Type /Pages /Kids [3 0 R 4 0 R] /Count 2 /Resources <</XObject <</P 7 0 R>> >> >>",
                &page("5"),
                &page(second_content),
                &first,
                &second,
                &picture,
            ],
            "",
        )
    };
    let place = [(1, [0.0, 0.0, 100.0, 100.0])];
    let made = redact(&file("5"), all_of(&place));
    assert_eq!(made.removed.same_picture_on, [2]);
    let made = redact(&file("6"), all_of(&place));
    assert!(made.removed.same_picture_on.is_empty());
    // It is not in the file because of the list alone.
    assert!(!made.everything.windows(2).any(|part| part == b"AB"));
}

#[test]
fn fonts_with_many_letters_are_measured() {
    for file in ["bengali.pdf", "form.pdf"] {
        let path = Path::new("../tests/fixtures").join(file);
        let made = redact(
            &fs::read(path).unwrap(),
            all_of(&[(1, [0.0, 0.0, 2000.0, 2000.0])]),
        );
        assert!(made.removed.letters > 0, "{file}");
        let content = made.content(0);
        assert!(!content.contains("Tj") && !content.contains('('), "{file}");
    }
}

#[test]
fn areas_must_be_on_a_page() {
    let folder = TempDir::new().unwrap();
    for place in [
        (0, [0.0, 0.0, 1.0, 1.0]),
        (2, [0.0, 0.0, 1.0, 1.0]),
        (1, [5.0, 0.0, 1.0, 1.0]),
        (1, [0.0, 0.0, f64::MAX, 1.0]),
    ] {
        let done = redact_in(folder.path(), &page("", "", &[]), all_of(&[place]));
        assert!(matches!(done, Err(AppError::Internal(_))), "{place:?}");
    }
}

/// Two pages with the same words.
fn two_pages() -> Vec<u8> {
    let content = stream("", "BT /F1 10 Tf 20 100 Td (SECRET 77) Tj ET");
    let page = format!(
        "<</Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 5 0 R /Resources <<{FONT}>> >>"
    );
    let objects = [
        "<</Type /Catalog /Pages 2 0 R>>",
        "<</Type /Pages /Kids [3 0 R 4 0 R] /Count 2>>",
        &page,
        &page,
        &content,
    ];
    pdf(&objects, "")
}

#[test]
fn a_page_becomes_a_picture_that_is_cleaned_too() {
    let folder = TempDir::new().unwrap();
    let path = folder.path().join("a.pdf");
    fs::write(&path, two_pages()).unwrap();
    let documents = Documents::default();
    let id = documents.open(std::slice::from_ref(&path)).documents[0].id;
    // A white picture with a grey left half, which stands for what the page shows.
    let pixels: Vec<u8> = (0..200 * 200)
        .flat_map(|pixel| [if pixel % 200 < 100 { 100 } else { 255 }; 3])
        .collect();
    let mut drawn = Vec::new();
    jpeg_encoder::Encoder::new(&mut drawn, 95)
        .encode(&pixels, 200, 200, jpeg_encoder::ColorType::Rgb)
        .unwrap();
    let picture = Picture {
        id: "drawn".into(),
        width: 200,
        height: 200,
        is_jpeg: true,
        is_gray: false,
        data: PathBuf::new(),
        alpha: None,
    };
    documents.add_picture(id, picture, &drawn, None).unwrap();
    let mut wanted = all_of(&[(2, [0.0, 0.0, 100.0, 100.0])]);
    wanted.flat = vec![Flat {
        page: 2,
        image: "drawn".into(),
    }];
    let source = Source {
        id,
        password: None,
        changes: Changes::default(),
    };
    let (new, _) = documents
        .redact(&helper(), source, wanted)
        .unwrap()
        .unwrap();
    let pdf = QPdf::read(&new).unwrap();
    let words = |page| {
        let data = pdf.get_page(page).unwrap().get_page_content_data().unwrap();
        String::from_utf8_lossy(data.as_ref()).contains("SECRET")
    };
    assert!(words(0), "the other page stays");
    assert!(!words(1));
    // The words are in the file once, for the page that was not marked.
    let everything = everything_in(&pdf);
    let times = everything
        .windows(6)
        .filter(|part| *part == b"SECRET")
        .count();
    assert_eq!(times, 1);
    // Half of the grey part was marked.
    let grey = everything
        .chunks(3)
        .filter(|part| part.iter().all(|value| (95..=105).contains(value)))
        .count();
    assert!((9_000..=11_000).contains(&grey), "{grey} grey pixels");
}

#[test]
fn a_protected_file_stays_protected() {
    let folder = TempDir::new().unwrap();
    let path = folder.path().join("a.pdf");
    let plain = QPdf::read_from_memory(two_pages()).unwrap();
    // On Windows nobody else can open a file that qpdf wrote as long as `plain` is there.
    let locked = plain
        .writer()
        .encryption_params(EncryptionParams::R6(EncryptionParamsR6 {
            user_password: "open".into(),
            owner_password: "owner".into(),
            allow_accessibility: true,
            allow_extract: true,
            allow_assemble: true,
            allow_annotate_and_form: true,
            allow_form_filling: true,
            allow_modify_other: true,
            allow_print: PrintPermission::Full,
            encrypt_metadata: true,
        }))
        .write_to_memory()
        .unwrap();
    fs::write(&path, locked).unwrap();
    let documents = Documents::default();
    let id = documents.open(std::slice::from_ref(&path)).documents[0].id;
    let source = Source {
        id,
        password: Some("open".into()),
        changes: Changes::default(),
    };
    let wanted = all_of(&[
        (1, [0.0, 90.0, 200.0, 120.0]),
        (2, [0.0, 90.0, 200.0, 120.0]),
    ]);
    let (new, removed) = documents
        .redact(&helper(), source, wanted)
        .unwrap()
        .unwrap();
    assert_eq!(removed.letters, 18);
    assert!(QPdf::read(&new).is_err(), "it opens without the password");
    let pdf = QPdf::read_encrypted(&new, "open").unwrap();
    assert!(!everything_in(&pdf).windows(6).any(|part| part == b"SECRET"));
}

#[test]
fn areas_are_on_the_pages_as_they_were_arranged() {
    let folder = TempDir::new().unwrap();
    let path = folder.path().join("a.pdf");
    fs::write(&path, two_pages()).unwrap();
    let documents = Documents::default();
    let id = documents.open(std::slice::from_ref(&path)).documents[0].id;
    let source = Source {
        id,
        password: None,
        changes: Changes {
            order: Some(vec![Placed {
                page: 2,
                turns: 1,
                crop: None,
            }]),
            ..Changes::default()
        },
    };
    // The page that was taken out must not leave its words behind.
    let (new, removed) = documents
        .redact(&helper(), source, all_of(&[(1, [0.0, 90.0, 200.0, 120.0])]))
        .unwrap()
        .unwrap();
    assert_eq!(removed.letters, 9);
    let pdf = QPdf::read(&new).unwrap();
    assert_eq!(pdf.get_num_pages().unwrap(), 1);
    assert!(!everything_in(&pdf).windows(6).any(|part| part == b"SECRET"));
}
