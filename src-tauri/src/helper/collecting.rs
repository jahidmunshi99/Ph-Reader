//! Makes new files from pages of documents: for combining, splitting and extracting. The documents
//! are not changed.

use qpdf::{ObjectStreamMode, QPdf, QPdfDictionary};

use super::copying::Copying;
use super::outline::{self, Bookmark};
use super::pages::{Look, all, check};
use super::writing::wrong;
use super::{Failure, Output, Part, Problem, Take, describe, prepare, reopen, stamps};

/// Writes every file and reads it again.
pub(super) fn collect(
    parts: &[Part],
    outputs: &[Output],
    keeps_bookmarks: bool,
) -> Result<(), Failure> {
    let mut sources = Vec::new();
    for part in parts {
        let (pdf, _) = prepare(&part.input, &part.changes)?;
        // Pages of several documents have nothing in common that could be changed later.
        stamps::settle(&pdf)?;
        sources.push((all(&pdf)?, pdf));
    }
    for output in outputs {
        let (pdf, looks) = make(&sources, &output.takes, keeps_bookmarks)?;
        let versions = sources.iter().map(|(_, pdf)| pdf.get_pdf_version());
        let version = versions.fold("1.5".to_owned(), |a, b| if b > a { b } else { a });
        pdf.writer()
            .minimum_pdf_version(&version)
            .object_stream_mode(ObjectStreamMode::Generate)
            .write(&output.target)
            .map_err(|error| Failure::new(Problem::NotWritten, describe(&error)))?;
        check(&reopen(&output.target, None)?, &looks)?;
    }
    Ok(())
}

/// Makes one new file in memory, and gives how its pages must look.
fn make(
    sources: &[(Vec<QPdfDictionary>, QPdf)],
    takes: &[Take],
    keeps_bookmarks: bool,
) -> Result<(QPdf, Vec<Look>), Failure> {
    let to = QPdf::empty();
    let mut looks = Vec::new();
    let mut bookmarks = Vec::new();
    for take in takes {
        let source = sources.get(take.part);
        let (pages, pdf) = source.ok_or_else(|| wrong("the document is not named"))?;
        let mut copying = Copying::new(pdf.clone());
        for number in &take.pages {
            let page = number.checked_sub(1).and_then(|at| pages.get(at as usize));
            let page = page.ok_or_else(|| wrong("the page is not in the document"))?;
            looks.push(Look::of(page));
            copying.add(&to, page)?;
        }
        copying.finish(&to)?;
        let children = if keeps_bookmarks {
            outline::copy(copying.from(), &to, &copying.copied())
        } else {
            Vec::new()
        };
        match (&take.title, copying.first()) {
            (Some(title), Some(first)) => {
                let place = to.new_array();
                place.push(first);
                place.push(to.new_name("/Fit"));
                bookmarks.push(Bookmark {
                    title: to.new_utf8_string(&title.replace('\0', "")),
                    place: Some(place),
                    children,
                });
            }
            _ => bookmarks.extend(children),
        }
    }
    if looks.is_empty() {
        return Err(wrong("a file needs a page"));
    }
    outline::write(&to, bookmarks);
    Ok((to, looks))
}
