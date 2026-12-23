//! Changes the marks of a document in memory.

use qpdf::{QPdf, QPdfArray, QPdfDictionary, QPdfObject, QPdfObjectLike};

use super::appearance::{Drawing, draw};
use super::marks::{Kind, Mark, OWN_ID, Operation, Reply, color_parts};
use super::reading::{Entry, ObjectId, array, dictionary, entries};
use super::{Failure, Problem};

/// Marks are printed with the page.
const PRINTED: i64 = 1 << 2;
/// For entries that only carry a state.
const HIDDEN: i64 = 1 << 1;
/// Longest way up to the page that says how all are turned.
const DEEPEST: usize = 100;

/// Does all changes in order.
pub(super) fn apply(pdf: &QPdf, operations: &[Operation]) -> Result<(), Failure> {
    let mut document = Document {
        pdf,
        entries: entries(pdf)?,
    };
    for operation in operations {
        document.apply(operation)?;
    }
    Ok(())
}

fn wrong(detail: impl Into<String>) -> Failure {
    Failure::new(Problem::Request, detail)
}

struct Document<'a> {
    pdf: &'a QPdf,
    entries: Vec<Entry>,
}

impl Document<'_> {
    fn apply(&mut self, operation: &Operation) -> Result<(), Failure> {
        match operation {
            Operation::Add { mark } => {
                if self.entries.iter().any(|entry| entry.id == mark.id) {
                    return Err(wrong("the id is taken"));
                }
                let dictionary = self.pdf.new_dictionary();
                self.set_time(&dictionary, "/CreationDate", &mark.created);
                self.set_text(&dictionary, "/T", &mark.author);
                self.set_text(&dictionary, "/NM", &mark.id);
                self.paint(&dictionary, mark, &mark.created)?;
                self.append(mark.page, mark.id.clone(), dictionary, None)
            }
            Operation::Change { mark, at } => {
                let entry = self.find(&mark.id)?;
                if !entry.id.starts_with(OWN_ID) || entry.page != mark.page {
                    return Err(wrong("this mark cannot be drawn again"));
                }
                self.paint(&entry.dictionary, mark, at)
            }
            Operation::SetText { id, text, at } => {
                let entry = self.find(id)?;
                self.set_text(&entry.dictionary, "/Contents", text);
                self.set_time(&entry.dictionary, "/M", at);
                // Would be shown in place of the new words.
                entry.dictionary.remove("/RC");
                Ok(())
            }
            Operation::Remove { id } => {
                let object = self.find(id)?.object;
                self.remove(object)
            }
            Operation::AddReply { id, reply } => self.add_reply(id, reply, None),
            Operation::RemoveReply { id, reply_id } => {
                self.find(id)?;
                let object = self.find(reply_id)?.object;
                self.remove(object)
            }
            Operation::SetResolved {
                id,
                is_resolved,
                author,
                at,
                state_id,
            } => {
                let state = if *is_resolved { "Completed" } else { "None" };
                let reply = Reply {
                    id: state_id.clone(),
                    author: author.clone(),
                    created: at.clone(),
                    text: String::new(),
                };
                self.add_reply(id, &reply, Some(state))
            }
        }
    }

    fn find(&self, id: &str) -> Result<&Entry, Failure> {
        let found = self.entries.iter().find(|entry| entry.id == id);
        found.ok_or_else(|| wrong("the mark is not in the file"))
    }

    fn page(&self, number: u32) -> Result<QPdfDictionary, Failure> {
        number
            .checked_sub(1)
            .and_then(|index| self.pdf.get_page(index))
            .ok_or_else(|| wrong("the page is not in the file"))
    }

    /// Puts an annotation on a page.
    fn append(
        &mut self,
        number: u32,
        id: String,
        dictionary: QPdfDictionary,
        parent: Option<ObjectId>,
    ) -> Result<(), Failure> {
        let page = self.page(number)?;
        dictionary.set("/P", &page);
        let object = dictionary.into_indirect();
        let list = array(&page, "/Annots").unwrap_or_else(|| {
            let list = self.pdf.new_array();
            page.set("/Annots", &list);
            list
        });
        list.push(&object);
        self.entries.push(Entry {
            id,
            object: (object.get_id(), object.get_generation()),
            page: number,
            subtype: String::new(),
            dictionary: object.into(),
            parent,
        });
        Ok(())
    }

    /// Takes away an annotation, its answers and its popup.
    fn remove(&mut self, object: ObjectId) -> Result<(), Failure> {
        let mut gone = vec![object];
        let mut next = 0;
        while let Some(at) = gone.get(next).copied() {
            next += 1;
            for entry in &self.entries {
                let popup_of = entry
                    .dictionary
                    .get("/Parent")
                    .filter(QPdfObjectLike::is_indirect);
                let popup_of = popup_of.map(|parent| (parent.get_id(), parent.get_generation()));
                let is_popup = entry.subtype == "/Popup" && popup_of == Some(at);
                if (entry.parent == Some(at) || is_popup) && !gone.contains(&entry.object) {
                    gone.push(entry.object);
                }
            }
        }
        for entry in self
            .entries
            .extract_if(.., |entry| gone.contains(&entry.object))
        {
            let page = entry
                .page
                .checked_sub(1)
                .and_then(|index| self.pdf.get_page(index));
            let Some(mut list) = page.and_then(|page| array(&page, "/Annots")) else {
                continue;
            };
            let place = list
                .iter()
                .position(|item| (item.get_id(), item.get_generation()) == entry.object);
            if let Some(place) = place {
                list.remove(place);
            }
        }
        Ok(())
    }

    fn add_reply(&mut self, id: &str, reply: &Reply, state: Option<&str>) -> Result<(), Failure> {
        if self.entries.iter().any(|entry| entry.id == reply.id) {
            return Err(wrong("the id is taken"));
        }
        let to = self.find(id)?;
        let (page, object) = (to.page, to.object);
        let answer = self.pdf.new_dictionary();
        answer.set("/Type", self.pdf.new_name("/Annot"));
        answer.set("/Subtype", self.pdf.new_name("/Text"));
        answer.set("/IRT", &to.dictionary);
        if let Some(rect) = to.dictionary.get("/Rect") {
            answer.set("/Rect", rect);
        }
        self.set_text(&answer, "/NM", &reply.id);
        self.set_text(&answer, "/T", &reply.author);
        self.set_text(&answer, "/Contents", &reply.text);
        self.set_time(&answer, "/CreationDate", &reply.created);
        self.set_time(&answer, "/M", &reply.created);
        let hidden = if state.is_some() { HIDDEN } else { 0 };
        answer.set("/F", self.pdf.new_integer(PRINTED | hidden));
        // Without a drawing of their own some programs put a note sign on the page.
        let empty = Drawing {
            content: String::new(),
            space: [0.0, 0.0, 1.0, 1.0],
            turns: 0,
            is_marker: false,
        };
        self.set_drawing(&answer, &empty);
        if let Some(state) = state {
            self.set_text(&answer, "/StateModel", "Review");
            self.set_text(&answer, "/State", state);
        }
        self.append(page, reply.id.clone(), answer, Some(object))
    }

    /// Writes everything that decides how a mark looks and what it says.
    fn paint(&self, to: &QPdfDictionary, mark: &Mark, at: &str) -> Result<(), Failure> {
        if let Some(fault) = mark.fault() {
            return Err(wrong(fault));
        }
        let pdf = self.pdf;
        let subtype = match mark.kind {
            Kind::Highlight => "/Highlight",
            Kind::Underline => "/Underline",
            Kind::StrikeThrough => "/StrikeOut",
            Kind::Note => "/Text",
            Kind::TextBox => "/FreeText",
            Kind::Drawing => "/Ink",
            Kind::Rectangle => "/Square",
            Kind::Ellipse => "/Circle",
            Kind::Line | Kind::Arrow => "/Line",
            Kind::Stamp => "/Stamp",
            Kind::Other | Kind::Hidden => return Err(wrong("this kind is not written")),
        };
        to.set("/Type", pdf.new_name("/Annot"));
        to.set("/Subtype", pdf.new_name(subtype));
        to.set("/F", pdf.new_integer(PRINTED));
        to.set("/Rect", self.numbers(&mark.rect));
        self.set_text(to, "/Contents", &mark.text);
        self.set_time(to, "/M", at);
        let color = color_parts(&mark.color).unwrap_or_default();
        if mark.kind == Kind::TextBox {
            let [red, green, blue] = color;
            let size = mark.font_size;
            let line = format!("{red:.3} {green:.3} {blue:.3} rg /Helv {size:.2} Tf");
            self.set_text(to, "/DA", &line);
        } else {
            to.set("/C", self.numbers(&color));
        }
        let style = pdf.new_dictionary();
        style.set("/W", pdf.new_real(mark.width, 3));
        to.set("/BS", &style);
        if !mark.quads.is_empty() {
            let corners: Vec<_> = mark.quads.iter().flatten().copied().collect();
            to.set("/QuadPoints", self.numbers(&corners));
        }
        if !mark.strokes.is_empty() {
            let strokes = mark
                .strokes
                .iter()
                .map(|stroke| self.numbers(stroke).into());
            to.set("/InkList", pdf.new_array_from(strokes));
        }
        if let Some(line) = &mark.line {
            to.set("/L", self.numbers(line));
            let end = if mark.kind == Kind::Arrow {
                "/OpenArrow"
            } else {
                "/None"
            };
            let ends = ["/None", end].map(|name| pdf.new_name(name));
            to.set("/LE", pdf.new_array_from(ends));
        }
        if let (Kind::Stamp, Some(word)) = (mark.kind, mark.lines.first()) {
            self.set_text(to, "/PhReaderStamp", word);
        }
        if mark.kind == Kind::Note {
            to.set("/Name", pdf.new_name("/Note"));
        }
        let turns = self.turns(mark.page)?;
        let drawing = draw(mark, turns).map_err(|_| wrong("a sign is not in the fonts"))?;
        self.set_drawing(to, &drawing);
        Ok(())
    }

    fn set_drawing(&self, to: &QPdfDictionary, drawing: &Drawing) {
        let pdf = self.pdf;
        let matrix = match drawing.turns % 4 {
            0 => [1.0, 0.0, 0.0, 1.0, 0.0, 0.0],
            1 => [0.0, 1.0, -1.0, 0.0, 0.0, 0.0],
            2 => [-1.0, 0.0, 0.0, -1.0, 0.0, 0.0],
            _ => [0.0, -1.0, 1.0, 0.0, 0.0, 0.0],
        };
        let resources = pdf.new_dictionary();
        let mut content = drawing.content.clone();
        if drawing.is_marker {
            let blend = pdf.new_dictionary_from([
                ("/Type", pdf.new_name("/ExtGState")),
                ("/BM", pdf.new_name("/Multiply")),
            ]);
            let states = pdf.new_dictionary_from([("/Marker", blend)]);
            resources.set("/ExtGState", &states);
            content.insert_str(0, "/Marker gs\n");
        }
        let fonts = pdf.new_dictionary();
        for (key, name) in [("/Helv", "/Helvetica"), ("/HeBo", "/Helvetica-Bold")] {
            if content.contains(key) {
                let font = pdf.new_dictionary_from([
                    ("/Type", pdf.new_name("/Font")),
                    ("/Subtype", pdf.new_name("/Type1")),
                    ("/BaseFont", pdf.new_name(name)),
                    ("/Encoding", pdf.new_name("/WinAnsiEncoding")),
                ]);
                fonts.set(key, &font);
                resources.set("/Font", &fonts);
            }
        }
        let stream = pdf.new_stream(content);
        let about = stream.get_dictionary();
        about.set("/Type", pdf.new_name("/XObject"));
        about.set("/Subtype", pdf.new_name("/Form"));
        about.set("/BBox", self.numbers(&drawing.space));
        about.set("/Matrix", self.numbers(&matrix));
        about.set("/Resources", &resources);
        let normal = pdf.new_dictionary();
        normal.set("/N", &stream);
        to.set("/AP", &normal);
    }

    /// How often a page is turned to the right by a quarter. A page can leave that to its parents.
    fn turns(&self, number: u32) -> Result<u32, Failure> {
        let mut at = self.page(number)?;
        for _ in 0..DEEPEST {
            if let Some(angle) = at.get("/Rotate") {
                let angle = qpdf::QPdfScalar::from(angle).as_i64();
                return Ok(u32::try_from((angle / 90).rem_euclid(4)).unwrap_or_default());
            }
            match dictionary(&at, "/Parent") {
                Some(parent) => at = parent,
                None => break,
            }
        }
        Ok(0)
    }

    fn numbers(&self, numbers: &[f64]) -> QPdfArray {
        let numbers = numbers.iter();
        let numbers = numbers.map(|number| QPdfObject::from(self.pdf.new_real(*number, 3)));
        self.pdf.new_array_from(numbers)
    }

    fn set_text(&self, to: &QPdfDictionary, key: &str, text: &str) {
        // qpdf ends a text at a zero.
        let text = text.replace('\0', "");
        to.set(key, self.pdf.new_utf8_string(&text));
    }

    /// Writes a time such as `2026-12-23T10:12:00Z`; another one is left out.
    fn set_time(&self, to: &QPdfDictionary, key: &str, at: &str) {
        use time::format_description::well_known::Rfc3339;
        const FORM: &[time::format_description::BorrowedFormatItem<'_>] =
            time::macros::format_description!("D:[year][month][day][hour][minute][second]Z");
        let utc = time::OffsetDateTime::parse(at, &Rfc3339)
            .map(|time| time.to_offset(time::UtcOffset::UTC))
            .ok()
            .and_then(|time| time.format(FORM).ok());
        if let Some(date) = utc {
            to.set(key, self.pdf.new_string(&date));
        }
    }
}
