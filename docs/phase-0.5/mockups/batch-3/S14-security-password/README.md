# S14 — Security: password and encryption (Batch 3)

**Owner's choice (2026-12-22): 1**

All three alternatives sit inside the hybrid shell with **Protect** active on the rail. Encryption and password changes are done with qpdf and always **save a new file**; the open document is never overwritten.

## 1 — Protect toolbar + Security properties dialog (`1-security-dialog/`)

- **Layout:** Protect toolbar (Password…, Security properties, Redact, Signatures, Remove hidden info…). The dialog has Summary / Password / Permissions tabs. Password tab: require password, new + confirm with show toggle, strength meter, "passwords match", encryption (AES-256), optional permissions with the note that permissions are requests, not protection, and a "saved as a new file" notice. The signature warning is shown inline.
- **Strength / cost:** compact and familiar; less guidance for first-time users.

## 2 — Protect tool page with cards (`2-protect-tool-cards/`)

- **Layout:** card grid (Add password, Remove password, Restrict printing & editing, Redact, Check signatures, Remove hidden info) and a guided flow on the right with steps **Password → Options → Save new file**.
- **Strength / cost:** easiest to discover and explain; more clicks for expert users.

## 3 — Security checklist inspector (`3-security-checklist-inspector/`)

- **Layout:** the page plus a right **Security status** checklist: encryption, permissions, signatures, metadata, hidden content, JavaScript — each with a plain-language detail and an action (Change…, Details…, Review…, Remove…).
- **Strength / cost:** best overview of what does and does not protect the file; less step-by-step help.

## Password prompt (all alternatives)

`S14-1-light-standard-state-password-prompt`: masked input with show toggle, Caps Lock warning, a wrong-password error that reveals nothing else, and "Ph Reader never stores or remembers this password."

## States in this batch

| Frame | Shows |
|---|---|
| `S14-1-light-standard-state-password-prompt` | Open-password prompt after a wrong attempt, Caps Lock on |
| `S14-2-light-standard-state-signature-warning` | Remove password on a signed file: "This will break 1 digital signature", the signed original is kept, explicit "I understand" before Continue |
| `S14-3-dark-standard-state-permissions-not-security` | File with permission flags only: "Permissions are not security"; Add password offered |
| `S14-1-light-standard-bengali` | Bengali UI |

## Accessibility and keyboard

- Password fields have visible labels; strength and match status are text, not only colour; Caps Lock state is announced.
- The show-password toggle is a button with a label ("Show password").
- Focus returns to the password field after an error.

## macOS

Dialogs become sheets; the prompt is a sheet on the document window.
