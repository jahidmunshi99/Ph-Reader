//! Signed messages (CMS, RFC 5652): finds out whether one belongs to some bytes and to a certificate.

use ring::digest::{self, Algorithm, Context};
use ring::signature::{self, UnparsedPublicKey, VerificationAlgorithm};

use super::ber::{INTEGER, OBJECT_ID, OCTET_STRING, Part, SEQUENCE, SET, only, split};
use super::certificates::Certificate;

// Object identifiers, without their kind and length.
const SIGNED_DATA: &[u8] = &[0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x07, 0x02];
const TIME_INFO: &[u8] = &[
    0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x09, 0x10, 0x01, 0x04,
];
const CONTENT_TYPE: &[u8] = &[0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x09, 0x03];
const MESSAGE_DIGEST: &[u8] = &[0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x09, 0x04];
const SIGNING_TIME: &[u8] = &[0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x09, 0x05];
const SIGNING_CERTIFICATE: &[u8] = &[
    0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x09, 0x10, 0x02, 0x0c,
];
const SIGNING_CERTIFICATE_2: &[u8] = &[
    0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x09, 0x10, 0x02, 0x2f,
];
const TIME_STAMP: &[u8] = &[
    0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x09, 0x10, 0x02, 0x0e,
];
const RSA: &[u8] = &[0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01];
const ELLIPTIC: &[u8] = &[0x2a, 0x86, 0x48, 0xce, 0x3d];
const EDWARDS: &[u8] = &[0x2b, 0x65, 0x70];
/// The curves P-256 and P-384 give keys of these lengths.
const P256_KEY: usize = 65;
const P384_KEY: usize = 97;
/// RSA keys that are shorter than this can be broken.
const SHORTEST_RSA_KEY: usize = 256;

/// What the check of a message says.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Verdict {
    /// It belongs to the bytes and the certificate.
    Intact,
    /// The same, but made in an old way that can be forged today.
    Weak,
    /// It belongs to other bytes or another key.
    Broken,
    /// It is made in a way that is not known here.
    Unsupported,
}

/// A signed message with one signer.
#[derive(Debug)]
pub struct Message<'a> {
    pub certificates: Vec<Certificate<'a>>,
    /// The certificate of the signer.
    pub signer: Option<Certificate<'a>>,
    /// The kind of what is signed.
    content_kind: &'a [u8],
    /// What is signed, when it is inside.
    pub content: Option<Vec<u8>>,
    hash: &'a [u8],
    /// The signed facts, if there are some.
    facts: Option<Part<'a>>,
    algorithm: Part<'a>,
    pub signature: Vec<u8>,
    other_facts: Option<Part<'a>>,
}

/// Finds a hash by its identifier.
fn hash_of(id: &[u8]) -> Option<&'static Algorithm> {
    match id {
        [0x2b, 0x0e, 0x03, 0x02, 0x1a] => Some(&digest::SHA1_FOR_LEGACY_USE_ONLY),
        [0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, last] => match last {
            1 => Some(&digest::SHA256),
            2 => Some(&digest::SHA384),
            3 => Some(&digest::SHA512),
            _ => None,
        },
        _ => None,
    }
}

/// Reads an algorithm: its identifier and what else is said about it.
fn algorithm_in<'a>(part: &Part<'a>) -> Option<(&'a [u8], Option<Part<'a>>)> {
    let parts = part.of(SEQUENCE)?.parts()?;
    Some((parts.first()?.of(OBJECT_ID)?.body, parts.get(1).copied()))
}

/// Finds the only value of a fact.
fn fact<'a>(facts: &Part<'a>, wanted: &[u8]) -> Option<Part<'a>> {
    let mut found = facts.parts()?.into_iter().filter_map(|fact| {
        let [kind, values] = fact.parts()?.try_into().ok()?;
        (kind.body == wanted).then(|| only(values.body)).flatten()
    });
    let first = found.next()?;
    // Two of them could say different things.
    found.next().is_none().then_some(first)
}

impl<'a> Message<'a> {
    /// Reads a message. What comes after it is ignored, because PDF files fill the place with zeros.
    pub fn read(data: &'a [u8]) -> Option<Self> {
        let [kind, outer] = split(data)?.0.of(SEQUENCE)?.parts()?.try_into().ok()?;
        if kind.body != SIGNED_DATA {
            return None;
        }
        let parts = only(outer.of(0xa0)?.body)?.of(SEQUENCE)?.parts()?;
        let [_, _, inner, optional @ .., signers] = &parts[..] else {
            return None;
        };
        let inner = inner.of(SEQUENCE)?.parts()?;
        let content = match inner.get(1) {
            Some(content) => {
                let content = only(content.of(0xa0)?.body)?;
                Some(if content.tag & !0x20 == OCTET_STRING {
                    content.octets()?
                } else {
                    content.raw.to_vec()
                })
            }
            None => None,
        };
        let certificates: Vec<_> = optional
            .iter()
            .filter(|part| part.tag == 0xa0)
            .filter_map(Part::parts)
            .flatten()
            .filter_map(Certificate::read)
            .collect();
        // More than one signer is not allowed in a PDF file.
        let signer = only(signers.of(SET)?.body)?.of(SEQUENCE)?.parts()?;
        let mut fields = signer.into_iter().peekable();
        fields.next()?.of(INTEGER)?;
        let name = fields.next()?;
        let hash = algorithm_in(&fields.next()?)?.0;
        let facts = fields.next_if(|field| field.tag == 0xa0);
        let algorithm = fields.next()?;
        let signature = fields.next()?;
        if signature.tag & !0x20 != OCTET_STRING {
            return None;
        }
        Some(Self {
            signer: certificates
                .iter()
                .find(|certificate| certificate.is_named_by(&name))
                .copied(),
            certificates,
            content_kind: inner.first()?.of(OBJECT_ID)?.body,
            content,
            hash,
            facts,
            algorithm,
            signature: signature.octets()?,
            other_facts: fields.next_if(|field| field.tag == 0xa1),
        })
    }

    /// The moment that the clock of the signer said, in seconds since 1970.
    pub fn claimed_time(&self) -> Option<i64> {
        fact(self.facts.as_ref()?, SIGNING_TIME)?.time()
    }

    /// The message of a time service about the signature.
    pub fn time_stamp(&self) -> Option<&'a [u8]> {
        Some(fact(self.other_facts.as_ref()?, TIME_STAMP)?.raw)
    }

    /// Checks that the message belongs to the bytes, which can be in pieces.
    pub fn check(&self, bytes: &[&[u8]]) -> Verdict {
        let Some(signer) = &self.signer else {
            return Verdict::Unsupported;
        };
        let Some(hash) = hash_of(self.hash) else {
            return Verdict::Unsupported;
        };
        let signed = match &self.facts {
            None => bytes.concat(),
            Some(facts) => {
                let mut context = Context::new(hash);
                bytes.iter().for_each(|piece| context.update(piece));
                let digest = context.finish();
                let says = fact(facts, MESSAGE_DIGEST).and_then(|says| says.octets());
                let kind = fact(facts, CONTENT_TYPE);
                if says.as_deref() != Some(digest.as_ref())
                    || kind.is_none_or(|kind| kind.body != self.content_kind)
                    || !names_certificate(facts, signer)
                {
                    return Verdict::Broken;
                }
                // They are signed as a set of their own.
                let mut facts = facts.raw.to_vec();
                facts[0] = SET;
                facts
            }
        };
        let Some((method, is_weak)) = self.method(hash, signer) else {
            return Verdict::Unsupported;
        };
        let key = UnparsedPublicKey::new(method, signer.key);
        match key.verify(&signed, &self.signature) {
            Ok(()) if is_weak => Verdict::Weak,
            Ok(()) => Verdict::Intact,
            Err(_) => Verdict::Broken,
        }
    }

    /// Finds how the signature was made, and whether that is too weak today.
    fn method(
        &self,
        hash: &'static Algorithm,
        signer: &Certificate,
    ) -> Option<(&'static dyn VerificationAlgorithm, bool)> {
        let (id, about) = algorithm_in(&self.algorithm)?;
        let (sha1, sha256, sha384, sha512) = (
            &digest::SHA1_FOR_LEGACY_USE_ONLY,
            &digest::SHA256,
            &digest::SHA384,
            &digest::SHA512,
        );
        if let Some(rest) = id.strip_prefix(RSA) {
            if !signer.key_kind.starts_with(RSA) {
                return None;
            }
            let is_short = self.signature.len() < SHORTEST_RSA_KEY;
            // The name of the hash can also be in the name of the method.
            let named = match rest {
                [1] => hash,
                [5] => sha1,
                [11] => sha256,
                [12] => sha384,
                [13] => sha512,
                [10] => return Some((probabilistic(about)?, false)),
                _ => return None,
            };
            if named != hash {
                return None;
            }
            let method: &'static dyn VerificationAlgorithm = if hash == sha1 {
                &signature::RSA_PKCS1_1024_8192_SHA1_FOR_LEGACY_USE_ONLY
            } else if hash == sha256 {
                &signature::RSA_PKCS1_1024_8192_SHA256_FOR_LEGACY_USE_ONLY
            } else if hash == sha384 {
                &signature::RSA_PKCS1_2048_8192_SHA384
            } else {
                &signature::RSA_PKCS1_1024_8192_SHA512_FOR_LEGACY_USE_ONLY
            };
            return Some((method, is_short || hash == sha1));
        }
        if id.starts_with(ELLIPTIC) && signer.key_kind.starts_with(ELLIPTIC) {
            // Some programs name the kind of the key and not the method.
            let named = match id.strip_prefix(ELLIPTIC)? {
                [2, 1] => hash,
                [4, 3, 2] => sha256,
                [4, 3, 3] => sha384,
                _ => return None,
            };
            let method: &'static dyn VerificationAlgorithm = match signer.key.len() {
                _ if named != hash => return None,
                P256_KEY if hash == sha256 => &signature::ECDSA_P256_SHA256_ASN1,
                P256_KEY if hash == sha384 => &signature::ECDSA_P256_SHA384_ASN1,
                P384_KEY if hash == sha256 => &signature::ECDSA_P384_SHA256_ASN1,
                P384_KEY if hash == sha384 => &signature::ECDSA_P384_SHA384_ASN1,
                _ => return None,
            };
            return Some((method, false));
        }
        (id == EDWARDS && signer.key_kind == EDWARDS)
            .then_some((&signature::ED25519 as &dyn VerificationAlgorithm, false))
    }
}

/// Finds the method for RSA-PSS. `ring` knows only the usual one, where the random part is as long as
/// the hash and both hashes are the same. Others are not known here, which is not the same as broken.
fn probabilistic(about: Option<Part>) -> Option<&'static dyn VerificationAlgorithm> {
    let parts = about?.of(SEQUENCE)?.parts()?;
    let hash = parts.iter().find(|part| part.tag == 0xa0)?;
    let hash = hash_of(algorithm_in(&only(hash.body)?)?.0)?;
    let mask = parts.iter().find(|part| part.tag == 0xa1)?;
    let mask = only(mask.body)?;
    let of_mask = mask.of(SEQUENCE)?.parts()?;
    let salt = parts.iter().find(|part| part.tag == 0xa2)?;
    if hash_of(algorithm_in(of_mask.get(1)?)?.0)? != hash
        || only(salt.body)?.body != [u8::try_from(hash.output_len()).ok()?]
    {
        return None;
    }
    if hash == &digest::SHA256 {
        Some(&signature::RSA_PSS_2048_8192_SHA256)
    } else if hash == &digest::SHA384 {
        Some(&signature::RSA_PSS_2048_8192_SHA384)
    } else if hash == &digest::SHA512 {
        Some(&signature::RSA_PSS_2048_8192_SHA512)
    } else {
        None
    }
}

/// Checks the fact that names the certificate, when there is one. Without this check a certificate with
/// the same key but another name could be put in its place.
fn names_certificate(facts: &Part, signer: &Certificate) -> bool {
    let is_named = |kind: &[u8], default: &'static Algorithm| {
        let Some(says) = fact(facts, kind) else {
            // It must not be there twice either.
            let all = facts.parts().unwrap_or_default();
            return !all.iter().any(|fact| {
                let parts = fact.parts().unwrap_or_default();
                parts.first().is_some_and(|id| id.body == kind)
            });
        };
        let first = || {
            let list = says.of(SEQUENCE)?.parts()?.first()?.of(SEQUENCE)?;
            let parts = list.parts()?.first()?.of(SEQUENCE)?.parts()?;
            let (hash, digest) = match &parts[..] {
                [algorithm, digest, ..] if algorithm.tag == SEQUENCE => {
                    (hash_of(algorithm_in(algorithm)?.0)?, digest)
                }
                [digest, ..] => (default, digest),
                [] => return None,
            };
            Some(digest::digest(hash, signer.raw).as_ref() == digest.of(OCTET_STRING)?.body)
        };
        first() == Some(true)
    };
    is_named(SIGNING_CERTIFICATE, &digest::SHA1_FOR_LEGACY_USE_ONLY)
        && is_named(SIGNING_CERTIFICATE_2, &digest::SHA256)
}

/// Reads what a time service has signed: the moment, in seconds since 1970. Gives nothing when it is
/// about other bytes.
pub fn time_in(message: &Message, bytes: &[&[u8]]) -> Option<i64> {
    if message.content_kind != TIME_INFO {
        return None;
    }
    let parts = only(message.content.as_ref()?)?.of(SEQUENCE)?.parts()?;
    let imprint = parts.get(2)?.of(SEQUENCE)?.parts()?;
    let hash = hash_of(algorithm_in(imprint.first()?)?.0)?;
    let mut context = Context::new(hash);
    bytes.iter().for_each(|piece| context.update(piece));
    let is_same = imprint.get(1)?.of(OCTET_STRING)?.body == context.finish().as_ref();
    is_same.then(|| parts.get(4)?.time()).flatten()
}
