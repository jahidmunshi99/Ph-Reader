# Ph Reader --- Security and Privacy Policy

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

## 3. Required Controls

### PDF handling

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

## 6. Digital Signatures

Report separately: - Cryptographic integrity. - Certificate chain
trust. - Certificate validity and revocation status, when available. -
Timestamp status. - Whether document changes occurred after signing.

Do not label a signature simply "valid" if trust cannot be established.

## 7. Vulnerability Reporting

Create a private security reporting process in the public repository
settings. Do not ask users to publish exploit details in public issues.
Define response and disclosure procedures before the first stable
release.

## 8. Security Release Gate

No release with unresolved critical vulnerabilities. Review dependency
advisories, permissions, update signatures, file handling, and PDF test
corpus before publishing.
