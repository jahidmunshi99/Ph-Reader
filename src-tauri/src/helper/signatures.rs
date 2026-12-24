//! Checks the digital signatures of a file. Every signature gets five answers of its own: whether the
//! signed bytes are the same, who signed, whether the certificate was valid, whether a time service
//! has confirmed the moment, and what was changed afterwards. There is no single answer, because a
//! correct signature of an unknown person says little.
//!
//! Nothing is asked on the internet, so whether a certificate was taken back is not known.

mod ber;
mod certificates;
mod comparing;
mod messages;
#[cfg(test)]
mod tests;

use std::fs;

use qpdf::{QPdf, QPdfArray, QPdfDictionary, QPdfObjectLike, QPdfObjectType};
use ring::digest;
use rustls_pki_types::CertificateDer;
use serde::{Deserialize, Serialize};

pub use certificates::Details;
use certificates::{Certificate, Path, Purpose, follow, iso};
pub use comparing::{Changed, Changing};
use messages::{Message, Verdict, time_in};

use super::marks::Rect;
use super::reading::{DEEPEST, array, dictionary, id_of, iso_time, name, numbers, rect, text};
use super::{Failure, Input, Problem, describe, open};

/// The most signatures that are checked. Every one is compared with the whole document.
const MOST: usize = 100;
/// Bytes that can follow the end mark of a version.
const LINE_ENDS: &[u8] = b"\r\n \0";

/// The signatures of a file.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Signatures {
    /// Every signature, the oldest first.
    pub signatures: Vec<Signature>,
    /// The versions of the file that are known from the signatures, the oldest first.
    pub revisions: Vec<Revision>,
    /// Whether there are more signatures than were checked.
    pub has_more: bool,
}

/// A version of the file.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Revision {
    /// Its length: it is the start of the file up to here.
    pub end: u64,
    /// How many pages it has, when it can be read.
    pub pages: Option<u32>,
    /// What is different from the version before. Missing for the first one, and when they cannot be
    /// compared.
    pub changed: Option<Changed>,
    /// When the document says that it was changed.
    pub time: String,
}

/// Whether the signed bytes are the same.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Integrity {
    /// Nothing was changed in them.
    Intact,
    /// The same, but the signature was made in an old way that can be forged today.
    Weak,
    /// They were changed, or the signature belongs to something else.
    Broken,
    /// Parts of the version are not signed, so they can say anything.
    Partial,
    /// The signature is made in a way that is not known here.
    Unsupported,
}

/// Whether it is known who signed.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Identity {
    /// The certificate leads to one that this computer trusts.
    Trusted,
    /// The same, but it is over, and only the clock of the signer says that they signed before.
    TrustedBefore,
    /// It is made for something else than signing documents.
    OtherPurpose,
    /// It leads to none.
    Unknown,
}

/// Whether the certificate was valid.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Validity {
    /// When it was signed. Without a time service that moment is what the signer said.
    Valid,
    /// It is valid now, but no moment is known.
    ValidNow,
    /// Not when it was signed.
    NotValid,
    /// Nothing is known.
    Unknown,
}

/// Whether a time service has confirmed the moment.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Stamping {
    /// There is no such message.
    None,
    /// Yes, and this computer trusts the service.
    Trusted,
    /// The message is correct, but the service is not known here.
    Unknown,
    /// The message does not belong to the signature.
    Broken,
}

/// What kind of signature it is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Kind {
    /// A person signs.
    Approval,
    /// The author signs and says what may be changed.
    Certification,
    /// Only a time service confirms that the document existed.
    Time,
}

/// What an author allows after they have signed.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Allowed {
    /// Nothing.
    Nothing,
    /// Filling in forms and signing.
    Forms,
    /// These and comments.
    Comments,
}

/// A digital signature.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Signature {
    /// The full name of its field.
    pub field: String,
    /// The page that shows it, from 1.
    pub page: Option<u32>,
    /// Where it is on the page.
    pub rect: Rect,
    /// What kind it is.
    pub kind: Kind,
    /// Who the certificate says it is for.
    pub signer: String,
    /// What the signer wrote as the reason.
    pub reason: String,
    /// What the signer wrote as the place.
    pub location: String,
    /// The moment: from the time service, or from the clock of the signer.
    pub time: String,
    /// Which of the revisions it signs, from 0.
    pub revision: Option<usize>,
    /// Whether the signed bytes are the same.
    pub integrity: Integrity,
    /// Whether it is known who signed.
    pub identity: Identity,
    /// The trusted certificate that it leads to.
    pub root: String,
    /// Whether the certificate was valid.
    pub validity: Validity,
    /// Whether the certificate is not valid any more or not yet.
    pub is_over: bool,
    /// Whether a time service has confirmed the moment.
    pub stamping: Stamping,
    /// The name of the time service.
    pub time_service: String,
    /// The certificate.
    pub certificate: Option<Details>,
    /// What was changed after this version. Missing when that cannot be compared.
    pub changed: Option<Changed>,
    /// What the author allows, when they said so.
    pub allowed: Option<Allowed>,
    /// Whether something was changed that the author does not allow.
    pub is_against: bool,
}

/// A field with a signature.
struct Field {
    name: String,
    /// The field and what is above it.
    widget: QPdfDictionary,
    value: QPdfDictionary,
}

/// Reads and checks all signatures of a document with the certificates that this computer trusts.
pub(super) fn read(input: &Input) -> Result<Signatures, Failure> {
    let now = time::OffsetDateTime::now_utc().unix_timestamp();
    // Those that cannot be read are left out, so that fewer signers are trusted and not more.
    let roots = rustls_native_certs::load_native_certs().certs;
    check(input, &roots, now)
}

/// Reads and checks all signatures of a document. `now` is in seconds since 1970.
fn check(input: &Input, roots: &[CertificateDer<'_>], now: i64) -> Result<Signatures, Failure> {
    let pdf = open(input)?;
    let file = fs::read(&input.path)
        .map_err(|error| Failure::new(Problem::Unreadable, error.kind().to_string()))?;
    let mut fields = Vec::new();
    let form = pdf
        .get_root()
        .and_then(|root| dictionary(&root, "/AcroForm"));
    if let Some(list) = form.and_then(|form| array(&form, "/Fields")) {
        list_fields(&list, "", None, 0, &mut fields);
    }
    let pages = pdf
        .get_pages()
        .map_err(|error| Failure::new(Problem::Unreadable, describe(&error)))?;
    let page_of = |widget: &QPdfDictionary| {
        let id = id_of(widget);
        let mut pages = pages.iter().zip(1_u32..);
        pages.find_map(|(page, number)| {
            let items = array(page, "/Annots")?;
            let is_here = items.iter().any(|item| id.0 != 0 && id_of(&item) == id);
            is_here.then_some(number)
        })
    };
    let has_more = fields.len() > MOST;
    fields.truncate(MOST);

    let mut found: Vec<(Option<usize>, Signature)> = fields
        .iter()
        .map(|field| {
            let range = Range::of(&field.value, &file);
            let mut signature = check_one(field, range.as_ref(), &file, roots, now);
            signature.page = page_of(&field.widget);
            // The end of a version is only known when nothing of it is left out.
            let end = range.filter(|range| range.is_complete);
            (end.map(|range| range.end), signature)
        })
        .collect();
    found.sort_by_key(|(end, _)| end.unwrap_or(usize::MAX));

    let mut ends: Vec<usize> = found.iter().filter_map(|(end, _)| *end).collect();
    ends.dedup();
    if let Some(last) = ends.last_mut() {
        if file[*last..].iter().all(|byte| LINE_ENDS.contains(byte)) {
            *last = file.len();
            let end = ends.len() - 1;
            for (own, _) in &mut found {
                if own.is_some_and(|own| ends[..end].binary_search(&own).is_err()) {
                    *own = Some(file.len());
                }
            }
        } else {
            ends.push(file.len());
        }
    }
    let last = ends.len().saturating_sub(1);
    let version = |end: usize| {
        let start = &file[..end];
        match &input.password {
            Some(password) => QPdf::read_from_memory_encrypted(start, password),
            None => QPdf::read_from_memory(start),
        }
        .ok()
    };
    // A version is as large as the file, so no more than three are kept at the same time.
    let latest = ends.last().and_then(|end| version(*end));
    let mut before: Option<QPdf> = None;
    let mut revisions = Vec::new();
    let mut since = Vec::new();
    for (index, end) in ends.iter().enumerate() {
        let current = if index == last {
            latest.clone()
        } else {
            version(*end)
        };
        since.push(match index {
            _ if index == last => Some(Changed::default()),
            _ => compare(current.as_ref(), latest.as_ref()),
        });
        revisions.push(Revision {
            end: *end as u64,
            pages: current
                .as_ref()
                .and_then(|version| version.get_num_pages().ok()),
            changed: compare(before.as_ref(), current.as_ref()),
            time: current
                .as_ref()
                .and_then(QPdf::get_trailer)
                .and_then(|trailer| dictionary(&trailer, "/Info"))
                .and_then(|info| iso_time(&text(&info, "/ModDate")))
                .unwrap_or_default(),
        });
        before = current;
    }
    let signatures = found
        .into_iter()
        .map(|(end, mut signature)| {
            let revision = end.and_then(|end| ends.binary_search(&end).ok());
            signature.revision = revision;
            signature.changed = revision.and_then(|index| since[index].clone());
            signature.is_against = match (&signature.allowed, &signature.changed) {
                (Some(allowed), Some(changed)) => !allows(*allowed, changed),
                _ => false,
            };
            signature
        })
        .collect();
    Ok(Signatures {
        signatures,
        revisions,
        has_more,
    })
}

fn compare(old: Option<&QPdf>, new: Option<&QPdf>) -> Option<Changed> {
    comparing::compare(old?, new?).ok()
}

fn allows(allowed: Allowed, changed: &Changed) -> bool {
    let mut rest = changed.clone();
    rest.places.clear();
    rest.properties = false;
    if allowed != Allowed::Nothing {
        rest.fields = 0;
        rest.signatures = 0;
    }
    if allowed == Allowed::Comments {
        (rest.added, rest.edited, rest.removed) = (0, 0, 0);
    }
    rest.is_nothing()
}

/// Finds the fields that are signed.
fn list_fields(
    list: &QPdfArray,
    above: &str,
    signed: Option<&QPdfDictionary>,
    depth: usize,
    found: &mut Vec<Field>,
) {
    if depth > DEEPEST {
        return;
    }
    for item in list.iter() {
        if item.get_type() != QPdfObjectType::Dictionary {
            continue;
        }
        let field = QPdfDictionary::from(item);
        let own = text(&field, "/T");
        let full = match (above.is_empty(), own.is_empty()) {
            (_, true) => above.to_owned(),
            (true, false) => own,
            (false, false) => format!("{above}.{own}"),
        };
        let value = dictionary(&field, "/V").filter(|value| value.has("/ByteRange"));
        let value = value.or_else(|| signed.map(comparing::copy));
        let kids = array(&field, "/Kids").filter(|kids| !kids.is_empty());
        match (kids, value) {
            (Some(kids), value) => list_fields(&kids, &full, value.as_ref(), depth + 1, found),
            (None, Some(value)) => {
                // Several parts of one field show the same signature.
                if !found.iter().any(|other| other.name == full) {
                    found.push(Field {
                        name: full,
                        widget: field,
                        value,
                    });
                }
            }
            (None, None) => {}
        }
    }
}

/// Which bytes are signed: the start of the file without the signature itself.
struct Range {
    before: usize,
    after: usize,
    end: usize,
    /// The signature, as it is between them.
    message: Vec<u8>,
    /// Whether nothing else is left out, and the version ends there.
    is_complete: bool,
}

impl Range {
    fn of(value: &QPdfDictionary, file: &[u8]) -> Option<Self> {
        let [start, before, after, length] = numbers(value, "/ByteRange").try_into().ok()?;
        let place = |number: f64| {
            let is_whole = number.fract() == 0.0 && (0.0..=file.len() as f64).contains(&number);
            // It fits, because it is not larger than a length.
            #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
            is_whole.then_some(number as usize)
        };
        let (start, before) = (place(start)?, place(before)?);
        let (after, length) = (place(after)?, place(length)?);
        let end = after
            .checked_add(length)
            .filter(|end| *end <= file.len() && before <= after)?;
        let left_out = &file[before..after];
        let digits = left_out
            .strip_prefix(b"<")
            .and_then(|digits| digits.strip_suffix(b">"));
        let message = digits.and_then(from_hexadecimal);
        let marked = &file[..end];
        let trimmed = marked.trim_ascii_end();
        let trimmed = trimmed.strip_suffix(&[0]).unwrap_or(trimmed);
        Some(Self {
            before,
            after,
            end,
            is_complete: start == 0 && message.is_some() && trimmed.ends_with(b"%%EOF"),
            message: message.unwrap_or_default(),
        })
    }
}

fn from_hexadecimal(digits: &[u8]) -> Option<Vec<u8>> {
    let digits: Option<Vec<u8>> = digits
        .iter()
        .filter(|digit| !digit.is_ascii_whitespace())
        .map(|digit| char::from(*digit).to_digit(16)?.try_into().ok())
        .collect();
    let digits = digits?;
    let pairs = digits.chunks(2);
    Some(
        pairs
            .map(|pair| pair[0] << 4 | pair.get(1).copied().unwrap_or_default())
            .collect(),
    )
}

/// What the message of a time service says.
struct Stamped {
    state: Stamping,
    time: Option<i64>,
    service: String,
}

fn check_stamp(message: &[u8], bytes: &[&[u8]], roots: &[CertificateDer<'_>], now: i64) -> Stamped {
    let broken = Stamped {
        state: Stamping::Broken,
        time: None,
        service: String::new(),
    };
    let Some(message) = Message::read(message) else {
        return broken;
    };
    let is_intact = message
        .content
        .as_deref()
        .is_some_and(|content| message.check(&[content]) == Verdict::Intact);
    let (true, Some(time), Some(signer)) = (is_intact, time_in(&message, bytes), &message.signer)
    else {
        return broken;
    };
    // The certificate of a service can be over: what counts is that it was valid then.
    let is_trusted = time <= now
        && matches!(
            path_of(&message, signer, roots, Purpose::Times, time),
            Path::Trusted(_)
        );
    Stamped {
        state: if is_trusted {
            Stamping::Trusted
        } else {
            Stamping::Unknown
        },
        time: Some(time),
        service: signer.subject(),
    }
}

fn path_of(
    message: &Message,
    signer: &Certificate,
    roots: &[CertificateDer<'_>],
    purpose: Purpose,
    time: i64,
) -> Path {
    let others = message.certificates.iter();
    let others: Vec<_> = others.map(|other| other.raw).collect();
    follow(signer.raw, &others, roots, purpose, time)
}

fn check_one(
    field: &Field,
    range: Option<&Range>,
    file: &[u8],
    roots: &[CertificateDer<'_>],
    now: i64,
) -> Signature {
    let value = &field.value;
    let method = name(value, "/SubFilter");
    let allowed = allowed_by(value);
    let is_time = method == "/ETSI.RFC3161";
    let mut signature = Signature {
        field: field.name.clone(),
        page: None,
        rect: rect(&field.widget),
        kind: match allowed {
            _ if is_time => Kind::Time,
            Some(_) => Kind::Certification,
            None => Kind::Approval,
        },
        signer: text(value, "/Name"),
        reason: text(value, "/Reason"),
        location: text(value, "/Location"),
        time: iso_time(&text(value, "/M")).unwrap_or_default(),
        revision: None,
        integrity: Integrity::Unsupported,
        identity: Identity::Unknown,
        root: String::new(),
        validity: Validity::Unknown,
        is_over: false,
        stamping: Stamping::None,
        time_service: String::new(),
        certificate: None,
        changed: None,
        allowed,
        is_against: false,
    };
    let Some(range) = range else {
        signature.integrity = Integrity::Broken;
        return signature;
    };
    let bytes = [&file[..range.before], &file[range.after..range.end]];
    let Some(message) = Message::read(&range.message) else {
        // The oldest kind has no message.
        if method != "/adbe.x509.rsa_sha1" {
            signature.integrity = Integrity::Broken;
        }
        return signature;
    };
    let verdict = match (method.as_str(), message.content.as_deref()) {
        ("/ETSI.RFC3161", Some(content)) => {
            let stamp = check_stamp(&range.message, &bytes, roots, now);
            let is_about_this = stamp.state != Stamping::Broken;
            (signature.stamping, signature.time_service) = (stamp.state, stamp.service);
            match message.check(&[content]) {
                Verdict::Intact if !is_about_this => Verdict::Broken,
                verdict => verdict,
            }
        }
        ("/adbe.pkcs7.sha1", Some(content)) => {
            let mut context = digest::Context::new(&digest::SHA1_FOR_LEGACY_USE_ONLY);
            bytes.iter().for_each(|piece| context.update(piece));
            match message.check(&[content]) {
                _ if context.finish().as_ref() != content => Verdict::Broken,
                Verdict::Intact => Verdict::Weak,
                verdict => verdict,
            }
        }
        ("/adbe.pkcs7.detached" | "/ETSI.CAdES.detached", None) => message.check(&bytes),
        _ => Verdict::Unsupported,
    };
    signature.integrity = match verdict {
        Verdict::Broken => Integrity::Broken,
        Verdict::Unsupported => Integrity::Unsupported,
        _ if !range.is_complete => Integrity::Partial,
        Verdict::Weak => Integrity::Weak,
        Verdict::Intact => Integrity::Intact,
    };

    let mut confirmed = None;
    if is_time {
        confirmed = time_in(&message, &bytes);
    } else if let Some(stamp) = message.time_stamp() {
        let stamp = check_stamp(stamp, &[&message.signature], roots, now);
        (signature.stamping, signature.time_service) = (stamp.state, stamp.service);
        confirmed = stamp.time;
    }
    let trusted = confirmed.filter(|_| signature.stamping == Stamping::Trusted);
    // A service that is not known could say any time, just like the signer.
    let said = confirmed
        .or_else(|| message.claimed_time())
        .or_else(|| unix_time(&signature.time));
    if let Some(time) = said {
        signature.time = iso(time);
    }
    if let Some(signer) = &message.signer {
        describe_signer(&mut signature, &message, signer, roots, now, trusted, said);
    }
    signature
}

/// Fills in who signed and whether their certificate was valid.
fn describe_signer(
    signature: &mut Signature,
    message: &Message,
    signer: &Certificate,
    roots: &[CertificateDer<'_>],
    now: i64,
    trusted: Option<i64>,
    said: Option<i64>,
) {
    let is_time = signature.kind == Kind::Time;
    let purpose = if is_time {
        Purpose::Times
    } else {
        Purpose::Documents
    };
    let subject = signer.subject();
    if !subject.is_empty() {
        signature.signer = subject;
    }
    signature.certificate = Some(signer.details());
    signature.is_over = !signer.is_valid_at(now);
    signature.validity = match said {
        Some(time) if signer.is_valid_at(time) => Validity::Valid,
        Some(_) => Validity::NotValid,
        None if signer.is_valid_at(now) => Validity::ValidNow,
        None => Validity::Unknown,
    };
    // A signature that does not fit says nothing about who made it.
    if matches!(
        signature.integrity,
        Integrity::Broken | Integrity::Unsupported
    ) {
        return;
    }
    let path = path_of(message, signer, roots, purpose, trusted.unwrap_or(now));
    signature.identity = match path {
        Path::Trusted(_) | Path::OtherPurpose if !is_time && !signer.may_sign() => {
            Identity::OtherPurpose
        }
        Path::Trusted(root) => {
            signature.root = root;
            Identity::Trusted
        }
        Path::OtherPurpose => Identity::OtherPurpose,
        Path::Unknown => Identity::Unknown,
        Path::Expired => {
            let before = said.map(|time| path_of(message, signer, roots, purpose, time));
            match before {
                Some(Path::Trusted(root)) if is_time || signer.may_sign() => {
                    signature.root = root;
                    Identity::TrustedBefore
                }
                _ => Identity::Unknown,
            }
        }
    };
}

fn unix_time(time: &str) -> Option<i64> {
    use time::format_description::well_known::Rfc3339;
    let time = time::OffsetDateTime::parse(time, &Rfc3339).ok()?;
    Some(time.unix_timestamp())
}

/// Finds what an author allows after their signature (`DocMDP`).
fn allowed_by(value: &QPdfDictionary) -> Option<Allowed> {
    let references = array(value, "/Reference")?;
    let mut references = references
        .iter()
        .filter(|item| item.get_type() == QPdfObjectType::Dictionary)
        .map(QPdfDictionary::from);
    let reference =
        references.find(|reference| name(reference, "/TransformMethod") == "/DocMDP")?;
    let level = dictionary(&reference, "/TransformParams").and_then(|about| about.get("/P"));
    let level = level.map_or(2, |level| qpdf::QPdfScalar::from(level).as_i64());
    Some(match level {
        1 => Allowed::Nothing,
        3 => Allowed::Comments,
        _ => Allowed::Forms,
    })
}
