# S16 — Signatures (Batch 3)

**Owner's choice (2026-12-22): 3**

All three alternatives sit inside the hybrid shell with **Protect** active on the rail. Verification is always shown as **five separate checks** — integrity, signer identity (trust), certificate validity, timestamp, changes after signing — and **never as a single "valid" badge** when trust cannot be established. A visual signature is always labelled **"Visual signature — not a digital signature"**. Creating digital signatures is planned after 1.0.

## 1 — Signature pane + banner (`1-signature-pane-banner/`)

- **Layout:** on open, a banner: "Signed by Abdul Karim · content intact · signer identity not confirmed — Signature details…". The left **Signatures** pane lists each signature by revision with the five checks, signing time, certificate and **Certificate details…**. The signature on the page is outlined.
- **Strength / cost:** visible as soon as the file opens; uses the left pane.

## 2 — Signature tool cards + report panel (`2-signature-tool-cards-report/`)

- **Layout:** Protect › Signatures tool with two cards (Check signatures, Add visual signature — "Not a digital signature") and a page preview of where the signature is. The right panel is the **Signature check** report: summary ("5 of 5 checks passed" or "Not fully verified") followed by every check.
- **Strength / cost:** clear, report-like; one more step to reach it.

## 3 — Signature inspector with revision timeline (`3-signature-inspector-timeline/`)

- **Layout:** right inspector **Signatures** tab with an expandable card per signature (the five checks) and a **Revisions** timeline; "View signed version" and **Compare Rev. 1 and Rev. 2** when changes were made after signing.
- **Strength / cost:** best for documents with several revisions; denser.

## States in this batch

| Frame | Shows |
|---|---|
| `S16-1-light-standard-state-visual-signature` | Add visual signature (Type / Draw / Image) with the permanent "not a digital signature" warning; placed as an annotation |
| `S16-2-light-standard-state-trust-unknown` | Trust cannot be established: "Not fully verified", why (issuer not in the trusted list), what to do |
| `S16-3-dark-standard-state-modified-after-signing` | Changes after signing: Rev. 2 not signed, the added comment marked on the page, compare revisions |
| `S16-3-light-standard-bengali` | Bengali UI |

## Accessibility and keyboard

- Each check has an icon **and** a text result; the summary never uses colour alone.
- The banner is a landmark reachable with F6; "Signature details…" is a button.
- Revision timeline entries are a list with text dates.

## macOS

Same layouts; certificate details use the same in-app view (no system keychain dialogs are assumed).
