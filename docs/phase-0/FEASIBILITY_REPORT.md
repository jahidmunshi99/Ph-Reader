# Ph Reader — Phase 0 Feasibility Report

Date: 21 December 2026 · Status: **reviewed by the project owner on 21 December 2026** · Scope: desk research only.

> **Note:** This is the report as presented for review. Several recommendations were changed by the project owner (for example: JavaScript kept, no Apple Developer Program, Windows 11 only, no technical spikes). The binding outcomes are in [`docs/decisions/0000-phase-0-decision-record.md`](../decisions/0000-phase-0-decision-record.md). Where this report and the decision record differ, the decision record wins.

---

## 0. Executive summary

**Verdict: feasible with a narrowed scope and a few changed decisions.** A free, MIT-licensed, offline PDF reader with annotations, page management, OCR, forms filling, encryption and basic editing on Windows and macOS is achievable with Tauri 2 + React + Rust + PDF.js + PDFium. A full "Acrobat-class" editor (free-form editing of existing text, digital signature creation, office round-tripping, XFA) is **not** realistically achievable by a small team with the listed open-source engines and should be explicitly deferred or scoped down.

Top findings:

1. **pdf-lib is effectively unmaintained** (last npm release 1.17.1, Nov 2021). It should not be a core engine. Recommend PDFium as the single authoritative edit/save engine, plus **qpdf** (Apache-2.0) for structural work, encryption and repair.
2. **PDFium must be isolated.** It is not thread-safe and parses hostile input in C++. Run it in a separate helper process (sidecar), not inside the main app process.
3. **Bengali text insertion needs a text shaper.** Neither pdf-lib nor PDFium shapes complex scripts. Adding Bengali text correctly requires HarfBuzz/rustybuzz shaping. This is a hidden requirement given Bengali is a first-class language.
4. **Windows code signing is the hardest release problem.** Azure Artifact Signing is only open to US/Canada organisations (individual onboarding paused). Since March 2026 public code-signing certificates are capped at 460 days. Best free route: **SignPath Foundation** for OSS; otherwise a paid OV certificate on a cloud HSM.
5. **Signature creation, true redaction and existing-text editing have no ready-made open-source engine** compatible with MIT. Each is a custom engineering project with real legal/security exposure.
6. **Process conflict to resolve:** ROADMAP Phase 0 asks for prototypes (Tauri, PDF.js, PDFium packaging) while the project rules forbid code before design approval. Several conclusions below can only be confirmed by throwaway spikes.
7. **Documentation gaps:** no `CLAUDE.md`, no `LICENSE`, no `docs/decisions/`, no `docs/design/`, Phase 0.5 missing from ROADMAP, module specs exist for only 5 of ~15 feature areas.

---

## 1. Repository inspection

| Item | Finding |
|---|---|
| Branches / history | `main` only; 2 commits ("first commit", "updte"). Working tree clean. |
| Content | 15 root Markdown files + 5 module specs (`docs/modules/{reader,editor,ocr,updater,security/redaction}`). No source code, no package manifests, no CI. |
| `CLAUDE.md` | **Does not exist** (you asked me to read it). `AGENTS.md` serves that role. |
| `LICENSE`, `NOTICE` | **Missing.** README says copyright holder/year must be added before distribution. |
| `docs/decisions/` (ADRs) | Required by ARCHITECTURE §10, **missing**. |
| `docs/design/` | Required by project instructions after design approval; not yet present (expected). |
| `.github/` | No workflows, issue templates, `CODEOWNERS`, or security-advisory setup. |
| Module specs missing | annotations, pages, search, forms, conversion, signatures, comparison, batch, compression, printing, settings, file-manager/collections, history/versions, localization. |

### Document consistency issues
- **ROADMAP has no Phase 0.5 (UI/UX design)**, but project instructions make it mandatory. ROADMAP Phase 1 also says "Create application shell and navigation", which must follow approved designs.
- **ROADMAP Phase 0 requires prototypes** ("Prototype PDF.js viewing", "Evaluate PDFium bindings and packaging") — conflicts with the strict no-code rule. Needs an owner ruling.
- **FEATURES lists "Digital signature creation"** and **XFA** tests, but PDF_ENGINE names no engine able to do either.
- **README lists pdf-lib** as a planned core library; it is unmaintained (see §3.3).
- **AGENTS.md says JavaScript, not TypeScript**; this is a deliberate choice but conflicts with "typed interfaces" goals at the IPC boundary (see §3.1).
- **DATABASE.md stores annotations in SQLite** while the editor writes annotations into PDFs — source of truth undefined.
- **ARCHITECTURE suggests Zustand "or another approved state solution"** — not yet approved anywhere.

---

## 2. Technology stack — decision-by-decision

Format per decision: Current proposal · Feasibility · Risks/limits · Alternatives · Recommendation · Owner approval needed?

### 2.1 Desktop shell — Tauri 2
- **Current:** Tauri 2 (current core 2.13.x, Dec 2026; updater plugin 2.14.x).
- **Feasibility:** High. Mature, MIT/Apache-2.0, small binaries, strong capability/permission model, built-in updater and bundlers (NSIS, MSI, DMG, .app).
- **Risks:** Two different web engines — **WebView2 (Chromium) on Windows, WKWebView (Safari/WebKit) on macOS**. PDF.js rendering, canvas size limits, memory behaviour and font rendering differ between them; the minimum macOS version is effectively dictated by the Safari version PDF.js 6.x requires. No built-in API for high-quality custom printing. Large binary IPC must be designed carefully.
- **Alternatives:** Electron (bundles Chromium → one engine, but ~150 MB+ and higher memory); native (Swift + WinUI → two codebases); Qt (LGPL/commercial).
- **Recommendation:** **Keep Tauri 2.** Set explicit minimums (proposal: Windows 10 22H2+ / Windows 11; macOS 13+ — to be verified against PDF.js 6 browser requirements). Plan for cross-engine visual testing.
- **Approval:** Yes — confirm minimum OS versions.

### 2.2 UI language — JavaScript (not TypeScript)

> **Decision D2:** JavaScript only, with JSDoc, `checkJs` and runtime schema validation. TypeScript will not be used.

- **Current:** React + JavaScript ES2022+.
- **Feasibility:** Works.
- **Risks:** Large app with dozens of IPC commands, an operation model, undo/redo and engine adapters. Without types, contract drift between Rust and the UI is caught only at runtime. AGENTS.md demands "typed Rust interfaces" but the other side of the boundary is untyped.
- **Alternatives:** (a) TypeScript; (b) **JavaScript + JSDoc types checked by `tsc --checkJs`** (still JS files, no build step change); (c) generated bindings (e.g. tauri-specta) — works best with TS.
- **Recommendation:** Prefer (a) TypeScript. If you want to keep JS, adopt (b) as a minimum, with schema validation (e.g. Zod or Valibot) at the IPC boundary.
- **Approval:** **Yes** — AGENTS.md says do not silently replace core technologies.

### 2.3 Styling — Tailwind CSS; Icons — Lucide; State — Zustand
- **Feasibility:** High; all MIT/ISC.
- **Risks:** Tailwind alone gives no accessible component primitives (menus, dialogs, focus traps, roving tab-index for toolbars). Building these by hand is a common accessibility failure point.
- **Alternatives:** Add headless accessible primitives such as React Aria (Apache-2.0) or Radix UI (MIT).
- **Recommendation:** Keep Tailwind + Lucide + Zustand; add one headless primitives library. Choose during Phase 0.5 so designs match the component model.
- **Approval:** Yes (new dependency + confirm Zustand).

### 2.4 Persistence — SQLite
- **Feasibility:** High (rusqlite or sqlx with bundled SQLite; public domain).
- **Risks / weaknesses in DATABASE.md:** documents keyed by `file_path` (moves/renames break identity); foreign keys "enabled" but none declared; no `schema_migrations` table defined; no FTS5 index for library/OCR search; no OCR cache table; no thumbnail-cache metadata; annotations duplicated with in-PDF annotations; privacy — titles, paths and history are sensitive.
- **Recommendation:** Keep SQLite in Rust only (never from the webview). Identity = content hash + path history. Define annotations: PDF is the source of truth; SQLite only for unsaved drafts/index. Add retention settings and a "clear history" control.
- **Approval:** No for SQLite itself; yes for the annotation source-of-truth rule.

---

## 3. PDF engines and editing feasibility

### 3.1 PDF.js (viewer)
- **Current:** primary renderer, text layer, search.
- **Status:** Very active (v6.5 Nov 2026). Recent versions added built-in editing (FreeText, ink, highlight, stamp, signature drawing), page merge/reorder in the Firefox viewer, and signature/certificate verification (v6.2).
- **Feasibility:** High for reading. Apache-2.0.
- **Risks:** Runs in the webview, so it is the main exposure to hostile PDFs in a privileged context (e.g. CVE-2024-4367, arbitrary JS via malicious font, fixed in 4.2.67). Must run with `isEvalSupported:false`, scripting disabled, strict CSP, and be updated promptly. WebKit performance on very large documents is weaker than Chromium. Its editor writes its own annotation model, which would diverge from a PDFium edit pipeline.
- **Recommendation:** Use PDF.js **for display, text layer, search and link handling**. Do not use its editor as the save path; edits go through the native engine so there is one source of truth.
- **Approval:** No (already approved), but confirm the "PDF.js view-only" boundary.

### 3.2 PDFium (native engine)
- **Current:** "where suitable, after review".
- **Binding:** `pdfium-render` (Rust, MIT OR Apache-2.0), v0.9.8 (19 Dec 2026), actively released, single primary maintainer. Supports render, text extraction, page objects (text/path/image), fonts, forms filling, annotations, attachments, concatenation, watermarks.
- **Binaries:** prebuilt from `bblanchon/pdfium-binaries` (Windows x64/ARM64, macOS x64/arm64) or `paulocoutinhox/pdfium-lib`; or build from Chromium source (gn/ninja, heavy).
- **Feasibility:** High for render, text, page operations, form filling, annotation writing, adding objects. Medium for editing existing objects. Low for redaction and signing (see 3.5).
- **Integration risks:**
  1. **Not thread-safe** — the binding serialises all calls behind a global mutex. One long operation blocks all others.
  2. **Crash = app crash** if loaded in-process. Malformed PDFs do crash PDFium; Chromium ships frequent PDFium security fixes.
  3. **Security update cadence** — you must re-ship PDFium whenever relevant CVEs land; prebuilt binaries are tied to Chromium branches.
  4. **Packaging** — dylib/DLL must be bundled, signed (macOS: inside the .app, notarized; universal binary needs `lipo` of two dylibs), and loaded by absolute path (Windows DLL hijacking).
  5. **Licence notices** — BSD-3 plus bundled third-party code: FreeType (FTL — requires credit in docs), libjpeg-turbo, OpenJPEG, lcms2, zlib, libpng, Abseil, possibly ICU/Skia. XFA builds add V8 (+ much larger attack surface).
  6. **Bus factor** of the Rust binding.
  7. **No encryption on save** — PDFium cannot write encrypted PDFs.
- **Alternatives:** MuPDF (excellent, has redaction — **AGPL**, excluded unless commercial licence); `pdf_oxide`/`lopdf`/`hayro` Rust crates (younger, partial); commercial SDKs (Apryse, Nutrient, Foxit — not free/MIT-compatible for redistribution as OSS).
- **Recommendation:** **Adopt PDFium via pdfium-render, non-XFA build, in a separate sidecar helper process** with a narrow request/response protocol, a work queue, timeouts and automatic restart. Pin binary versions; track Chromium PDFium security fixes monthly.
- **Approval:** **Yes** — sidecar architecture and non-XFA build.

### 3.3 pdf-lib

> **Decision D3:** pdf-lib removed from the architecture; qpdf added.

- **Current:** creation/manipulation "where suitable".
- **Status:** **Inactive since Nov 2021 (1.17.1).** Forks exist (e.g. `@cantoo/pdf-lib`), quality varies.
- **Risks:** No complex-script shaping (Bengali renders wrong), drops/rewrites structures it does not understand, no maintenance for security bugs, a second save engine = divergence.
- **Alternatives:** PDFium (already planned); **qpdf** (Apache-2.0, C++, very mature: merge/split, linearize, repair, **AES-256 encryption/decryption**, object-preserving rewrites); `lopdf` (Rust, MIT) for low-level object edits.
- **Recommendation:** **Remove pdf-lib from core.** Use PDFium for content, qpdf for structure/encryption/repair/validation.
- **Approval:** **Yes** — replaces a listed technology.

### 3.4 Editing model feasibility (by PDF_ENGINE §5 categories)
| Category | Feasibility | Notes |
|---|---|---|
| 1. Add new text/image/shape objects | **High** | PDFium page objects. Bengali needs shaping (rustybuzz, MIT/Apache) + glyph-ID embedding. |
| 2. Overlay/cover | High | Must be labelled as overlay, never as "redaction" or "edit". |
| 3. Edit existing text | **Low–medium** | Subset fonts lack glyphs; text split into fragments; reflow not possible. Feasible only as: select one text object → replace with same font if glyphs exist, else substitute font with a visible warning. No paragraph reflow. Post-1.0 recommended. |
| 4. Reconstruct via OCR/conversion | Medium | Lossy; must be an explicit user choice. |
| Annotations (highlight, notes, ink, shapes, stamps) | **High** | PDFium writes standard annotations with appearance streams. |
| Page ops (merge, split, reorder, rotate, crop, insert, delete) | **High** | PDFium + qpdf. |
| Forms filling (AcroForm) | High | PDFium form fill environment. **XFA: unsupported** (recommend display "unsupported" warning). |
| Form field creation | Medium | Custom widget/appearance work. |
| Encryption / permissions | High with qpdf | Not possible with PDFium alone. |
| Compression/optimisation | Medium | qpdf object-stream compression; image downsampling is custom. |
| Comparison | Medium | Text diff + raster diff; layout-aware diff is hard. |
| Watermark/headers/page numbers | High | PDFium objects; Bengali needs shaping. |

### 3.5 High-risk features
- **True redaction — custom, security-critical.** PDFium can remove whole page objects but has no redaction API. Partially covered text objects must be split at glyph level; images must have pixels destroyed in the covered region; vector paths clipped; annotations, form values, metadata, XMP, attachments, optional content, and incremental-update history removed (full rewrite, no incremental save). Recommendation: v1 scope = whole-object removal + image pixel overwrite + full rewrite via qpdf + automated extraction verification; offer "rasterize page" as an explicit maximum-safety option. Requires independent security testing.
- **Digital signatures.** PDFium's signature API is **read-only** (contents, byte range, sub-filter, time, DocMDP). PDF.js 6.2 added verification. Creating PAdES signatures requires: incremental save with reserved byte range, CMS/PKCS#7 construction (RustCrypto `cms` or OpenSSL), certificate/key handling (OS keychain, PKCS#12, smart cards/PKCS#11), RFC 3161 timestamping (network — conflicts with offline-first), LTV/revocation. Recommendation: **1.0 = verification + invalidation warnings only; creation post-1.0.** "Signature" in 1.0 = visual signature annotation clearly labelled as not a digital signature.
- **Office conversion.** LibreOffice headless is the only viable open-source route (MPL-2.0 + many components). Bundling adds ~300–500 MB per platform, its own signing/notarization burden and security updates. PDF→Word fidelity is poor with any open-source tool. Recommendation: do **not bundle**; detect a user-installed LibreOffice and offer conversion if present; image/text export natively.

### 3.6 OCR — Tesseract
- **Feasibility:** High. Tesseract and tessdata are Apache-2.0; Leptonica BSD-2. `ben` (Bengali) and `eng` models exist (fast and best variants).
- **Integration options:** (a) native library via Rust bindings (needs Tesseract + Leptonica built for 4 targets — hard on Windows/ARM64); (b) **bundled Tesseract CLI as a Tauri sidecar** (simpler builds, process isolation, signing each binary); (c) tesseract.js (WASM in a web worker — no native builds, slower, memory-bound in WKWebView).
- **Risks:** Bengali accuracy on poor scans; packaging size (~15–30 MB per language best model); searchable-PDF output must be merged into the original via PDFium/qpdf (Tesseract's own PDF output replaces the page); rendered page images cached during OCR are sensitive data.
- **Recommendation:** Spike (b) and (c) once spikes are allowed; lean (b). Ship `eng` + `ben` fast models; download others as optional, checksum-verified packs.
- **Approval:** Yes — integration method.

---

## 4. Third-party licence audit (candidate, pre-lockfile)

No lockfiles exist, so transitive dependencies **cannot yet be audited**. This is a direct-dependency assessment.

| Component | Licence | MIT-distribution compatible? | Obligations |
|---|---|---|---|
| Tauri + plugins | MIT OR Apache-2.0 | Yes | Notices; audit ~400+ transitive crates with `cargo-deny`/`cargo-about`. |
| React, Zustand, Tailwind | MIT | Yes | Notice. |
| Lucide | ISC | Yes | Notice. |
| PDF.js | Apache-2.0 | Yes | Keep LICENSE/NOTICE; bundled cmaps and standard fonts have their own notices (Adobe cmaps BSD-3, Foxit fonts BSD-like). |
| PDFium | BSD-3 + third-party | Yes | Ship all third-party licences; **FreeType FTL requires acknowledgement in docs**. Avoid V8/XFA builds. |
| pdfium-render | MIT OR Apache-2.0 | Yes | Notice. |
| qpdf (proposed) | Apache-2.0 | Yes | Notice; it bundles zlib, libjpeg, optionally GnuTLS (**LGPL — build with OpenSSL or native crypto instead**). |
| rustybuzz (proposed) | MIT | Yes | Notice. |
| Tesseract / tessdata / Leptonica | Apache-2.0 / Apache-2.0 / BSD-2 | Yes | Notices for each language file. |
| SQLite | Public domain | Yes | None. |
| Fonts (e.g. Noto Sans Bengali, Inter) | SIL OFL 1.1 | Yes | Ship OFL text; can't sell fonts alone. |
| LibreOffice (optional, external) | MPL-2.0 + LGPLv3 parts | Yes if not bundled | If bundled: source-availability obligations for modified MPL files. |
| WebView2 runtime | Microsoft redistribution terms | Yes (bootstrapper) | Follow MS terms. |
| MuPDF / Ghostscript / iText / pdftk | AGPL / AGPL / AGPL / GPL | **No** (per policy) | Excluded. |
| Poppler | GPL-2/3 | **No** (for MIT single binary) | Excluded. |

**MIT note:** MIT for Ph Reader's own code is compatible with every permissive dependency above. The distributed bundle is a mix of licences, so a `NOTICE` file, an in-app "Open-source licences" screen, and an SBOM (CycloneDX/SPDX) are required — this also needs a UI screen in Phase 0.5.

---

## 5. Windows and macOS compatibility

| Area | Windows | macOS |
|---|---|---|
| Web engine | WebView2 (evergreen Chromium); preinstalled on Win 11 and updated Win 10 | WKWebView, version tied to OS |
| Architectures | x64 (required), ARM64 (PDFium & Tesseract builds needed) | arm64 + x64 → universal binary requires every native lib to be universal |
| Default PDF app | **Cannot be set programmatically** on Win 10/11; must register ProgID/capabilities and guide the user to Settings | Declare UTI/document types; user chooses default in Finder |
| Printing | No Tauri print API for rendered PDFs; webview print of a canvas is low quality. Native path needed (PDFium → GDI DC / XPS) | Native path via NSPrintOperation or pass PDF to the print system |
| File access | Long paths, OneDrive placeholders, locked files | App sandbox not required outside the App Store; Full Disk Access prompts for some folders; iCloud placeholders |
| Fonts | Bengali UI fonts (Nirmala UI present) | Bengali system fonts present; still bundle Noto for consistency |
| Accessibility | UIA via WebView2 | VoiceOver via WebKit; PDF page content itself is inaccessible to screen readers unless a text/structure layer is exposed |

**Printing is the most underestimated item** (currently a small line in Phase 2). Recommend a native print module per OS in Rust.

---

## 6. Signing, notarization, packaging, updates

### 6.1 Windows code signing
- **Current:** "Plan for code signing" with secrets in CI.
- **Facts (verified):** Since 2023 private keys must live on an HSM/token or cloud HSM. Since **1 March 2026 certificates are limited to 460 days** (CA/B Forum ballot CSC-31). **Azure Artifact Signing** (formerly Trusted Signing, from $9.99/month) is only open to **organisations in the US/Canada with 3+ years' history; individual onboarding is paused** with no ETA for other countries.
- **Options:**
  1. **SignPath Foundation (free for OSS)** — requires OSI licence for all components, no proprietary parts, verifiable CI builds, MFA, manual release approval, a published code-signing policy and some project reputation; the certificate is issued to SignPath Foundation, not to you.
  2. Paid OV certificate on a cloud HSM (Certum, SSL.com eSigner, DigiCert KeyLocker, etc.) — roughly US$100–400/year, renew every ≤460 days, works in GitHub Actions.
  3. Unsigned — SmartScreen/Smart App Control warnings; unacceptable for a "professional" PDF app.
- **Note:** EV no longer grants instant SmartScreen reputation; reputation builds over downloads for any certificate.
- **Recommendation:** Apply to SignPath Foundation once a first public release exists; budget a Certum/SSL.com OV certificate as fallback.
- **Approval:** **Yes** — cost and identity.

### 6.2 macOS signing and notarization

> **Superseded by decision D11 / ADR 0001:** the owner decided **not** to enrol in the Apple Developer Program. macOS releases are ad-hoc signed, not notarized, and distributed by direct download. The text below is the original analysis, kept for the record.

- Requires **Apple Developer Program (US$99/year)**, Developer ID Application certificate, hardened runtime, notarization with `notarytool`, stapling. Tauri supports this in CI via environment variables. Every bundled binary (PDFium dylib, Tesseract sidecar) must be signed. Without it Gatekeeper blocks the app.
- **Approval:** **Yes** — cost and account holder.

### 6.3 Packaging
- Windows: **NSIS per-user installer** (no admin) as default; MSI optional for enterprise. WebView2 mode: download-bootstrapper (small) vs offline installer (+~180 MB).
- macOS: DMG with universal or separate arm64/x64 builds.
- Size estimate: Tauri core ~10 MB + PDFium ~5–7 MB/arch + PDF.js ~5 MB + Tesseract + eng/ben ~20–40 MB.

### 6.4 Automatic updates
- Tauri updater plugin with **mandatory minisign signatures**, metadata (`latest.json`) on GitHub Releases. Separate from OS code signing — both are needed.
- **Risks:** losing the updater private key means existing installs can never auto-update again (key escrow plan needed); no delta updates (full download); Windows update requires app restart; macOS update must keep the notarized signature intact; GitHub Releases rate limits/availability; a compromised CI = malicious update to all users.
- **Recommendation:** Offline-backed key, used only in a protected release environment with required reviewers; stable channel only for 1.0; update checks opt-in or clearly disclosed (it is a network call in an "offline-first" app).
- **Approval:** Yes — default for automatic update checks.

---

## 7. Security, privacy, performance, maintenance risks

### Security
| Risk | Severity | Mitigation |
|---|---|---|
| Hostile PDF exploits PDFium | High | Sidecar process, resource limits, timeouts, prompt updates, fuzzed corpus |
| Hostile PDF exploits PDF.js in privileged webview | High | No eval, no scripting, strict CSP, Tauri capabilities minimal, prompt updates |
| Over-broad Tauri permissions / IPC | High | Per-window capabilities, no `fs`/`shell` plugin exposure to UI, Rust-side path validation |
| Malicious update | High | Signed updates, protected release workflow, pinned Actions |
| Fake redaction / data leak | High | §3.5 verified workflow |
| Sensitive data in caches (thumbnails, OCR images, SQLite history, logs, crash dumps) | Medium | Encrypted or purgeable cache, retention controls, no content in logs |
| PDF passwords in memory/disk | Medium | Zeroize, never persist without OS keychain |
| Link/launch actions & attachments | Medium | Confirm external links; never auto-open attachments |
| Supply chain (npm/crates) | Medium | Lockfiles, `cargo-deny`, `npm audit`, Dependabot, minimal deps |

### Privacy
Offline-first is consistent with the stack. The only network features are updates (and optional timestamping/OCR-pack downloads). Recommend a single network-activity settings panel and no telemetry in 1.0.

### Performance
- IPC: never send whole PDFs as JSON; use Tauri raw-bytes IPC or a custom protocol with HTTP Range so PDF.js streams pages.
- 1000+ page documents: virtualised pages, bounded thumbnail cache, cancel stale renders; WebKit canvas limits on high zoom.
- PDFium mutex serialises work — a queue with priorities (visible page > thumbnails > batch).
- OCR is CPU-heavy: background job queue, cancellation, per-page progress.

### Maintenance
- **Scope is the largest risk.** FEATURES.md is close to a commercial Acrobat feature set, for what appears to be a very small team. Five native components (PDFium, qpdf, Tesseract, rustybuzz, optional LibreOffice) × 4 targets must be built, signed and security-patched.
- Dependency freshness duties: PDF.js and PDFium security releases at least monthly.

---

## 8. Missing requirements

1. Minimum OS versions and CPU architectures (ARM64 Windows? Intel Mac?).
2. Accessibility target (e.g. WCAG 2.2 AA for UI; reading tagged PDFs with screen readers).
3. Default-app/file-association behaviour and "Open with".
4. Printing requirements (printers, scaling, duplex, booklet, print annotations).
5. Autosave/crash-recovery specifics (interval, location, retention).
6. Limits: maximum file size/page count supported.
7. Undo/redo depth and whether it survives save/restart.
8. Multi-window vs tabs-only; drag tabs between windows.
9. PDF/A and tagged-PDF preservation policy on save.
10. Localization scope (UI strings Bengali + English; number/date formats; Bengali digits).
11. Bengali text shaping for inserted text, watermarks, page numbers.
12. Telemetry/crash-reporting policy (proposal: none in 1.0).
13. Update-check default and network-use disclosure.
14. Portable (no-install) build? Enterprise/silent install?
15. Uninstall behaviour (remove app data or keep).
16. Copyright holder name for `LICENSE`; governance (CLA or DCO).
17. In-app "Open-source licences" screen and NOTICE content.
18. Test corpus sourcing (legally distributable signed, XFA, Bengali PDFs).
19. Definition of the 1.0 MVP scope (what is explicitly post-1.0).
20. Support channel and vulnerability-disclosure contact.

---

## 9. Architectural weaknesses and recommendations

1. **Three overlapping engines, no single source of truth.** → PDF.js = view; PDFium (sidecar) = authoritative content engine; qpdf = structure/encryption/repair/validation; pdf-lib removed.
2. **In-process native engine.** → Sidecar helper process with a versioned message protocol; crash restarts without losing the UI.
3. **Operation model is "where practical".** → Make it mandatory: every edit is a serialisable operation applied to the working copy; undo = replay from a snapshot. This is what enables safe save, recovery and testing.
4. **Annotation storage duplicated** (SQLite + PDF). → PDF is the source of truth.
5. **Document identity by path.** → Hash-based identity with path history.
6. **Untyped IPC.** → TS or checked JSDoc + schema validation both sides.
7. **Printing treated as a UI feature.** → Native print module per OS.
8. **Signature creation, existing-text editing, office conversion, XFA in scope without engines.** → Move to post-1.0 or "explore" status.
9. **No ADRs yet.** → Record each decision in this report as an ADR after approval.
10. **Roadmap ordering.** → Insert Phase 0.5 (design) and a "Phase 0.25 technical spikes" (if you allow them); move printing to its own phase; move redaction and signatures behind a dedicated security review gate.

---

## 10. Proposed 1.0 scope (for discussion)

**In 1.0:** reader (tabs, modes, thumbnails, outline, search, links, attachments list, properties, print), annotations, page management, merge/split, add text/images/shapes, form filling, password open + encrypt/decrypt, OCR (eng+ben) with searchable output, image/text export, verified redaction (scoped), signature verification, light/dark themes, English/Bengali UI, signed installers and updates.

**Post-1.0:** existing-text editing, signature creation, form designer, office conversion, comparison, compression beyond qpdf, collections/tags, version snapshots, batch queue UI, XFA.

---

## 11. Decisions requiring your approval

> These were recommendations. The owner's binding decisions (several differ, e.g. D2, D9, D11, D16) are in `docs/decisions/0000-phase-0-decision-record.md`.

| # | Decision | My recommendation |
|---|---|---|
| D1 | Allow throwaway technical spikes (outside the app codebase) before design approval? | Yes, in a separate `spikes/` branch or repo, never merged |
| D2 | TypeScript vs JavaScript | TypeScript (fallback: JS + checkJs + schemas) |
| D3 | Remove pdf-lib; add qpdf | Yes |
| D4 | PDFium in a sidecar process, non-XFA build | Yes |
| D5 | Add rustybuzz for Bengali shaping | Yes |
| D6 | Tesseract integration method | CLI sidecar (spike first) |
| D7 | Office conversion: external LibreOffice only | Yes |
| D8 | Signature creation and existing-text editing post-1.0 | Yes |
| D9 | Minimum OS / architectures | Win 10 22H2+ x64 (+ARM64 later); macOS 13+ universal — verify |
| D10 | Windows signing route and budget | SignPath Foundation; paid OV fallback |
| D11 | Apple Developer Program enrolment | Yes, US$99/yr |
| D12 | Update checks default | On with disclosure, or ask on first run |
| D13 | Annotations: PDF is source of truth | Yes |
| D14 | Add headless accessible UI primitives library | Yes (React Aria or Radix) |
| D15 | Update ROADMAP/docs to add Phase 0.5, ADRs, missing module specs | Yes, as a docs-only PR after approval |
| D16 | Copyright holder for LICENSE | Your name / legal entity |

---

## Sources
- Tauri releases: https://v2.tauri.app/release/core/ · https://v2.tauri.app/release/updater/
- pdfium-render: https://docs.rs/crate/pdfium-render · https://github.com/ajrcarey/pdfium-render
- PDFium signature API (read-only): https://pdfium.googlesource.com/pdfium/+/main/public/fpdf_signature.h
- PDF.js releases: https://github.com/mozilla/pdf.js/releases
- pdf-lib status: https://snyk.io/advisor/npm-package/pdf-lib
- CA/B Forum 460-day code-signing validity: https://cabforum.org/2025/11/17/ballot-csc-31-maximum-validity-reduction
- Azure Artifact Signing pricing and eligibility: https://azure.microsoft.com/en-us/products/artifact-signing · https://learn.microsoft.com/en-us/answers/questions/2243504/trusted-signing-for-other-countries
- SignPath Foundation terms: https://signpath.org/terms
- W3C Bengali gap analysis (shaping): https://www.w3.org/TR/2025/DNOTE-beng-gap-20250214/

*Figures marked "estimate" and items marked "verify" need confirmation by a spike or vendor quote. This report is not legal advice.*
