//! Makes new documents from pictures, words and office files, and smaller copies, with the real helper
//! program. What needs LibreOffice is only tried where it is installed.

// A failed step is a failed test.
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

use std::fs;
use std::io::Read;
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;

use ph_reader_lib::documents::{Documents, Source};
use ph_reader_lib::helper::creating::NewPage;
use ph_reader_lib::helper::marks::Mark;
use ph_reader_lib::helper::{Changes, Helper, Picture};
use ph_reader_lib::office::{self, Office};
use qpdf::{QPdf, QPdfDictionary, QPdfObjectLike, QPdfStream, StreamDecodeLevel};
use serde_json::json;
use tauri::Url;

fn helper() -> Helper {
    let patience = Duration::from_secs(60);
    Helper::at(env!("CARGO_BIN_EXE_ph-reader-helper"), patience)
}

fn fixture(name: &str) -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../tests/fixtures")
        .join(name)
}

/// Makes an object as the interface sends it.
fn object(kind: &str, page: u32, more: serde_json::Value) -> Mark {
    let mut mark = json!({
        "id": "phr-1", "page": page, "kind": kind, "rect": [50.0, 50.0, 250.0, 250.0],
        "color": "#000000", "text": "", "author": "", "created": "", "replies": [],
    });
    let all = mark.as_object_mut().unwrap();
    all.extend(more.as_object().unwrap().clone());
    serde_json::from_value(mark).unwrap()
}

const A4: NewPage = NewPage {
    width: 595.0,
    height: 842.0,
};

/// The smallest PNG begins like this; only the beginning is looked at.
const PNG: &[u8] = b"\x89PNG\r\n\x1a\nrest";

#[test]
fn makes_a_document_from_pictures_and_words() {
    let folder = tempfile::tempdir().unwrap();
    let file = folder.path().join("photo.jpg");
    fs::write(&file, "a photo").unwrap();
    let documents = Documents::default();
    let id = documents.open_sources(&[file]).documents[0].id;
    let picture = Picture {
        id: "one".into(),
        width: 1,
        height: 1,
        is_jpeg: true,
        is_gray: false,
        data: "".into(),
        alpha: None,
    };
    let jpeg = b"\xff\xd8\xff\xe0 not looked at";
    documents.add_picture(id, picture, jpeg, None).unwrap();
    let words = json!({ "fontSize": 11.0, "lines": ["First line", "", "Caf\u{e9}"] });
    let objects = vec![
        object("image", 1, json!({ "image": "one" })),
        object("textBox", 2, words),
    ];
    let target = folder.path().join("new.pdf");
    let wide = NewPage {
        width: 842.0,
        height: 595.0,
    };
    documents
        .create(&helper(), vec![wide, A4], objects, &target)
        .unwrap();

    let pdf = QPdf::read(&target).unwrap();
    assert_eq!(pdf.get_num_pages().unwrap(), 2);
    let find = |of: &QPdfDictionary, key: &str| of.get(key).unwrap();
    let drawing = |page: u32| {
        let page = pdf.get_page(page).unwrap();
        let list = find(&find(&page, "/Resources").into(), "/XObject");
        let list = QPdfDictionary::from(list);
        let name = &list.keys()[0];
        QPdfStream::from(list.get(name).unwrap())
    };
    let form = drawing(0).get_dictionary();
    let images = find(&find(&form, "/Resources").into(), "/XObject");
    let image = QPdfStream::from(find(&images.into(), "/Im"));
    // The photo is in the file as it was.
    assert_eq!(&*image.get_data(StreamDecodeLevel::None).unwrap(), jpeg);
    let content = drawing(1).get_data(StreamDecodeLevel::All).unwrap();
    let content = String::from_utf8(content.to_vec()).unwrap();
    assert!(content.contains("<4669727374206c696e65> Tj"), "{content}");
    assert!(content.contains("<436166e9> Tj"), "{content}");
}

#[test]
fn refuses_a_document_that_cannot_be() {
    let folder = tempfile::tempdir().unwrap();
    let target = folder.path().join("new.pdf");
    let bengali = json!({ "fontSize": 11.0, "lines": ["নদী"] });
    let point = NewPage {
        width: 0.0,
        height: 842.0,
    };
    for (pages, objects) in [
        (vec![], vec![]),
        (vec![point], vec![]),
        (vec![A4], vec![object("textBox", 1, bengali)]),
        (
            vec![A4],
            vec![object("image", 1, json!({ "image": "none" }))],
        ),
        (vec![A4], vec![object("cover", 2, json!({}))]),
    ] {
        let made = Documents::default().create(&helper(), pages, objects, &target);
        assert_eq!(made.unwrap_err().code(), "INTERNAL");
        assert_eq!(fs::read_dir(folder.path()).unwrap().count(), 0);
    }
}

/// Makes a document whose content is not packed.
fn loose(folder: &Path) -> PathBuf {
    let pdf = QPdf::empty();
    for _ in 0..20 {
        let page = pdf.new_dictionary();
        page.set("/Type", pdf.new_name("/Page"));
        let sides = pdf.new_array();
        for side in [0, 0, 595, 842] {
            sides.push(pdf.new_integer(side));
        }
        page.set("/MediaBox", &sides);
        page.set("/Contents", pdf.new_stream("0 0 10 10 re f\n".repeat(200)));
        pdf.add_page(page.into_indirect(), false).unwrap();
    }
    let path = folder.join("loose.pdf");
    pdf.writer().compress_streams(false).write(&path).unwrap();
    path
}

#[test]
fn makes_a_document_smaller_and_keeps_what_is_on_it() {
    let folder = tempfile::tempdir().unwrap();
    let path = loose(folder.path());
    let documents = Documents::default();
    let shrink = |path: PathBuf, password: Option<&str>| {
        let source = Source {
            id: documents.open(&[path]).documents[0].id,
            password: password.map(Into::into),
            changes: Changes::default(),
        };
        documents.shrink(&helper(), source).unwrap()
    };
    let shrunk = shrink(path.clone(), None);
    assert_eq!(shrunk.before, fs::metadata(&path).unwrap().len());
    assert!(shrunk.after < shrunk.before / 5, "{shrunk:?}");
    let file = shrunk.file.unwrap();
    let content = |path: &Path| {
        let page = QPdf::read(path).unwrap().get_page(7).unwrap();
        page.get_page_content_data().unwrap().to_vec()
    };
    assert_eq!(content(&file), content(&path));

    // What is small already is not saved again.
    let small = folder.path().join("small.pdf");
    fs::copy(&file, &small).unwrap();
    let again = shrink(small, None);
    assert!(again.file.is_none(), "{again:?}");

    // A protected document stays protected.
    let locked = shrink(fixture("password-is-open-sesame.pdf"), Some("open sesame"));
    if let Some(file) = locked.file {
        assert!(QPdf::read(&file).is_err());
        assert!(QPdf::read_encrypted(&file, "open sesame").is_ok());
    }
}

#[test]
fn saves_pictures_beside_each_other_and_nothing_else() {
    let folder = tempfile::tempdir().unwrap();
    let path = loose(folder.path());
    let documents = Documents::default();
    let id = documents.open(&[path]).documents[0].id;
    let save = |name: &str, content: &[u8]| documents.save_picture(id, name, content);
    let name = |path: PathBuf| path.file_name().unwrap().to_string_lossy().into_owned();
    assert_eq!(name(save("a-1", PNG).unwrap()), "a-1.png");
    assert_eq!(name(save("a-1", PNG).unwrap()), "a-1 (2).png");
    assert_eq!(name(save("a-1", b"\xff\xd8\xff").unwrap()), "a-1.jpg");
    let outside = save("../../a", PNG).unwrap();
    let inside = documents.parts_folder(id, None).unwrap();
    assert_eq!(outside.parent(), Some(inside.as_path()));
    assert_eq!(save("a", b"MZ").unwrap_err().code(), "INTERNAL");
    assert_eq!(fs::read_dir(folder.path()).unwrap().count(), 5);
}

/// CI installs LibreOffice and sets this, so that these tests cannot be left out there unseen.
fn is_office_needed() -> bool {
    std::env::var_os("PH_OFFICE_TESTS").is_some()
}

/// Gives LibreOffice, or says that it is not there.
fn libreoffice() -> Option<PathBuf> {
    let program = office::find(None);
    if program.is_none() {
        assert!(!is_office_needed(), "LibreOffice is not installed");
        eprintln!("LibreOffice is not installed, so this is not tried");
    }
    program
}

/// Settings that trust the documents in a folder and load what they link to, without asking.
fn settings_that_load_links(folder: &Path) -> String {
    // LibreOffice can write the folder in another way: Windows has short names, and macOS has links.
    let full = fs::canonicalize(folder).unwrap();
    let full = PathBuf::from(full.to_str().unwrap().trim_start_matches(r"\\?\"));
    let trusted: String = [folder, &full]
        .iter()
        .map(|folder| format!("<it>{}</it>", Url::from_file_path(folder).unwrap()))
        .collect();
    format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="SecureURL" oor:op="fuse"><value>{trusted}</value></prop></item>
<item oor:path="/org.openoffice.Office.Writer/Content/Update"><prop oor:name="Link" oor:op="fuse"><value>0</value></prop></item>
</oor:items>
"#
    )
}

#[test]
fn converts_an_office_file_without_the_internet() {
    let Some(program) = libreoffice() else { return };
    // The document wants a picture from here.
    let server = TcpListener::bind("127.0.0.1:0").unwrap();
    let port = server.local_addr().unwrap().port();
    let was_asked = Arc::new(AtomicBool::new(false));
    let flag = Arc::clone(&was_asked);
    thread::spawn(move || {
        while let Ok((mut stream, _)) = server.accept() {
            flag.store(true, Ordering::Relaxed);
            let _ = stream.read(&mut [0; 64]);
        }
    });
    let folder = tempfile::tempdir().unwrap();
    let source = folder.path().join("--a name নদী.fodt");
    let text = format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<office:document xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" xmlns:xlink="http://www.w3.org/1999/xlink" office:version="1.3" office:mimetype="application/vnd.oasis.opendocument.text">
<office:body><office:text><text:p>Hello</text:p>
<text:p><draw:frame svg:width="2cm" svg:height="2cm" text:anchor-type="as-char"><draw:image xlink:href="http://127.0.0.1:{port}/a.png"/></draw:frame></text:p>
</office:text></office:body></office:document>"#
    );
    fs::write(&source, text).unwrap();
    let converted = Office::default().convert(&program, &source).unwrap();
    let path = converted.as_ref().unwrap().path();
    assert_eq!(QPdf::read(&path).unwrap().get_num_pages().unwrap(), 1);
    assert!(!was_asked.load(Ordering::Relaxed));
    drop(converted);
    assert!(!path.exists());
    assert_eq!(fs::read_dir(folder.path()).unwrap().count(), 1);

    // With settings that allow it, LibreOffice does load the picture, so the test above says something.
    // Since 26.8.2 it needs to be told so. Some packages of LibreOffice can load nothing at all.
    let plain = tempfile::tempdir().unwrap();
    let same = plain.path().join("document.fodt");
    fs::copy(&source, &same).unwrap();
    let profile = plain.path().join("profile");
    fs::create_dir_all(profile.join("user")).unwrap();
    let settings = profile.join("user/registrymodifications.xcu");
    fs::write(settings, settings_that_load_links(plain.path())).unwrap();
    let status = Command::new(&program)
        .arg(format!(
            "-env:UserInstallation={}",
            Url::from_directory_path(&profile).unwrap()
        ))
        .args(["--headless", "--convert-to", "pdf", "--outdir"])
        .arg(plain.path())
        .arg(&same)
        .status()
        .unwrap();
    assert!(status.success());
    let can_ask = was_asked.load(Ordering::Relaxed);
    assert!(can_ask || !is_office_needed(), "it never loads pictures");
}

#[test]
fn stops_when_the_person_wants() {
    let Some(program) = libreoffice() else { return };
    let folder = tempfile::tempdir().unwrap();
    let source = folder.path().join("a.txt");
    fs::write(&source, "words\n".repeat(200_000)).unwrap();
    let office = Office::default();
    thread::scope(|scope| {
        let work = scope.spawn(|| office.convert(&program, &source));
        thread::sleep(Duration::from_millis(700));
        office.stop();
        assert!(work.join().unwrap().unwrap().is_none());
    });
}

#[test]
fn says_when_libreoffice_cannot_read_a_file() {
    let Some(program) = libreoffice() else { return };
    let folder = tempfile::tempdir().unwrap();
    let source = folder.path().join("a.docx");
    fs::write(&source, b"PK\x03\x04 broken").unwrap();
    let error = Office::default().convert(&program, &source);
    assert_eq!(error.unwrap_err().code(), "OFFICE_FAILED");
}
