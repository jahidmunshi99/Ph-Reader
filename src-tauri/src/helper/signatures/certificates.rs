//! Certificates: who they are for, and whether they lead to one that this computer trusts.

use ring::digest;
use rustls_pki_types::{CertificateDer, SignatureVerificationAlgorithm, TrustAnchor, UnixTime};
use serde::{Deserialize, Serialize};
use webpki::ring as algorithms;
use webpki::{EndEntityCert, KeyUsage, anchor_from_trusted_cert};

use super::ber::{self, BIT_STRING, INTEGER, OBJECT_ID, OCTET_STRING, Part, SEQUENCE};

const COMMON_NAME: &[u8] = &[0x55, 0x04, 0x03];
const ORGANIZATION: &[u8] = &[0x55, 0x04, 0x0a];
const UNIT: &[u8] = &[0x55, 0x04, 0x0b];
const KEY_IDENTIFIER: &[u8] = &[0x55, 0x1d, 0x0e];
const KEY_USAGE: &[u8] = &[0x55, 0x1d, 0x0f];

/// What a certificate for signing documents can be made for: signing documents (RFC 9336), documents of
/// Adobe and Microsoft programs, and mail, which is what most personal certificates say.
const FOR_DOCUMENTS: [&[u8]; 4] = [
    &[0x2b, 0x06, 0x01, 0x05, 0x05, 0x07, 0x03, 0x24],
    &[0x2a, 0x86, 0x48, 0x86, 0xf7, 0x2f, 0x01, 0x01, 0x05],
    &[0x2b, 0x06, 0x01, 0x04, 0x01, 0x82, 0x37, 0x0a, 0x03, 0x0c],
    &[0x2b, 0x06, 0x01, 0x05, 0x05, 0x07, 0x03, 0x04],
];
const FOR_TIMES: [&[u8]; 1] = [&[0x2b, 0x06, 0x01, 0x05, 0x05, 0x07, 0x03, 0x08]];

/// How certificates can be signed. SHA-1 is missing because such ones can be forged.
const ALGORITHMS: &[&dyn SignatureVerificationAlgorithm] = &[
    algorithms::ECDSA_P256_SHA256,
    algorithms::ECDSA_P256_SHA384,
    algorithms::ECDSA_P384_SHA256,
    algorithms::ECDSA_P384_SHA384,
    algorithms::ED25519,
    algorithms::RSA_PKCS1_2048_8192_SHA256,
    algorithms::RSA_PKCS1_2048_8192_SHA384,
    algorithms::RSA_PKCS1_2048_8192_SHA512,
    algorithms::RSA_PSS_2048_8192_SHA256_LEGACY_KEY,
    algorithms::RSA_PSS_2048_8192_SHA384_LEGACY_KEY,
    algorithms::RSA_PSS_2048_8192_SHA512_LEGACY_KEY,
];

/// What a certificate is needed for.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Purpose {
    Documents,
    Times,
}

/// A certificate, as far as it is needed here.
#[derive(Debug, Clone, Copy)]
pub struct Certificate<'a> {
    pub raw: &'a [u8],
    pub serial: &'a [u8],
    issuer: Part<'a>,
    subject: Part<'a>,
    /// First and last moment, in seconds since 1970.
    pub valid: (i64, i64),
    /// The kind of its key.
    pub key_kind: &'a [u8],
    /// Its public key.
    pub key: &'a [u8],
    key_identifier: Option<&'a [u8]>,
    /// The first bits of what the key may do, when it says that.
    usage: Option<u8>,
}

/// What a person can compare with what the signer tells them.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Details {
    /// Who it is for.
    pub subject: String,
    /// Organisation of who it is for, when it says one.
    pub organization: String,
    /// Who gave it.
    pub issuer: String,
    /// Its number, as hexadecimal digits.
    pub serial: String,
    /// When it starts to be valid.
    pub from: String,
    /// When it ends.
    pub until: String,
    /// SHA-256 of the whole certificate, as hexadecimal digits.
    pub fingerprint: String,
}

impl<'a> Certificate<'a> {
    pub fn read(part: Part<'a>) -> Option<Self> {
        let parts = part.of(SEQUENCE)?.parts()?;
        let mut fields = parts.first()?.of(SEQUENCE)?.parts()?.into_iter().peekable();
        // The version, which the first kind of certificates does not have.
        fields.next_if(|field| field.tag == 0xa0);
        let serial = fields.next()?.of(INTEGER)?.body;
        fields.next()?.of(SEQUENCE)?;
        let issuer = fields.next()?.of(SEQUENCE)?;
        let [from, until] = fields.next()?.of(SEQUENCE)?.parts()?.try_into().ok()?;
        let subject = fields.next()?.of(SEQUENCE)?;
        let [kind, key] = fields.next()?.of(SEQUENCE)?.parts()?.try_into().ok()?;
        let key_kind = kind.parts()?.first()?.of(OBJECT_ID)?.body;
        let mut certificate = Self {
            raw: part.raw,
            serial,
            issuer,
            subject,
            valid: (from.time()?, until.time()?),
            key_kind,
            // No bits are left over in a key.
            key: key.of(BIT_STRING)?.body.strip_prefix(&[0])?,
            key_identifier: None,
            usage: None,
        };
        if let Some(extensions) = fields.find(|field| field.tag == 0xa3) {
            for extension in ber::only(extensions.body)?.of(SEQUENCE)?.parts()? {
                let parts = extension.of(SEQUENCE)?.parts()?;
                let value = parts.last()?.of(OCTET_STRING)?.body;
                match parts.first()?.of(OBJECT_ID)?.body {
                    KEY_IDENTIFIER => {
                        certificate.key_identifier = Some(ber::only(value)?.of(OCTET_STRING)?.body);
                    }
                    KEY_USAGE => {
                        let bits = ber::only(value)?.of(BIT_STRING)?.body;
                        certificate.usage = Some(bits.get(1).copied().unwrap_or_default());
                    }
                    _ => {}
                }
            }
        }
        Some(certificate)
    }

    /// Tells if this is the one that a signature names.
    pub fn is_named_by(&self, name: &Part) -> bool {
        match name.tag {
            SEQUENCE => name.parts().is_some_and(|parts| {
                matches!(&parts[..], [issuer, serial]
                    if issuer.raw == self.issuer.raw && serial.body == self.serial)
            }),
            0x80 => self.key_identifier == Some(name.body),
            _ => false,
        }
    }

    /// Whether the key may sign documents. Bits 0 and 1 are for signatures.
    pub fn may_sign(&self) -> bool {
        self.usage.is_none_or(|usage| usage & 0b1100_0000 != 0)
    }

    pub fn is_valid_at(&self, time: i64) -> bool {
        (self.valid.0..=self.valid.1).contains(&time)
    }

    pub fn subject(&self) -> String {
        name_in(&self.subject)
    }

    pub fn issuer(&self) -> String {
        name_in(&self.issuer)
    }

    pub fn details(&self) -> Details {
        let serial = self.serial.strip_prefix(&[0]).unwrap_or(self.serial);
        Details {
            subject: self.subject(),
            organization: entry_in(&self.subject, ORGANIZATION).unwrap_or_default(),
            issuer: self.issuer(),
            serial: hexadecimal(serial),
            from: iso(self.valid.0),
            until: iso(self.valid.1),
            fingerprint: hexadecimal(digest::digest(&digest::SHA256, self.raw).as_ref()),
        }
    }
}

fn hexadecimal(bytes: &[u8]) -> String {
    let pairs: Vec<_> = bytes.iter().map(|byte| format!("{byte:02X}")).collect();
    pairs.join(" ")
}

/// Writes a moment as text, or nothing when it is too far away.
pub fn iso(time: i64) -> String {
    use time::format_description::well_known::Rfc3339;
    time::OffsetDateTime::from_unix_timestamp(time)
        .ok()
        .and_then(|time| time.format(&Rfc3339).ok())
        .unwrap_or_default()
}

/// Finds an entry such as the organisation in a name. The last one is the most exact.
fn entry_in(name: &Part, wanted: &[u8]) -> Option<String> {
    name.parts()?.iter().rev().find_map(|set| {
        set.parts()?.iter().find_map(|entry| {
            let [kind, value] = entry.parts()?.try_into().ok()?;
            (kind.body == wanted).then(|| value.words().trim().to_owned())
        })
    })
}

fn name_in(name: &Part) -> String {
    [COMMON_NAME, ORGANIZATION, UNIT]
        .iter()
        .find_map(|kind| entry_in(name, kind).filter(|name| !name.is_empty()))
        .unwrap_or_default()
}

/// Where the certificates of a signature lead.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Path {
    /// To a root with this name that is trusted.
    Trusted(String),
    /// To one, but a certificate on the way was not valid at that time.
    Expired,
    /// The certificate is made for something else, such as websites. Where it leads does not matter then.
    OtherPurpose,
    /// To none.
    Unknown,
}

/// Follows a certificate to one of the roots. Checks every signature, period, limit and purpose on the
/// way. Whether a certificate was taken back is not known here: that needs the internet.
pub fn follow(
    raw: &[u8],
    others: &[&[u8]],
    roots: &[CertificateDer<'_>],
    purpose: Purpose,
    time: i64,
) -> Path {
    let Ok(time) = u64::try_from(time) else {
        return Path::Unknown;
    };
    let time = UnixTime::since_unix_epoch(std::time::Duration::from_secs(time));
    let certificate = CertificateDer::from(raw);
    let Ok(end) = EndEntityCert::try_from(&certificate) else {
        return Path::Unknown;
    };
    let anchors: Vec<TrustAnchor> = roots
        .iter()
        .filter_map(|root| anchor_from_trusted_cert(root).ok())
        .collect();
    let others: Vec<_> = others
        .iter()
        .map(|raw| CertificateDer::from(*raw))
        .collect();
    let purposes = match purpose {
        Purpose::Documents => &FOR_DOCUMENTS[..],
        Purpose::Times => &FOR_TIMES[..],
    };
    let mut result = Path::OtherPurpose;
    for oid in purposes {
        // A certificate that names no purpose can be used for all, except for times.
        let usage = match purpose {
            Purpose::Documents => KeyUsage::required_if_present(oid),
            Purpose::Times => KeyUsage::required(oid),
        };
        let path = end.verify_for_usage(ALGORITHMS, &anchors, &others, time, usage, None, None);
        match path {
            Ok(path) => {
                // The anchor has only what is in the name.
                let name = path.anchor().subject.as_ref();
                let name = Part {
                    tag: SEQUENCE,
                    raw: name,
                    body: name,
                };
                return Path::Trusted(name_in(&name));
            }
            Err(webpki::Error::CertExpired { .. } | webpki::Error::CertNotValidYet { .. }) => {
                result = Path::Expired;
            }
            Err(webpki::Error::RequiredEkuNotFoundContext(_)) => {}
            Err(_) if result == Path::OtherPurpose => result = Path::Unknown,
            Err(_) => {}
        }
    }
    result
}
