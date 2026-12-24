//! Reads the way certificates and signatures are written (ASN.1 with BER). Every length is checked, so
//! that a damaged or hostile file only gives an error.

/// How deep parts can be in each other.
const DEEPEST: usize = 24;

pub const INTEGER: u8 = 0x02;
pub const BIT_STRING: u8 = 0x03;
pub const OCTET_STRING: u8 = 0x04;
pub const OBJECT_ID: u8 = 0x06;
pub const UTC_TIME: u8 = 0x17;
pub const GENERALIZED_TIME: u8 = 0x18;
pub const SEQUENCE: u8 = 0x30;
pub const SET: u8 = 0x31;

/// One part with its kind.
#[derive(Debug, Clone, Copy)]
pub struct Part<'a> {
    pub tag: u8,
    /// All of it, with its kind and length.
    pub raw: &'a [u8],
    /// What is in it.
    pub body: &'a [u8],
}

/// Reads the part at the start and gives what comes after it.
pub fn split(data: &[u8]) -> Option<(Part<'_>, &[u8])> {
    split_at_depth(data, 0)
}

/// Reads a part that is all there is.
pub fn only(data: &[u8]) -> Option<Part<'_>> {
    split(data)
        .filter(|(_, rest)| rest.is_empty())
        .map(|(part, _)| part)
}

fn split_at_depth(data: &[u8], depth: usize) -> Option<(Part<'_>, &[u8])> {
    let (&tag, rest) = data.split_first()?;
    // Kinds with a number of several bytes are not used in signatures.
    if tag & 0x1f == 0x1f || depth > DEEPEST {
        return None;
    }
    let (&first, rest) = rest.split_first()?;
    let (body, after) = match first {
        // The end is marked instead of the length being given.
        0x80 if tag & 0x20 != 0 => {
            let mut at = rest;
            while !at.starts_with(&[0, 0]) {
                at = split_at_depth(at, depth + 1)?.1;
            }
            (&rest[..rest.len() - at.len()], &at[2..])
        }
        0..=0x7f => rest.split_at_checked(first.into())?,
        0x81..=0x84 => {
            let (length, rest) = rest.split_at_checked(usize::from(first & 0x7f))?;
            let length = length
                .iter()
                .fold(0, |length, byte| length << 8 | usize::from(*byte));
            rest.split_at_checked(length)?
        }
        _ => return None,
    };
    let raw = &data[..data.len() - after.len()];
    Some((Part { tag, raw, body }, after))
}

impl<'a> Part<'a> {
    /// The parts in it, or nothing when one of them cannot be read.
    pub fn parts(&self) -> Option<Vec<Part<'a>>> {
        let mut parts = Vec::new();
        let mut rest = self.body;
        while !rest.is_empty() {
            let (part, after) = split(rest)?;
            parts.push(part);
            rest = after;
        }
        Some(parts)
    }

    /// Gives it only when it is of this kind.
    pub fn of(self, tag: u8) -> Option<Self> {
        (self.tag == tag).then_some(self)
    }

    /// The bytes of an octet string, which can be written in pieces.
    pub fn octets(&self) -> Option<Vec<u8>> {
        if self.tag & 0x20 == 0 {
            return Some(self.body.to_vec());
        }
        let pieces = self.parts()?;
        let pieces: Option<Vec<_>> = pieces
            .iter()
            .map(|piece| piece.of(OCTET_STRING).map(|piece| piece.body))
            .collect();
        Some(pieces?.concat())
    }

    /// The words of a name or a text.
    pub fn words(&self) -> String {
        match self.tag {
            // BMPString
            0x1e => {
                let units = self.body.chunks_exact(2);
                let units = units.map(|pair| u16::from_be_bytes([pair[0], pair[1]]));
                char::decode_utf16(units)
                    .map(|letter| letter.unwrap_or(char::REPLACEMENT_CHARACTER))
                    .collect()
            }
            // TeletexString, which is used like Latin-1.
            0x14 => self.body.iter().map(|byte| char::from(*byte)).collect(),
            _ => String::from_utf8_lossy(self.body).into_owned(),
        }
    }

    /// A moment in seconds since 1970.
    pub fn time(&self) -> Option<i64> {
        let text = std::str::from_utf8(self.body).ok()?;
        let text = text.strip_suffix('Z')?;
        let text = match self.tag {
            UTC_TIME => {
                let is_old = text.get(..2)?.parse::<u8>().ok()? >= 50;
                format!("{}{text}", if is_old { "19" } else { "20" })
            }
            GENERALIZED_TIME => text.to_owned(),
            _ => return None,
        };
        let digits = text.split(['.', ',']).next()?;
        if !digits.bytes().all(|byte| byte.is_ascii_digit()) {
            return None;
        }
        let part = |from: usize, to: usize| digits.get(from..to)?.parse::<u8>().ok();
        let month = time::Month::try_from(part(4, 6)?).ok()?;
        let year = digits.get(..4)?.parse().ok()?;
        let date = time::Date::from_calendar_date(year, month, part(6, 8)?).ok()?;
        // Seconds can be left out in old certificates.
        let seconds = if digits.len() > 12 { part(12, 14)? } else { 0 };
        let time = time::Time::from_hms(part(8, 10)?, part(10, 12)?, seconds).ok()?;
        Some(date.with_time(time).assume_utc().unix_timestamp())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_lengths_of_all_kinds() {
        let (part, rest) = split(&[0x04, 0x02, 1, 2, 9]).unwrap();
        assert_eq!((part.body, rest), (&[1, 2][..], &[9][..]));
        let (part, _) = split(&[0x04, 0x81, 0x01, 7]).unwrap();
        assert_eq!(part.body, [7]);
        // Without a length, with one part inside that has none either.
        let open = [
            0x30, 0x80, 0x24, 0x80, 0x04, 0x01, 5, 0x04, 0x01, 6, 0, 0, 0, 0, 8,
        ];
        let (part, rest) = split(&open).unwrap();
        assert_eq!(rest, [8]);
        assert_eq!(part.parts().unwrap()[0].octets().unwrap(), [5, 6]);
    }

    #[test]
    fn refuses_what_is_damaged() {
        for data in [
            &[][..],
            &[0x30],
            &[0x30, 0x05, 1],
            &[0x30, 0x84, 0xff, 0xff, 0xff, 0xff, 1],
            &[0x30, 0x85, 0, 0, 0, 0, 1],
            &[0x30, 0x80, 0x04, 0x01, 1],
            &[0x04, 0x80, 0, 0],
            &[0x1f, 0x01, 0],
        ] {
            assert!(split(data).is_none(), "{data:?}");
        }
        assert!(split(&[[0x30, 0x80].repeat(5000), vec![0; 10_000]].concat()).is_none());
    }

    #[test]
    fn reads_times() {
        let time = |tag, body: &str| {
            Part {
                tag,
                raw: &[],
                body: body.as_bytes(),
            }
            .time()
        };
        assert_eq!(time(UTC_TIME, "700101000001Z"), Some(1));
        assert_eq!(
            time(GENERALIZED_TIME, "20000101000000.5Z"),
            Some(946_684_800)
        );
        assert_eq!(time(UTC_TIME, "261332000000Z"), None);
        assert_eq!(time(GENERALIZED_TIME, "x"), None);
    }
}
