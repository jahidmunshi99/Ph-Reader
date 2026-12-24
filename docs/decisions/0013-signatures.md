# 0013 — Signatures are checked on this computer, with five separate answers

- **Date:** 2026-12-24
- **Status:** Accepted
- **Builds on:** [0008](0008-marks-with-qpdf.md) (the helper program with qpdf)

## Context

A signed PDF raises several questions: is the content the same, who signed, was their certificate valid, when was it, and what was added later. Programs that answer with one green tick mislead people, because a correct signature of an unknown person says little, and because content can be added after signing. The approved design (S16) wants every answer on its own.

## Decision

1. The helper program checks signatures. It never writes anything for that, and nothing is asked on the internet.
2. Hashes and signatures are checked by `ring`, and the way from a certificate to a trusted root by `rustls-webpki`. The roots are those that the computer trusts (`rustls-native-certs`). The messages inside a PDF are read by a small reader of our own (`src-tauri/src/helper/signatures/`), which only accepts what it knows.
3. A signature counts as intact only when it covers everything from the start of the file to the end of its version, except the place where it stands itself.
4. Versions of the file are compared by what they contain, not by the numbers of their objects. What cannot be named is reported as another change.
5. An earlier version is the start of the same file. PDF.js shows it from there, so nothing is written for "View signed version" and "Compare".
6. A visual signature is a picture that is placed like any image in Edit. The dialog always says that it is not a digital signature. It is remembered only when the person asks for it, in the storage of the app's window on this computer.

## Alternatives

- **OpenSSL or the interfaces of each system:** a large library, or two different answers on Windows and macOS.
- **The `cms` crate:** still changing, and most of its size is for writing messages.
- **Checking revocation:** needs the internet and tells a service which document's signer is looked at. It can become a choice of the person later.

## Consequences

- Many signers use certificates from lists of document programs (Adobe's AATL, the EU lists) that computers do not trust by themselves. PhReader then says that the identity cannot be established here. Windows also adds some roots only when another program needs them.
- Whether a certificate was revoked is not known, and the app says so.
- RSA (also PSS with the usual values) and ECDSA with P-256 and P-384 are known. Other methods are reported as not checkable, never as broken.
- After an unusual but harmless change the app can say that other parts changed. It never hides one.
- Creating digital signatures comes after 1.0.
