//! Recognizes text with the real programs, and puts it into files. `scripts/get-tesseract.js` must have
//! run before.

// A failed step is a failed test.
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

use ph_reader_lib::helper::recognized::{Line, PageText, Word};
use ph_reader_lib::helper::{Changes, Helper, Input, Part};
use ph_reader_lib::recognition::{Data, Language, Picture, Recognizer};
use qpdf::{QPdf, QPdfDictionary, QPdfScalar, QPdfStream, StreamDecodeLevel};

const PATIENCE: Duration = Duration::from_secs(60);

fn root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).into()
}

fn recognizer() -> Recognizer {
    let programs = fs::read_dir(root().join("binaries"))
        .expect("run scripts/get-tesseract.js first")
        .filter_map(|entry| Some(entry.ok()?.path()));
    let program = programs
        .into_iter()
        .find(|path| path.extension().is_none_or(|ending| ending != "txt"))
        .unwrap();
    Recognizer::at(program, root().join("tessdata"), PATIENCE)
}

fn fixture(name: &str) -> PathBuf {
    root().join("../tests/fixtures/recognition").join(name)
}

/// Gives the picture of a scan as the interface would draw it at 300 dots per inch.
fn scan(name: &str) -> Picture {
    let pdf = QPdf::read(fixture(&format!("{name}.pdf"))).unwrap();
    let page = pdf.get_page(0).unwrap();
    let find = |of: &QPdfDictionary, key: &str| of.get(key).unwrap();
    let images = find(&find(&page, "/Resources").into(), "/XObject");
    let image = QPdfStream::from(find(&images.into(), "/Im"));
    let about = image.get_dictionary();
    let side = |key: &str| QPdfScalar::from(about.get(key).unwrap()).as_u32() as usize;
    let (width, height) = (side("/Width"), side("/Height"));
    let pixels = image.get_data(StreamDecodeLevel::All).unwrap();
    let at = |x: usize, y: usize| u32::from(pixels[y.min(height - 1) * width + x.min(width - 1)]);
    let twice = (0..height * 2)
        .flat_map(|y| (0..width * 2).map(move |x| (x, y)))
        .map(|(x, y)| {
            let (x, y, right, down) = (x / 2, y / 2, x % 2, y % 2);
            let sum = at(x, y) + at(x + right, y) + at(x, y + down) + at(x + right, y + down);
            (sum / 4) as u8
        })
        .collect();
    Picture::new(width as u32 * 2, height as u32 * 2, 300, twice).unwrap()
}

/// Counts how many signs have to be changed to make one text the other.
fn distance(a: &str, b: &str) -> usize {
    let b: Vec<char> = b.chars().collect();
    let mut last: Vec<usize> = (0..=b.len()).collect();
    for (row, sign) in a.chars().enumerate() {
        let mut now = vec![row + 1];
        for (at, other) in b.iter().enumerate() {
            let same = last[at] + usize::from(sign != *other);
            now.push(same.min(last[at + 1] + 1).min(now[at] + 1));
        }
        last = now;
    }
    last[b.len()]
}

/// Recognizes a scan and gives how many of 1000 signs are wrong.
fn faults(name: &str, languages: &[Language], data: Data) -> usize {
    let lines = recognizer()
        .recognize(&scan(name), languages, data)
        .unwrap();
    let words: Vec<_> = lines.iter().flat_map(|line| &line.words).collect();
    assert!(
        words
            .iter()
            .all(|word| (0.0..=100.0).contains(&word.confidence))
    );
    let found: Vec<_> = words.iter().map(|word| word.text.as_str()).collect();
    let text = fs::read_to_string(fixture(&format!("{name}.txt"))).unwrap();
    let expected: Vec<_> = text.split_whitespace().collect();
    let (found, expected) = (found.join(" "), expected.join(" "));
    distance(&found, &expected) * 1000 / expected.chars().count()
}

#[test]
fn reads_a_shaded_skew_and_grainy_scan() {
    let english = [Language::English];
    for data in [Data::Fast, Data::Best] {
        let faults = faults("english", &english, data);
        assert!(faults <= 10, "{data:?}: {faults}");
    }
}

#[test]
fn reads_bengali_also_together_with_english() {
    use Language::{Bengali, English};
    for languages in [&[Bengali][..], &[English, Bengali], &[Bengali, English]] {
        let faults = faults("bengali", languages, Data::Fast);
        assert!(faults <= 20, "{languages:?}: {faults}");
    }
    let faults = faults("english", &[English, Bengali], Data::Fast);
    assert!(faults <= 10, "{faults}");
}

#[test]
fn empty_paper_has_no_text() {
    let picture = Picture::new(1000, 1000, 200, vec![230; 1_000_000]).unwrap();
    let lines = recognizer().recognize(&picture, &[Language::English], Data::Fast);
    assert_eq!(lines.unwrap(), []);
}

#[test]
fn stops_a_program_that_takes_too_long() {
    let slow = recognizer();
    let picture = scan("english");
    let slow = slow.with_patience(Duration::from_millis(1));
    let error = slow.recognize(&picture, &[Language::English], Data::Best);
    assert_eq!(error.unwrap_err().code(), "ENGINE_FAILED");
}

fn line(text: &str, start: [f64; 2], end: [f64; 2]) -> Line {
    let words: Vec<_> = text.split(' ').collect();
    let part = 1.0 / words.len() as f64;
    let words = words.iter().enumerate().map(|(at, word)| Word {
        text: (*word).into(),
        from: at as f64 * part,
        to: (at as f64 + 0.9) * part,
    });
    Line {
        start,
        end,
        height: 12.0,
        words: words.collect(),
    }
}

fn helper() -> Helper {
    Helper::at(env!("CARGO_BIN_EXE_ph-reader-helper"), PATIENCE)
}

fn part(name: &Path, password: Option<&str>) -> Part {
    Part {
        input: Input {
            path: name.into(),
            password: password.map(Into::into),
            ..Input::default()
        },
        changes: Changes::default(),
    }
}

#[test]
fn puts_unseen_text_on_a_page_and_keeps_the_picture() {
    let folder = tempfile::tempdir().unwrap();
    let target = folder.path().join("new.pdf");
    let texts = vec![PageText {
        page: 1,
        lines: vec![
            line("Hello world", [50.0, 200.0], [250.0, 200.0]),
            line("নদী 😀", [50.0, 170.0], [250.0, 174.0]),
        ],
    }];
    let source = fixture("english.pdf");
    helper()
        .recognize(part(&source, None), texts, &target)
        .unwrap();
    let pdf = QPdf::read(&target).unwrap();
    let page = pdf.get_page(0).unwrap();
    let content = page.get_page_content_data().unwrap();
    let content = String::from_utf8(content.to_vec()).unwrap();
    assert!(content.contains("/Im Do"));
    assert!(content.contains("3 Tr"));
    assert!(content.contains("<00480065006c006c006f> Tj"), "{content}");
    // A sign outside the first 65536 is two numbers.
    assert!(content.contains("<d83dde00> Tj"), "{content}");
}

#[test]
fn keeps_the_password_of_a_file() {
    let folder = tempfile::tempdir().unwrap();
    let target = folder.path().join("new.pdf");
    let source = root().join("../tests/fixtures/password-is-open-sesame.pdf");
    let texts = vec![PageText {
        page: 2,
        lines: vec![line("Hello", [50.0, 200.0], [250.0, 200.0])],
    }];
    let part = part(&source, Some("open sesame"));
    helper().recognize(part, texts, &target).unwrap();
    assert!(QPdf::read(&target).is_err());
    assert!(QPdf::read_encrypted(&target, "open sesame").is_ok());
}

#[test]
fn refuses_what_is_no_text_on_a_page() {
    let folder = tempfile::tempdir().unwrap();
    let source = fixture("english.pdf");
    let good = line("Hello", [50.0, 200.0], [250.0, 200.0]);
    let mut backwards = good.clone();
    backwards.words[0].to = 0.0;
    let mut nowhere = good.clone();
    nowhere.height = f64::INFINITY;
    let mut signs = good.clone();
    signs.words[0].text = "a\nb".into();
    let point = line("Hello", [50.0, 200.0], [50.0, 200.0]);
    for (page, line) in [
        (2, good),
        (1, backwards),
        (1, nowhere),
        (1, signs),
        (1, point),
    ] {
        let target = folder.path().join("new.pdf");
        let texts = vec![PageText {
            page,
            lines: vec![line],
        }];
        let error = helper().recognize(part(&source, None), texts, &target);
        assert!(error.is_err());
        assert!(!target.exists());
    }
}
