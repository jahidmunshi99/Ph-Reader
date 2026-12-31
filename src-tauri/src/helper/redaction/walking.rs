//! Goes through the content of a page as a program that draws it does, and writes it again without
//! the letters, pictures and lines in some areas.

use std::collections::{HashMap, HashSet};
use std::rc::Rc;

use qpdf::{
    QPdf, QPdfArray, QPdfDictionary, QPdfObject, QPdfObjectLike, QPdfObjectType, QPdfStream,
    StreamDecodeLevel,
};

use super::super::reading::{ObjectId, dictionary, id_of, name, numbers};
use super::content::{Item, Reader, Step, decimal, write_text};
use super::images;
use super::layers::Layers;
use super::letters::Letters;
use super::replacing::Old;
use super::shapes::{Area, Matrix, Path, Point, around, meet};
use super::{Removed, Trouble};

/// How deep parts of pages can be inside each other. A damaged file can go in a circle.
const DEEPEST: usize = 24;
/// The most steps on one page.
const MOST_STEPS: usize = 20_000_000;
/// How much of a letter at each side does not count, so that the ones beside an area stay.
const EDGE: f64 = 0.2;
/// Letters that are narrower belong to the one before, such as accents.
const NARROW: f64 = 0.02;
/// Letters that are drawn but not seen.
const UNSEEN: f64 = 3.0;

/// The lists of a page whose entries can hold something of its content.
const LISTS: [&str; 4] = ["/XObject", "/Pattern", "/ExtGState", "/Properties"];
/// Words for people who cannot see the page. They can repeat what was taken out.
const SAID: [&str; 4] = ["/ActualText", "/Alt", "/E", "/T"];
/// Those that say how words are spelled.
const SPELLED: [&str; 2] = ["/ActualText", "/E"];

/// What is taken out of pages.
pub(super) struct Walk<'a> {
    pub pdf: &'a QPdf,
    /// The areas of this page.
    pub areas: Vec<Area>,
    /// Which layers are hidden, when these and unseen letters are taken out too.
    pub hidden: Option<&'a Layers>,
    /// Only looks if something is in the areas.
    pub is_check: bool,
    /// What was found in the areas.
    pub removed: Removed,
    /// Pictures that parts were taken out of.
    pub cleaned: HashSet<ObjectId>,
    /// Pictures that stay as they are on this page.
    pub kept: HashSet<ObjectId>,
    /// For words that are replaced, what was found in each area. Everything but letters stays then,
    /// also when it cannot be read.
    pub words: Option<Vec<Old>>,
    fonts: HashMap<ObjectId, Option<Rc<Letters>>>,
    letter_uses: HashMap<ObjectId, HashSet<(usize, String)>>,
    steps: usize,
    names: usize,
}

/// New content with what it uses.
pub(super) struct Rewritten {
    pub content: Vec<u8>,
    pub resources: QPdfDictionary,
    /// Whether something was taken out of the content.
    pub is_changed: bool,
}

#[derive(Clone)]
struct State {
    matrix: Matrix,
    font: Option<Rc<Letters>>,
    /// The font as the file has it.
    about: Option<QPdfObject>,
    size: f64,
    letter_space: f64,
    word_space: f64,
    stretch: f64,
    line: f64,
    rise: f64,
    mode: f64,
    /// Whether shapes are filled, or lines drawn, with small pictures again and again.
    is_tiled: [bool; 2],
}

impl State {
    fn new(matrix: Matrix) -> Self {
        Self {
            matrix,
            font: None,
            about: None,
            size: 0.0,
            letter_space: 0.0,
            word_space: 0.0,
            stretch: 1.0,
            line: 0.0,
            rise: 0.0,
            mode: 0.0,
            is_tiled: [false; 2],
        }
    }
}

/// The resources that content names, and what comes in addition.
struct Used {
    old: QPdfDictionary,
    names: HashSet<(usize, String)>,
    new: Vec<(usize, String, QPdfObject)>,
}

impl Used {
    fn find(&self, list: usize, name: &str) -> Option<QPdfObject> {
        dictionary(&self.old, LISTS[list])?.get(name)
    }

    /// Notes that the new content names something as the old one does.
    fn keep(&mut self, list: usize, name: &str) {
        self.names.insert((list, name.to_owned()));
    }

    /// Something that is named nowhere any more would still be in the file, so only what is used
    /// stays in the lists. With `keeps_all` nothing goes.
    fn write(mut self, pdf: &QPdf, keeps_all: bool) -> QPdfDictionary {
        let to = pdf.new_dictionary();
        for key in self.old.keys() {
            if let Some(value) = self.old.get(&key) {
                to.set(&key, value);
            }
        }
        for (at, key) in LISTS.iter().enumerate() {
            let list = pdf.new_dictionary();
            let old = dictionary(&self.old, key);
            if keeps_all {
                let all = old.iter().flat_map(|old| old.keys());
                self.names.extend(all.map(|name| (at, name)));
            }
            for (_, name) in self.names.iter().filter(|(list, _)| *list == at) {
                if let Some(value) = old.as_ref().and_then(|old| old.get(name)) {
                    list.set(name, value);
                }
            }
            for (_, name, value) in self.new.iter().filter(|(list, ..)| *list == at) {
                list.set(name, value);
            }
            if list.keys().is_empty() {
                to.remove(key);
            } else {
                to.set(key, &list);
            }
        }
        to
    }
}

/// What the drawn letters of a font use of the lists of the page, when it has none of its own.
fn uses_of_letters(font: &QPdfDictionary) -> Result<HashSet<(usize, String)>, Trouble> {
    let mut names = HashSet::new();
    if name(font, "/Subtype") != "/Type3" || font.has("/Resources") {
        return Ok(names);
    }
    let letters = dictionary(font, "/CharProcs").ok_or(Trouble)?;
    for letter in letters.keys().iter().filter_map(|key| letters.get(key)) {
        if letter.get_type() != QPdfObjectType::Stream {
            continue;
        }
        let data = data_of(&letter.into())?;
        let mut reader = Reader::new(&data);
        while let Some(step) = reader.next()? {
            let list = match step.operator {
                b"Do" => 0,
                b"scn" | b"SCN" => 1,
                b"gs" => 2,
                b"BDC" | b"DP" => 3,
                _ => continue,
            };
            if let Some(name) = step.items.last().and_then(Item::name) {
                names.insert((list, name.to_owned()));
            }
        }
    }
    Ok(names)
}

pub(super) fn data_of(stream: &QPdfStream) -> Result<Vec<u8>, Trouble> {
    let data = stream
        .get_data(StreamDecodeLevel::Generalized)
        .map_err(|_| Trouble)?;
    // Without content qpdf gives no address, which must not be read.
    Ok(if data.is_empty() {
        Vec::new()
    } else {
        data.as_ref().to_vec()
    })
}

impl<'a> Walk<'a> {
    pub fn new(pdf: &'a QPdf, hidden: Option<&'a Layers>, is_check: bool) -> Self {
        Self {
            pdf,
            areas: Vec::new(),
            hidden,
            is_check,
            removed: Removed::default(),
            cleaned: HashSet::new(),
            kept: HashSet::new(),
            words: None,
            fonts: HashMap::new(),
            letter_uses: HashMap::new(),
            steps: 0,
            names: 0,
        }
    }

    /// Goes through the content of a page.
    pub fn page(
        &mut self,
        content: &[u8],
        resources: QPdfDictionary,
        areas: Vec<Area>,
    ) -> Result<Rewritten, Trouble> {
        self.areas = areas;
        self.steps = 0;
        self.content(content, resources, State::new(Matrix::SAME), 0)
    }

    fn content(
        &mut self,
        content: &[u8],
        resources: QPdfDictionary,
        state: State,
        depth: usize,
    ) -> Result<Rewritten, Trouble> {
        if depth > DEEPEST {
            return Err(Trouble);
        }
        let names = if self.words.is_some() {
            HashSet::new()
        } else {
            self.names_of_fonts(&resources)?
        };
        let mut part = Part {
            content,
            out: Vec::with_capacity(content.len() + 64),
            is_changed: false,
            state,
            kept: Vec::new(),
            matrix: Matrix::SAME,
            line: Matrix::SAME,
            is_lost: false,
            before: None,
            path: Path::default(),
            waiting: Vec::new(),
            clip: None,
            marked: Vec::new(),
            used: Used {
                old: resources,
                names,
                new: Vec::new(),
            },
            depth,
        };
        let mut reader = Reader::new(content);
        while let Some(step) = reader.next()? {
            self.steps += 1;
            if self.steps > MOST_STEPS {
                return Err(Trouble);
            }
            self.step(&mut part, &step)?;
        }
        for _ in &part.kept {
            part.out.extend(b"\nQ");
        }
        Ok(Rewritten {
            content: part.out,
            resources: part.used.write(self.pdf, self.words.is_some()),
            is_changed: part.is_changed,
        })
    }

    /// Letters that are little pages can use the lists of the page that they are on.
    fn names_of_fonts(
        &mut self,
        resources: &QPdfDictionary,
    ) -> Result<HashSet<(usize, String)>, Trouble> {
        let mut names = HashSet::new();
        let fonts = dictionary(resources, "/Font");
        for font in fonts
            .iter()
            .flat_map(|fonts| fonts.keys().into_iter().map(move |key| (fonts, key)))
            .filter_map(|(fonts, key)| dictionary(fonts, &key))
        {
            let id = id_of(&font);
            let known = self.letter_uses.get(&id).filter(|_| id.0 != 0);
            let uses = match known {
                Some(uses) => uses.clone(),
                None => uses_of_letters(&font)?,
            };
            names.extend(uses.iter().cloned());
            self.letter_uses.insert(id, uses);
        }
        Ok(names)
    }

    fn meets(&self, shape: &[Point; 4]) -> bool {
        self.areas.iter().any(|area| meet(shape, *area))
    }

    /// Remembers a letter that is replaced, with its font.
    fn note(&mut self, shape: &[Point; 4], state: &State) {
        let Some(words) = &mut self.words else { return };
        for (old, _) in words
            .iter_mut()
            .zip(&self.areas)
            .filter(|(_, area)| meet(shape, **area))
        {
            old.letters += 1;
            old.is_seen |= state.mode != UNSEEN;
            if old.font.is_none() {
                old.font = state.about.clone().zip(state.font.clone());
            }
        }
    }

    #[allow(clippy::too_many_lines)] // One entry for each operator.
    fn step(&mut self, part: &mut Part, step: &Step) -> Result<(), Trouble> {
        let one = step.numbers::<1>();
        match step.operator {
            b"q" => part.kept.push(part.state.clone()),
            b"Q" => match part.kept.pop() {
                Some(state) => part.state = state,
                // One too many would undo what is around the content.
                None => return Ok(()),
            },
            b"cm" => {
                let matrix = Matrix(step.numbers().ok_or(Trouble)?);
                part.state.matrix = matrix.then(part.state.matrix);
            }
            b"gs" => return self.graphics(part, step),
            b"cs" | b"CS" | b"g" | b"rg" | b"k" | b"G" | b"RG" | b"K" => {
                let is_line = step.operator[0].is_ascii_uppercase();
                part.state.is_tiled[usize::from(is_line)] = false;
            }
            b"scn" | b"SCN" | b"sc" | b"SC" => {
                let pattern = step.items.last().and_then(Item::name);
                let is_line = step.operator[0] == b'S';
                part.state.is_tiled[usize::from(is_line)] = match pattern {
                    Some(name) => {
                        part.used.keep(1, name);
                        // One with colours that flow into each other is not a stream.
                        let pattern = part.used.find(1, name);
                        pattern.is_some_and(|it| it.get_type() == QPdfObjectType::Stream)
                    }
                    None => false,
                };
            }

            b"BT" => {
                part.matrix = Matrix::SAME;
                part.line = Matrix::SAME;
                part.is_lost = false;
                part.before = None;
            }
            b"Tf" => {
                let [Item::Name(name), Item::Number(size)] = &step.items[..] else {
                    return Err(Trouble);
                };
                part.state.size = *size;
                if !self.areas.is_empty() || self.hidden.is_some() {
                    let fonts = dictionary(&part.used.old, "/Font");
                    let font = fonts.and_then(|fonts| dictionary(&fonts, name));
                    part.state.font = font.as_ref().and_then(|font| self.font(font));
                    part.state.about = font.map(Into::into);
                }
            }
            b"Tc" => part.state.letter_space = one.ok_or(Trouble)?[0],
            b"Tw" => part.state.word_space = one.ok_or(Trouble)?[0],
            b"Tz" => part.state.stretch = one.ok_or(Trouble)?[0] / 100.0,
            b"TL" => part.state.line = one.ok_or(Trouble)?[0],
            b"Ts" => part.state.rise = one.ok_or(Trouble)?[0],
            b"Tr" => part.state.mode = one.ok_or(Trouble)?[0],
            b"Td" | b"TD" => {
                let [x, y] = step.numbers().ok_or(Trouble)?;
                if step.operator == b"TD" {
                    part.state.line = -y;
                }
                part.next_line(x, y);
            }
            b"T*" => part.next_line(0.0, -part.state.line),
            b"Tm" => {
                part.line = Matrix(step.numbers().ok_or(Trouble)?);
                part.matrix = part.line;
                part.is_lost = false;
            }
            b"Tj" | b"TJ" | b"'" | b"\"" => return self.show(part, step),

            b"m" | b"l" | b"c" | b"v" | b"y" | b"h" | b"re" => return self.draw(part, step),
            b"W" | b"W*" => {
                part.clip = Some(step.operator == b"W*");
                part.waiting.push(b'\n');
                part.waiting.extend(&part.content[step.place.clone()]);
                return Ok(());
            }
            b"S" | b"s" | b"f" | b"F" | b"f*" | b"B" | b"B*" | b"b" | b"b*" | b"n" => {
                return self.paint(part, step);
            }
            b"sh" if part.is_hidden() => {
                part.is_changed = true;
                return Ok(());
            }
            b"Do" => return self.place(part, step),
            b"BI" => return self.place_picture(part, step),

            b"BMC" => part.marked.push(false),
            b"BDC" | b"DP" => return self.mark(part, step),
            b"EMC" => {
                part.marked.pop();
            }
            _ => {}
        }
        part.copy(step);
        Ok(())
    }

    fn font(&mut self, font: &QPdfDictionary) -> Option<Rc<Letters>> {
        let id = id_of(font);
        if id.0 == 0 {
            return Letters::of(font).map(Rc::new);
        }
        self.fonts
            .entry(id)
            .or_insert_with(|| Letters::of(font).map(Rc::new))
            .clone()
    }

    /// Words, without the letters in the areas. Where these were stays free.
    fn show(&mut self, part: &mut Part, step: &Step) -> Result<(), Trouble> {
        let state = &mut part.state;
        let hides = part.marked.contains(&true) || (self.hidden.is_some() && state.mode == UNSEEN);
        if self.areas.is_empty() && !hides {
            part.copy(step);
            return Ok(());
        }
        let mut lead: Vec<u8> = Vec::new();
        let words = match (step.operator, &step.items[..]) {
            (b"\"", [Item::Number(word), Item::Number(letter), words]) => {
                state.word_space = *word;
                state.letter_space = *letter;
                lead.extend(format!("{} Tw {} Tc ", decimal(*word), decimal(*letter)).bytes());
                words
            }
            (_, [words]) => words,
            _ => return Err(Trouble),
        };
        if matches!(step.operator, b"'" | b"\"") {
            lead.extend(b"T* ");
            part.next_line(0.0, -part.state.line);
        }
        let single = std::slice::from_ref(words);
        let pieces = if let Item::List(pieces) = words {
            pieces
        } else {
            single
        };
        let font = part.state.font.clone().filter(|_| !part.is_lost);
        let Some(font) = font else {
            // Nobody knows where the letters are, nor those that follow them.
            part.is_lost = true;
            part.copy(step);
            return self.words.as_ref().map(|_| ()).ok_or(Trouble);
        };
        let State {
            size,
            letter_space,
            word_space,
            stretch,
            rise,
            matrix,
            ..
        } = part.state;
        let [bottom, top] = font.reach;
        let edge = (top - bottom) * EDGE;
        let mut out: Vec<Item> = Vec::new();
        let mut gone = 0.0;
        let mut count = 0;
        let mut is_seen = false;
        for piece in pieces {
            let text = match piece {
                Item::Number(number) => {
                    let way = -number / 1000.0 * size * stretch;
                    part.matrix = Matrix([1.0, 0.0, 0.0, 1.0, way, 0.0]).then(part.matrix);
                    out.push(Item::Number(*number));
                    continue;
                }
                Item::Text(text) => text,
                _ => return Err(Trouble),
            };
            for letter in font.split(text) {
                let width = letter.width;
                let to_page = Matrix([size * stretch, 0.0, 0.0, size, 0.0, rise])
                    .then(part.matrix)
                    .then(matrix);
                let is_narrow = width.abs() < NARROW;
                let sides = [
                    EDGE * width,
                    bottom + edge,
                    (1.0 - EDGE) * width,
                    top - edge,
                ];
                let shape = to_page.corners(sides);
                let is_out = hides
                    || match part.before {
                        Some((is_out, end)) if is_narrow && near(end, to_page.at([0.0, 0.0])) => {
                            is_out
                        }
                        _ => self.meets(&shape),
                    };
                if is_out && !letter.is_space {
                    self.note(&shape, &part.state);
                }
                part.before = Some((is_out, to_page.at([width, 0.0])));
                let space = if letter.is_space { word_space } else { 0.0 };
                let way = (width * size + letter_space + space) * stretch;
                part.matrix = Matrix([1.0, 0.0, 0.0, 1.0, way, 0.0]).then(part.matrix);
                if is_out {
                    gone += way;
                    count += 1;
                    is_seen |= !letter.is_space;
                    continue;
                }
                push_gap(&mut out, &mut gone, size * stretch);
                let bytes = &text[letter.place];
                if let Some(Item::Text(last)) = out.last_mut() {
                    last.extend(bytes);
                } else {
                    out.push(Item::Text(bytes.to_vec()));
                }
            }
            push_gap(&mut out, &mut gone, size * stretch);
        }
        if count == 0 {
            part.copy(step);
            return Ok(());
        }
        if is_seen || !self.is_check {
            self.removed.letters += count;
        }
        part.is_changed = true;
        part.out.push(b'\n');
        part.out.extend(lead);
        part.out.push(b'[');
        for item in out {
            match item {
                Item::Text(text) => write_text(&text, &mut part.out),
                other => other.write(&mut part.out),
            }
            part.out.push(b' ');
        }
        part.out.extend(b"] TJ");
        Ok(())
    }

    /// The parts of a line or shape, which wait until it is drawn.
    fn draw(&mut self, part: &mut Part, step: &Step) -> Result<(), Trouble> {
        part.waiting.push(b'\n');
        part.waiting.extend(&part.content[step.place.clone()]);
        if self.areas.is_empty() || self.words.is_some() {
            return Ok(());
        }
        let matrix = part.state.matrix;
        let point = |x: f64, y: f64| matrix.at([x, y]);
        let path = &mut part.path;
        let is_right = match step.operator {
            b"m" => step.numbers().map(|[x, y]| {
                path.begin(point(x, y));
                true
            }),
            b"l" => step.numbers().map(|[x, y]| path.line(point(x, y))),
            b"c" => step
                .numbers()
                .map(|[a, b, c, d, x, y]| path.curve(point(a, b), point(c, d), point(x, y))),
            b"v" => step.numbers().map(|[c, d, x, y]| {
                let from = path.last().unwrap_or_default();
                path.curve(from, point(c, d), point(x, y))
            }),
            b"y" => step
                .numbers()
                .map(|[a, b, x, y]| path.curve(point(a, b), point(x, y), point(x, y))),
            b"re" => step.numbers().map(|[x, y, width, height]| {
                let corners = [
                    (x, y),
                    (x + width, y),
                    (x + width, y + height),
                    (x, y + height),
                ];
                for (at, (x, y)) in corners.into_iter().enumerate() {
                    if at == 0 {
                        path.begin(point(x, y));
                    } else {
                        path.line(point(x, y));
                    }
                }
                path.close();
                true
            }),
            _ => {
                path.close();
                Some(true)
            }
        };
        is_right
            .filter(|is_right| *is_right)
            .map(|_| ())
            .ok_or(Trouble)
    }

    /// Draws the line or shape without the areas.
    fn paint(&mut self, part: &mut Part, step: &Step) -> Result<(), Trouble> {
        let mut path = std::mem::take(&mut part.path);
        let waiting = std::mem::take(&mut part.waiting);
        let clip = part.clip.take();
        let operator = step.operator;
        if part.is_hidden() && operator != b"n" {
            part.is_changed = true;
            part.out.extend(waiting);
            part.out.extend(b"\nn");
            return Ok(());
        }
        let is_even = operator.ends_with(b"*");
        let fills = matches!(operator[0], b'f' | b'F' | b'B' | b'b');
        let strokes = matches!(operator[0], b'S' | b's' | b'B' | b'b');
        if matches!(operator[0], b's' | b'b') {
            path.close();
        }
        let is_tiled = fills && part.state.is_tiled[0] || strokes && part.state.is_tiled[1];
        if is_tiled {
            let points = path.outlines.iter().flat_map(|line| &line.points);
            let place = around(&points.copied().collect::<Vec<_>>());
            if !path.is_empty() && self.meets(&Matrix::SAME.corners(place)) {
                // What each of the small pictures shows cannot be taken out of only one.
                return Err(Trouble);
            }
        }
        let hit: Vec<Area> = self
            .areas
            .iter()
            .copied()
            .filter(|area| path.touches(*area))
            .collect();
        if hit.is_empty() {
            part.out.extend(waiting);
            part.copy(step);
            return Ok(());
        }
        let back = part.state.matrix.back().ok_or(Trouble)?;
        part.is_changed = true;
        part.out.push(b'\n');
        let shape = hit
            .iter()
            .fold(path.clone(), |shape, area| shape.without(*area));
        if fills {
            self.removed.drawings += 1;
            if !shape.is_empty() {
                shape.write(back, &mut part.out);
                part.out.extend(if is_even { b"f*\n" } else { &b"f\n"[..] });
            }
        }
        if strokes {
            self.removed.drawings += u32::from(!fills);
            let lines = hit
                .iter()
                .fold(path, |lines, area| lines.lines_without(*area));
            if !lines.is_empty() {
                lines.write(back, &mut part.out);
                part.out.extend(b"S\n");
            }
        }
        if let Some(is_even) = clip {
            if shape.is_empty() {
                // Nothing can be drawn any more.
                part.out.extend(b"0 0 0 0 re\n");
            } else {
                shape.write(back, &mut part.out);
            }
            part.out.extend(if is_even { b"W* n" } else { &b"W n"[..] });
        }
        Ok(())
    }

    /// Changes how things are drawn. A mask can show the form of what it is made of.
    fn graphics(&mut self, part: &mut Part, step: &Step) -> Result<(), Trouble> {
        let name = step.items.first().and_then(Item::name).ok_or(Trouble)?;
        let found = part.used.find(2, name);
        let found = found.filter(|found| found.get_type() == QPdfObjectType::Dictionary);
        let Some(state) = found.map(QPdfDictionary::from) else {
            part.copy(step);
            return Ok(());
        };
        if let Some(font) = super::super::reading::array(&state, "/Font") {
            let about = font
                .get(0)
                .filter(|font| font.get_type() == QPdfObjectType::Dictionary);
            part.state.font = about.clone().and_then(|font| self.font(&font.into()));
            part.state.about = about;
            part.state.size = font
                .get(1)
                .map(qpdf::QPdfScalar::from)
                .map_or(0.0, |size| size.as_f64());
        }
        let mask = dictionary(&state, "/SMask").filter(|_| !self.areas.is_empty());
        let mask = mask.filter(|_| self.words.is_none());
        let group = mask.as_ref().and_then(|mask| mask.get("/G"));
        if let (Some(mask), Some(group)) = (mask, group) {
            if group.get_type() != QPdfObjectType::Stream {
                return Err(Trouble);
            }
            let start = State::new(part.state.matrix);
            if let Some(group) = self.form(&group.into(), part, start)? {
                let copy = self.copy(&state);
                let new_mask = self.copy(&mask);
                new_mask.set("/G", &group);
                copy.set("/SMask", &new_mask);
                self.insert(part, 2, copy.into(), b" gs");
                return Ok(());
            }
        }
        part.used.keep(2, name);
        part.copy(step);
        Ok(())
    }

    fn copy(&self, from: &QPdfDictionary) -> QPdfDictionary {
        let to = self.pdf.new_dictionary();
        for key in from.keys() {
            if let Some(value) = from.get(&key) {
                to.set(&key, value);
            }
        }
        to
    }

    /// Uses something new in place of what a step names.
    fn insert(&mut self, part: &mut Part, list: usize, object: QPdfObject, operator: &[u8]) {
        let name = loop {
            self.names += 1;
            let name = format!("/PhReaderNew{}", self.names);
            let old = dictionary(&part.used.old, LISTS[list]);
            if !old.is_some_and(|old| old.has(&name)) {
                break name;
            }
        };
        part.out.push(b'\n');
        part.out.extend(name.bytes());
        part.out.extend(operator);
        part.used.new.push((list, name, object));
        part.is_changed = true;
    }

    /// Draws a picture or a part of a page that has content of its own.
    fn place(&mut self, part: &mut Part, step: &Step) -> Result<(), Trouble> {
        let name = step.items.first().and_then(Item::name).ok_or(Trouble)?;
        let found = part.used.find(0, name);
        let found = found.filter(|found| found.get_type() == QPdfObjectType::Stream);
        let Some(object) = found.map(QPdfStream::from) else {
            part.copy(step);
            return Ok(());
        };
        let about = object.get_dictionary();
        if part.is_hidden() || self.is_hidden(about.get("/OC").as_ref()) {
            part.is_changed = true;
            return Ok(());
        }
        let kind = super::super::reading::name(&about, "/Subtype");
        if kind == "/Image" {
            let id = id_of(&object);
            if self.words.is_some() || !self.is_picture_in_areas(part) {
                self.kept.insert(id);
                part.used.keep(0, name);
                part.copy(step);
                return Ok(());
            }
            let colors = dictionary(&part.used.old, "/ColorSpace");
            if self.is_check {
                let shows =
                    images::shows(&object, colors.as_ref(), part.state.matrix, &self.areas)?;
                self.removed.pictures += u32::from(shows);
                return Ok(());
            }
            let clean = images::clean(
                self.pdf,
                &object,
                colors.as_ref(),
                part.state.matrix,
                &self.areas,
            )?;
            self.removed.pictures += 1;
            self.cleaned.insert(id);
            self.insert(part, 0, clean.into_indirect(), b" Do");
            return Ok(());
        }
        if kind != "/Form" {
            // Commands for printers, which nothing else draws.
            if self.areas.is_empty() || self.words.is_some() {
                part.used.keep(0, name);
                part.copy(step);
            } else {
                part.is_changed = true;
            }
            return Ok(());
        }
        let state = part.state.clone();
        let form = match self.form(&object, part, state) {
            // One that cannot be read holds nothing that can be replaced.
            Err(Trouble) if self.words.is_some() => None,
            form => form?,
        };
        if let Some(form) = form {
            self.insert(part, 0, form, b" Do");
        } else {
            part.used.keep(0, name);
            part.copy(step);
        }
        Ok(())
    }

    fn is_picture_in_areas(&self, part: &Part) -> bool {
        self.meets(&part.state.matrix.corners([0.0, 0.0, 1.0, 1.0]))
    }

    /// Goes through a part of a page. Gives a new one when something was taken out.
    fn form(
        &mut self,
        form: &QPdfStream,
        part: &mut Part,
        mut state: State,
    ) -> Result<Option<QPdfObject>, Trouble> {
        let about = form.get_dictionary();
        if let Ok(matrix) = numbers(&about, "/Matrix").try_into() {
            state.matrix = Matrix(matrix).then(state.matrix);
        }
        let own = dictionary(&about, "/Resources");
        let has_own = own.is_some();
        let resources = own.unwrap_or_else(|| self.copy(&part.used.old));
        let data = data_of(form)?;
        let new = self.content(&data, resources, state, part.depth + 1)?;
        if !new.is_changed {
            if self.words.is_some() {
                return Ok(None);
            }
            if has_own {
                // Without what it does not use.
                about.set("/Resources", &new.resources);
            } else {
                // It uses what the page has.
                for (at, key) in LISTS.iter().enumerate() {
                    for name in dictionary(&new.resources, key)
                        .iter()
                        .flat_map(|list| list.keys())
                    {
                        part.used.names.insert((at, name));
                    }
                }
            }
            return Ok(None);
        }
        let copy = self.pdf.new_stream(&new.content);
        let to = copy.get_dictionary();
        for key in [
            "/Type",
            "/Subtype",
            "/FormType",
            "/BBox",
            "/Matrix",
            "/Group",
            "/OC",
            "/StructParent",
            "/StructParents",
        ] {
            if let Some(value) = about.get(key) {
                to.set(key, value);
            }
        }
        to.set("/Resources", &new.resources);
        Ok(Some(copy.into_indirect()))
    }

    /// Draws a picture that is in the content itself.
    fn place_picture(&mut self, part: &mut Part, step: &Step) -> Result<(), Trouble> {
        if part.is_hidden() {
            part.is_changed = true;
            return Ok(());
        }
        if self.words.is_some() || !self.is_picture_in_areas(part) {
            part.copy(step);
            return Ok(());
        }
        let (Some(Item::Table(about)), Some(data)) = (step.items.first(), step.picture) else {
            return Err(Trouble);
        };
        let about: Option<Vec<_>> = about
            .iter()
            .map(|(key, value)| Some((key.clone(), self.object(value)?)))
            .collect();
        let picture = images::from_content(self.pdf, &about.ok_or(Trouble)?, data);
        let colors = dictionary(&part.used.old, "/ColorSpace");
        let matrix = part.state.matrix;
        self.removed.pictures += 1;
        let clean = images::clean(self.pdf, &picture, colors.as_ref(), matrix, &self.areas)?;
        self.insert(part, 0, clean.into_indirect(), b" Do");
        Ok(())
    }

    fn object(&self, item: &Item) -> Option<QPdfObject> {
        Some(match item {
            Item::Number(number) if number.fract() == 0.0 => {
                self.pdf.new_integer(*number as i64).into()
            }
            Item::Number(number) => self.pdf.new_real(*number, 6).into(),
            Item::Name(name) => self.pdf.new_name(name),
            Item::Text(text) => self.pdf.new_binary_string(text),
            Item::Word(word) => match word.as_str() {
                "true" => self.pdf.new_bool(true),
                "false" => self.pdf.new_bool(false),
                _ => self.pdf.new_null(),
            },
            Item::List(items) => {
                let list: QPdfArray = self.pdf.new_array();
                for item in items {
                    list.push(self.object(item)?);
                }
                list.into()
            }
            Item::Table(entries) => {
                let table = self.pdf.new_dictionary();
                for (key, item) in entries {
                    table.set(key, self.object(item)?);
                }
                table.into()
            }
        })
    }

    fn is_hidden(&self, layer: Option<&QPdfObject>) -> bool {
        match (self.hidden, layer) {
            (Some(layers), Some(layer)) => layers.is_hidden(layer),
            _ => false,
        }
    }

    /// The beginning of a part that has a meaning, such as a layer or words with another spelling.
    fn mark(&mut self, part: &mut Part, step: &Step) -> Result<(), Trouble> {
        let begins = step.operator == b"BDC";
        let [Item::Name(tag), about] = &step.items[..] else {
            return Err(Trouble);
        };
        let named = about.name().and_then(|name| part.used.find(3, name));
        let is_hidden = begins && tag == "/OC" && self.is_hidden(named.as_ref());
        if begins {
            part.marked.push(is_hidden);
        }
        if is_hidden {
            // Without the name of the layer.
            part.is_changed = true;
            part.out.extend(b"\n/Artifact BMC");
            return Ok(());
        }
        if self.areas.is_empty() {
            if let Some(name) = about.name() {
                part.used.keep(3, name);
            }
            part.copy(step);
            return Ok(());
        }
        let said = if self.words.is_some() {
            &SPELLED[..]
        } else {
            &SAID[..]
        };
        if let Item::Table(entries) = about {
            let kept: Vec<_> = entries
                .iter()
                .filter(|(key, _)| !said.contains(&key.as_str()))
                .cloned()
                .collect();
            if kept.len() < entries.len() {
                part.is_changed = true;
                part.out.push(b'\n');
                Item::Name(tag.clone()).write(&mut part.out);
                part.out.push(b' ');
                Item::Table(kept).write(&mut part.out);
                part.out.push(b' ');
                part.out.extend(step.operator);
                return Ok(());
            }
        } else if let Some(name) = about.name()
            && let Some(named) =
                named.filter(|named| named.get_type() == QPdfObjectType::Dictionary)
        {
            let named = QPdfDictionary::from(named);
            if tag != "/OC" && said.iter().any(|key| named.has(key)) {
                let copy = self.copy(&named);
                for key in said {
                    copy.remove(key);
                }
                part.out.push(b'\n');
                Item::Name(tag.clone()).write(&mut part.out);
                let operator = [&b" "[..], step.operator].concat();
                self.insert(part, 3, copy.into(), &operator);
                return Ok(());
            }
            part.used.keep(3, name);
        }
        part.copy(step);
        Ok(())
    }
}

/// Content that is gone through: that of the page, or of a part that it draws.
struct Part<'c> {
    content: &'c [u8],
    out: Vec<u8>,
    is_changed: bool,
    state: State,
    kept: Vec<State>,
    /// Where the next letter is.
    matrix: Matrix,
    /// Where the line of words began.
    line: Matrix,
    /// Whether it is not known where the next letter is.
    is_lost: bool,
    /// Whether the last letter was taken out, and where the next one would be.
    before: Option<(bool, Point)>,
    path: Path,
    /// The content of the path, until it is drawn.
    waiting: Vec<u8>,
    /// Whether what comes later is only drawn in the path, and by which rule.
    clip: Option<bool>,
    /// The parts with a meaning that are open, and whether each one is hidden.
    marked: Vec<bool>,
    used: Used,
    depth: usize,
}

impl Part<'_> {
    fn copy(&mut self, step: &Step) {
        self.out.push(b'\n');
        self.out.extend(&self.content[step.place.clone()]);
    }

    fn is_hidden(&self) -> bool {
        self.marked.contains(&true)
    }

    fn next_line(&mut self, x: f64, y: f64) {
        self.line = Matrix([1.0, 0.0, 0.0, 1.0, x, y]).then(self.line);
        self.matrix = self.line;
        self.is_lost = false;
    }
}

fn near(a: Point, b: Point) -> bool {
    (a[0] - b[0]).abs() + (a[1] - b[1]).abs() < 0.05
}

/// Leaves the space of letters that are gone.
fn push_gap(out: &mut Vec<Item>, gone: &mut f64, unit: f64) {
    if *gone != 0.0 && unit != 0.0 {
        out.push(Item::Number(-*gone / unit * 1000.0));
    }
    *gone = 0.0;
}
