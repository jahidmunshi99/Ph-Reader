# PhReader --- Security and Privacy Policy

## 1. Security Objectives

Protect document confidentiality, integrity, availability, and user
control. Treat every PDF and embedded resource as untrusted input.

## 2. Threat Model

Consider: - Malformed PDFs exploiting parser vulnerabilities. - Resource
exhaustion from huge or complex documents. - Malicious links and
embedded attachments. - Embedded JavaScript and launch actions. - Path
traversal and unauthorized file access. - IPC misuse. - Malicious or
compromised update artifacts. - Sensitive content in logs, caches, and
crash reports. - Data loss during interrupted saves.

## 2a. State (2026-12-23)

This document says what the finished app must do. Of that, these exist
today:

-   A strict Content Security Policy, no remote content, and only the
    commands listed in `API_REFERENCE.md`. Tests check that others are
    refused.
-   Every argument is checked in Rust, every answer in the interface.
-   No network use, no telemetry. The log stays on the computer and has no
    document text.
-   Licences and known security problems of Rust packages are checked for
    every pull request.

-   Marks are read and written by a helper program with a time limit, not
    in the app. It gets a request from the app only and has no network
    code.
-   Saving writes a new file next to the target, reads it again, compares
    its pages and marks, and only then puts it in place. A file that
    another program changed meanwhile is not replaced.
-   PhReader asks before it replaces an original. A signed file is only
    saved as a copy.
-   Files are opened only by the system's dialog, by dropping them, at the
    start of the app, from the file manager while it runs, from Jobs when
    the app made them, or from the recent files. The interface gets a
    number, never a path. It can only read, and ask to save a document in
    its place or where the person chooses.
-   PDF.js runs in a worker without scripts and without `eval`. The policy
    allows WebAssembly (`'wasm-unsafe-eval'`) for the picture decoders and
    `data:` and `blob:` pictures for previews and
    printing.
-   A link opens only after a question that shows its address, and only
    for `https`, `http` and `mailto`. Links that start a program do
    nothing.
-   Attachments are never opened, only saved where the user says, and
    never over an open document.
-   Passwords are kept only in memory while the file is open, because
    saving needs them, and never in the log or the database. A protected
    file has no previews and stays protected when it is saved.
-   While a document is open, its state at opening is kept in a file of
    the system's temporary folder. It is removed when the document is
    closed; after a crash it stays until the system cleans the folder.
-   Unsaved work is kept in the app's local data folder, which belongs to the
    person's account: the changes, the file as it was opened, and what was
    added to it. It is not encrypted. It is removed when the work is saved,
    undone, given up or discarded. Nothing is kept of a file that needs a
    password or has pages of one, and marks for redaction are not kept. The
    person can switch it off. The kept text is checked before it is used
    (ADR 0017).
-   A picture for a page is known by its first bytes, not by its name, and
    decoded only by the web view. Its copy is a temporary file that is
    removed when the document is closed.
-   A new password always means AES-256 (revision 6) in a new file; weaker
    encryption is only read. The new file is opened again and checked for
    its password and permissions before it gets its name.
-   Permissions are requests to other programs, and the app says so. They
    need a password of their own, because who has it may change them. In a
    file with limits PhReader changes the protection only with that
    password. For encryption before AES-256 it cannot always tell the two
    passwords apart; then it refuses.
-   The strength of a password is a rough hint that is worked out on the
    computer.
-   Extracting, combining and splitting write new files only. The parts of
    a split get another name when one is taken, so no file is replaced. The
    names come from the interface and are cleaned in Rust: they cannot name
    another folder. At most 1,000 parts are written at once.
-   Pages are taken from another file only after its password was given and
    when its author allows it. A new file with pages of a protected file
    has no password. The app says so before pages are extracted, split,
    combined or put into a document without a password.
-   Deleting a page removes it from the saved file. It is not redaction:
    the same content can be on other pages or in earlier copies.
-   An overlay only covers. The app says so when the tool is taken and
    whenever an overlay is chosen.
-   The user can switch off recent files, previews and the last page of
    each file, and clear them.
-   A web link in a document opens only after a question that shows its
    address, unless the user switched that off. Only web and mail addresses
    are opened in either case.

-   Signatures are checked in the helper program without the internet, with
    the roots that the computer trusts. Damaged messages are refused, and a
    file can name at most 100 signatures (ADR 0013).
-   A visual signature is remembered only when the person asks for it. It is
    kept in the storage of the app's window on this computer, and is
    forgotten when a signature is placed without that check mark.

-   Text recognition runs on this computer. Tesseract is built without
    network code and without readers for picture files; it gets only a plain
    picture that the app has drawn, writes nothing to the disk and is
    stopped after three minutes. Its source code and language data are
    compared with checksums when the app is built (ADR 0014).

-   Office files are converted by a LibreOffice that the person installed.
    PhReader starts only a program with the name of LibreOffice, from its
    usual places or from the place that the person chose. It gets a copy of
    the file and settings that are thrown away afterwards: macros are off,
    links are not updated, and a proxy that does not exist keeps it from
    loading what a file links to. These are settings of another program and
    no sandbox. After ten minutes, or when the person stops it, it is ended
    with everything that it started. The new PDF is read by the helper
    program before it is saved (ADR 0015).
-   The interface gets no path of exported files, only a number for each,
    and can only ask to show that file in its folder. No file is replaced by
    exported images.

Updates (ADR 0018):

-   PhReader asks `api.github.com` for new versions only when the person
    asks, or once a day after they agreed. It sends nothing about them or
    their documents.
-   A version is installed only with a signature of the project's private
    key for this file and this version number. It is checked after the
    download and again before installing; otherwise nothing is written to the
    disk. An older version cannot be passed off as a new one.
-   The list of releases and `update.json` are not signed. Someone who can
    change them can hide an update, but not add a false one.
-   The interface cannot reach the updater itself, only five commands.

## 3. Required Controls

### PDF handling

-   Run PDFium, qpdf, and Tesseract in separate helper processes with
    timeouts and resource limits; a crash must not take down the UI or
    lose unsaved work.
-   Use the non-XFA PDFium build (no V8 JavaScript engine).
-   Configure PDF.js with `isEvalSupported: false`, scripting disabled,
    and a strict Content Security Policy; keep PDF.js and PDFium updated
    promptly for security fixes (check at least monthly).
-   Never execute embedded PDF JavaScript.
-   Do not automatically launch attachments or external links.
-   Validate file access and operation limits.
-   Use maintained PDF engine versions.
-   Handle parser failures safely.
-   Apply resource limits where practical.
-   Provide warnings for suspicious or unsupported content.

### Filesystem

-   Use native file picker APIs.
-   Restrict access to user-selected files and required application
    data.
-   Use safe temporary directories.
-   Avoid predictable temporary filenames.
-   Clean up temporary files safely.
-   Do not overwrite source files by default.
-   Use atomic replacement where supported.

### Tauri and IPC

-   Apply least-privilege capabilities.
-   Expose narrow commands only.
-   Validate every command argument.
-   Do not expose unrestricted shell execution.
-   Review plugins and permissions.
-   Keep frontend code and remote content separated; do not load
    untrusted remote web content into the privileged application
    context.

### Updates

-   Ask the user on first launch whether to enable automatic update
    checks; disclose the network destination and what is sent; allow
    the choice to be changed later.
-   Verify signed update artifacts.
-   Protect private signing keys outside the repository.
-   Publish release checksums and release notes.
-   Fail closed if signature verification fails.
-   Do not install an unverified update.
-   Provide clear failure messages and recovery guidance.

### Privacy

-   Process locally by default.
-   No mandatory account or cloud upload.
-   No telemetry without informed opt-in.
-   Do not log document contents, passwords, or signature private
    material.
-   Give users control over history, cache, OCR data, and crash reports.
-   Provide a single settings view listing every network feature
    (update checks, optional language-pack downloads) and its state.
-   No telemetry in 1.0.

### Platform distribution integrity

-   macOS builds are ad-hoc signed and not notarized (ADR 0001). Users
    do not get Apple's notarization malware scan, so publish SHA-256
    checksums for every release asset and explain how to verify them.
-   Never instruct users to disable Gatekeeper or SIP globally.
-   Windows Preview/Beta builds may be unsigned until SignPath (or an
    owner-approved alternative) is in place; disclose this. The goal is
    signed Windows builds before the stable 1.0 release.

## 4. Passwords and Secrets

-   Never store PDF passwords in plaintext.
-   Avoid retaining passwords longer than required.
-   Use OS-provided secure storage if credential persistence becomes
    necessary.
-   Never store update signing keys in source control.
-   Redact secrets from logs and diagnostic reports.

## 5. Redaction

A black rectangle or overlay is not secure redaction.

A redaction workflow must remove selected underlying text, images,
vector content, and relevant metadata as appropriate. It must then save
a new output and run tests that attempt to extract the supposedly
removed content. Warn users that digital signatures may be invalidated.

How it is built ([ADR 0010](docs/decisions/0010-redaction-with-qpdf.md)):

-   Letters, pixels, lines and shapes under a mark are taken out of the
    page, also in its form fields, links and stamps. The whole file is
    written again, without earlier versions.
-   What cannot be measured or decoded is never guessed. The page becomes a
    picture if the user agrees; otherwise nothing is written.
-   The new file is read again before it is saved. If anything is left under
    a mark, there is no new file.
-   The report says where marked words still are outside the marks.

Limits: the width of a black box stays; a font in the file can tell which
letters the document used; attached files are not looked into; a picture
that other pages show too stays there, and the report names them; marks
that were not applied are lost when the document is closed.

## 6. Digital Signatures

Report separately: - Cryptographic integrity. - Certificate chain
trust. - Certificate validity and revocation status, when available. -
Timestamp status. - Whether document changes occurred after signing.

Do not label a signature simply "valid" if trust cannot be established.

How it is built ([ADR 0013](docs/decisions/0013-signatures.md)):

-   Each answer has its own words and sign. When the content does not fit,
    nothing is said about the person or the certificate.
-   A signature that leaves out a part of its version is not intact.
-   Everything that was added after signing is compared with the signed
    version. When its author has forbidden such changes, that is said.
-   SHA-1 and short RSA keys count as weak.

Limits: whether a certificate was revoked is not checked. Trust is that of
the computer, so many real signers are "cannot be established". Without a
trusted timestamp the time is only what the signer's clock said.

## 6a. Signature scope in 1.0

1.0 verifies existing digital signatures and offers visual signature
annotations only. Visual signatures must be labelled as not being
digital signatures. Digital signature creation is post-1.0.

## 7. Vulnerability Reporting

Report a security problem privately: open the
[Security page](https://github.com/jahidmunshi99/Ph-Reader/security) of
the repository and choose **Report a vulnerability**. Only the owner sees
the report. The owner switched this on on 2026-12-23. Do not ask users to publish exploit details in public issues.
Define response and disclosure procedures before the first stable
release.

## 8. Security Release Gate

No release with unresolved critical vulnerabilities. Review dependency
advisories, permissions, update signatures, file handling, and PDF test
corpus before publishing.
