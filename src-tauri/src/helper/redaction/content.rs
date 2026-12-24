//! Reads the content of pages step by step: the things that an operator needs, then the operator.
//! What is not changed is copied as it stands, so every step knows where it is in the content.

use std::ops::Range;

/// How deep lists can be inside each other.
const DEEPEST: usize = 32;

/// Something that an operator needs.
#[derive(Debug, Clone, PartialEq)]
pub(super) enum Item {
    Number(f64),
    /// With its slash.
    Name(String),
    Text(Vec<u8>),
    List(Vec<Item>),
    /// Names, with their slash, and what they stand for.
    Table(Vec<(String, Item)>),
    /// `true`, `false` and `null`.
    Word(String),
}

impl Item {
    pub fn number(&self) -> Option<f64> {
        match self {
            Self::Number(number) => Some(*number),
            _ => None,
        }
    }

    pub fn name(&self) -> Option<&str> {
        match self {
            Self::Name(name) => Some(name),
            _ => None,
        }
    }

    /// Writes it as a page has it.
    pub fn write(&self, to: &mut Vec<u8>) {
        match self {
            Self::Number(number) => to.extend(decimal(*number).bytes()),
            Self::Name(name) => write_name(name, to),
            Self::Text(text) => write_text(text, to),
            Self::List(items) => {
                to.push(b'[');
                for item in items {
                    item.write(to);
                    to.push(b' ');
                }
                to.push(b']');
            }
            Self::Table(entries) => {
                to.extend(b"<<");
                for (name, item) in entries {
                    write_name(name, to);
                    to.push(b' ');
                    item.write(to);
                    to.push(b' ');
                }
                to.extend(b">>");
            }
            Self::Word(word) => to.extend(word.bytes()),
        }
    }
}

/// Writes a number without an exponent, which a PDF cannot have.
pub(super) fn decimal(number: f64) -> String {
    let number = if number.is_finite() { number } else { 0.0 };
    let text = format!("{number:.6}");
    let text = text.trim_end_matches('0').trim_end_matches('.');
    if text == "-0" { "0" } else { text }.to_owned()
}

/// Writes text as hexadecimal digits, which need no other signs.
pub(super) fn write_text(text: &[u8], to: &mut Vec<u8>) {
    to.push(b'<');
    for byte in text {
        to.extend(format!("{byte:02X}").bytes());
    }
    to.push(b'>');
}

fn write_name(name: &str, to: &mut Vec<u8>) {
    to.push(b'/');
    for byte in name.bytes().skip(1) {
        if byte > b' ' && byte < 0x7f && byte != b'#' && !is_delimiter(byte) {
            to.push(byte);
        } else {
            to.extend(format!("#{byte:02X}").bytes());
        }
    }
}

/// An operator with what it needs.
#[derive(Debug)]
pub(super) struct Step<'a> {
    pub operator: &'a [u8],
    pub items: Vec<Item>,
    /// All of it in the content.
    pub place: Range<usize>,
    /// The data of a picture that is in the content itself. Its operator is `BI`.
    pub picture: Option<&'a [u8]>,
}

impl Step<'_> {
    /// Gives the numbers when there are exactly so many.
    pub fn numbers<const COUNT: usize>(&self) -> Option<[f64; COUNT]> {
        let numbers: Option<Vec<f64>> = self.items.iter().map(Item::number).collect();
        numbers?.try_into().ok()
    }
}

/// The content is not as it should be, so nobody can say what it shows.
#[derive(Debug)]
pub(super) struct Damaged;

/// Goes through the content.
pub(super) struct Reader<'a> {
    content: &'a [u8],
    at: usize,
}

enum Token<'a> {
    Item(Item),
    Operator(&'a [u8]),
    End,
}

fn is_space(byte: u8) -> bool {
    matches!(byte, 0 | 9 | 10 | 12 | 13 | 32)
}

fn is_delimiter(byte: u8) -> bool {
    matches!(
        byte,
        b'(' | b')' | b'<' | b'>' | b'[' | b']' | b'{' | b'}' | b'/' | b'%'
    )
}

impl<'a> Reader<'a> {
    pub fn new(content: &'a [u8]) -> Self {
        Self { content, at: 0 }
    }

    /// Gives the next step, or nothing at the end.
    pub fn next(&mut self) -> Result<Option<Step<'a>>, Damaged> {
        self.skip_space();
        let start = self.at;
        let mut items = Vec::new();
        loop {
            match self.token(0)? {
                Token::Item(item) => items.push(item),
                // Things without an operator at the end do nothing.
                Token::End => return Ok(None),
                Token::Operator(b"BI") => return self.picture(start).map(Some),
                Token::Operator(operator) => {
                    return Ok(Some(Step {
                        operator,
                        items,
                        place: start..self.at,
                        picture: None,
                    }));
                }
            }
        }
    }

    fn peek(&self) -> Option<u8> {
        self.content.get(self.at).copied()
    }

    fn skip_space(&mut self) {
        while let Some(byte) = self.peek() {
            if byte == b'%' {
                while !matches!(self.peek(), None | Some(b'\n' | b'\r')) {
                    self.at += 1;
                }
            } else if is_space(byte) {
                self.at += 1;
            } else {
                break;
            }
        }
    }

    fn word(&mut self) -> &'a [u8] {
        let start = self.at;
        while self
            .peek()
            .is_some_and(|byte| !is_space(byte) && !is_delimiter(byte))
        {
            self.at += 1;
        }
        &self.content[start..self.at]
    }

    fn token(&mut self, depth: usize) -> Result<Token<'a>, Damaged> {
        if depth > DEEPEST {
            return Err(Damaged);
        }
        self.skip_space();
        let Some(byte) = self.peek() else {
            return Ok(Token::End);
        };
        let next = self.content.get(self.at + 1).copied();
        let item = match byte {
            b'/' => Item::Name(self.name()),
            b'(' => Item::Text(self.text()?),
            b'<' if next == Some(b'<') => {
                self.at += 2;
                let mut entries = Vec::new();
                loop {
                    self.skip_space();
                    if self.content[self.at..].starts_with(b">>") {
                        self.at += 2;
                        break;
                    }
                    if self.peek() != Some(b'/') {
                        return Err(Damaged);
                    }
                    let name = self.name();
                    entries.push((name, self.item(depth + 1)?));
                }
                Item::Table(entries)
            }
            b'<' => Item::Text(self.digits()?),
            b'[' => {
                self.at += 1;
                let mut items = Vec::new();
                loop {
                    self.skip_space();
                    if self.peek() == Some(b']') {
                        self.at += 1;
                        break;
                    }
                    items.push(self.item(depth + 1)?);
                }
                Item::List(items)
            }
            _ if is_delimiter(byte) => return Err(Damaged),
            _ => {
                let word = self.word();
                if matches!(byte, b'0'..=b'9' | b'+' | b'-' | b'.') {
                    Item::Number(number(word).ok_or(Damaged)?)
                } else if matches!(word, b"true" | b"false" | b"null") {
                    Item::Word(String::from_utf8_lossy(word).into_owned())
                } else {
                    return Ok(Token::Operator(word));
                }
            }
        };
        Ok(Token::Item(item))
    }

    fn item(&mut self, depth: usize) -> Result<Item, Damaged> {
        match self.token(depth)? {
            Token::Item(item) => Ok(item),
            _ => Err(Damaged),
        }
    }

    fn name(&mut self) -> String {
        self.at += 1;
        let word = self.word();
        let mut name = vec![b'/'];
        let mut at = 0;
        while let Some(&byte) = word.get(at) {
            let code = word.get(at + 1..at + 3).filter(|_| byte == b'#');
            let code = code
                .and_then(|code| std::str::from_utf8(code).ok())
                .and_then(|code| u8::from_str_radix(code, 16).ok())
                .filter(|code| *code != 0);
            name.push(code.unwrap_or(byte));
            at += if code.is_some() { 3 } else { 1 };
        }
        String::from_utf8_lossy(&name).into_owned()
    }

    fn text(&mut self) -> Result<Vec<u8>, Damaged> {
        self.at += 1;
        let mut text = Vec::new();
        let mut open = 1;
        loop {
            let byte = self.peek().ok_or(Damaged)?;
            self.at += 1;
            match byte {
                b'(' => open += 1,
                b')' => {
                    open -= 1;
                    if open == 0 {
                        return Ok(text);
                    }
                }
                b'\\' => {
                    let sign = self.peek().ok_or(Damaged)?;
                    self.at += 1;
                    text.push(match sign {
                        b'n' => b'\n',
                        b'r' => b'\r',
                        b't' => b'\t',
                        b'b' => 8,
                        b'f' => 12,
                        b'\n' => continue,
                        b'\r' => {
                            if self.peek() == Some(b'\n') {
                                self.at += 1;
                            }
                            continue;
                        }
                        b'0'..=b'7' => {
                            let mut code = u32::from(sign - b'0');
                            for _ in 0..2 {
                                let Some(digit @ b'0'..=b'7') = self.peek() else {
                                    break;
                                };
                                code = code * 8 + u32::from(digit - b'0');
                                self.at += 1;
                            }
                            (code & 0xff) as u8
                        }
                        other => other,
                    });
                    continue;
                }
                b'\r' => {
                    // Every end of a line counts as one sign.
                    if self.peek() == Some(b'\n') {
                        self.at += 1;
                    }
                    text.push(b'\n');
                    continue;
                }
                _ => {}
            }
            text.push(byte);
        }
    }

    fn digits(&mut self) -> Result<Vec<u8>, Damaged> {
        self.at += 1;
        let mut digits = Vec::new();
        loop {
            let byte = self.peek().ok_or(Damaged)?;
            self.at += 1;
            if byte == b'>' {
                break;
            }
            if !is_space(byte) {
                let digit = char::from(byte).to_digit(16).ok_or(Damaged)?;
                digits.push(u8::try_from(digit).map_err(|_| Damaged)?);
            }
        }
        if digits.len() % 2 == 1 {
            digits.push(0);
        }
        Ok(digits
            .chunks_exact(2)
            .map(|pair| pair[0] * 16 + pair[1])
            .collect())
    }

    /// Reads a picture after its `BI`.
    fn picture(&mut self, start: usize) -> Result<Step<'a>, Damaged> {
        let mut entries = Vec::new();
        loop {
            match self.token(0)? {
                Token::Item(Item::Name(name)) => entries.push((name, self.item(1)?)),
                Token::Operator(b"ID") => break,
                _ => return Err(Damaged),
            }
        }
        // One space, or the end of a line, is before the data.
        self.at += if self.content[self.at..].starts_with(b"\r\n") {
            2
        } else {
            1
        };
        let data = self.at;
        // Its length is not said, and the data can hold the same letters by chance. What follows the
        // real end is content again.
        let end = (data..self.content.len().saturating_sub(1))
            .find(|&at| self.is_end_of_picture(data, at))
            .ok_or(Damaged)?;
        self.at = end + 2;
        let last = if end > data && is_space(self.content[end - 1]) {
            end - 1
        } else {
            end
        };
        Ok(Step {
            operator: b"BI",
            items: vec![Item::Table(entries)],
            place: start..self.at,
            picture: Some(&self.content[data..last]),
        })
    }

    fn is_end_of_picture(&self, data: usize, at: usize) -> bool {
        const LOOKED_AT: usize = 24;
        let rest = &self.content[at..];
        rest.starts_with(b"EI")
            && (at == data || is_space(self.content[at - 1]))
            && rest.get(2).is_none_or(|byte| is_space(*byte))
            && rest
                .iter()
                .skip(2)
                .take(LOOKED_AT)
                .all(|byte| matches!(byte, 9 | 10 | 12 | 13 | 32..=126))
    }
}

/// Reads a number, also in ways that are wrong but that other programs understand.
fn number(word: &[u8]) -> Option<f64> {
    let word = std::str::from_utf8(word).ok()?;
    if let Ok(number) = word.parse() {
        return Some(number);
    }
    let sign = if word.starts_with('-') { -1.0 } else { 1.0 };
    let digits = word.trim_start_matches(['-', '+']);
    // Something such as `12-34` is read up to the second sign.
    let digits = digits.split('-').next().unwrap_or_default();
    match digits {
        "" | "." => Some(0.0),
        _ => digits.parse::<f64>().ok().map(|number| sign * number),
    }
}

#[cfg(test)]
#[allow(clippy::unwrap_used)]
mod tests {
    use super::*;

    fn steps(content: &[u8]) -> Vec<(String, Vec<Item>)> {
        let mut reader = Reader::new(content);
        let mut steps = Vec::new();
        while let Some(step) = reader.next().unwrap() {
            let operator = String::from_utf8_lossy(step.operator).into_owned();
            steps.push((operator, step.items));
        }
        steps
    }

    #[test]
    fn it_reads_every_kind_of_item() {
        let found =
            steps(b"% a note\n[(a\\(\\051(b)\\n) -12.5<4 1 5>]TJ/F#311 --3 Tf\n/P<</A true>>BDC");
        assert_eq!(found.len(), 3);
        let words = Item::List(vec![
            Item::Text(b"a()(b)\n".to_vec()),
            Item::Number(-12.5),
            Item::Text(vec![0x41, 0x50]),
        ]);
        assert_eq!(found[0], ("TJ".into(), vec![words]));
        assert_eq!(found[1].1, [Item::Name("/F11".into()), Item::Number(-3.0)]);
        let table = Item::Table(vec![("/A".into(), Item::Word("true".into()))]);
        assert_eq!(found[2].1, [Item::Name("/P".into()), table]);
    }

    #[test]
    fn it_finds_the_end_of_a_picture_in_the_content() {
        let content = b"q BI /W 4 /H 1 /BPC 8 /CS /G ID \x01 EI \xff\x02 EI Q";
        let mut reader = Reader::new(content);
        reader.next().unwrap();
        let picture = reader.next().unwrap().unwrap();
        assert_eq!(picture.picture, Some(&b"\x01 EI \xff\x02"[..]));
        assert_eq!(reader.next().unwrap().unwrap().operator, b"Q");
    }

    #[test]
    fn it_does_not_guess_what_damaged_content_means() {
        for content in [
            &b"(never ends"[..],
            b"[1 2 Tj",
            b"<41 zz> Tj",
            b") Tj",
            b"BI /W 1 ID abc",
        ] {
            let mut reader = Reader::new(content);
            assert!(reader.next().is_err(), "{content:?}");
        }
    }

    #[test]
    fn numbers_are_written_without_an_exponent() {
        assert_eq!(decimal(0.000_000_1), "0");
        assert_eq!(decimal(-12.5), "-12.5");
        assert_eq!(decimal(1e7), "10000000");
    }
}
