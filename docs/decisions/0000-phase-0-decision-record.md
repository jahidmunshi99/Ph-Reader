# 0000 — Phase 0 Decision Record

- **Date:** 2026-12-21
- **Decided by:** Project owner
- **Source:** Phase 0 Feasibility Report ([`docs/phase-0/FEASIBILITY_REPORT.md`](../phase-0/FEASIBILITY_REPORT.md)) and the owner's written decisions of 2026-12-21.
- **Status legend:** **Approved** = binding; **Approved with conditions** = binding, with the conditions listed; **Open** = not yet decided; **Rejected** = recommendation declined.

Where this record differs from the feasibility report, this record wins. Where the owner gave a preliminary and a final decision on the same item (D9, D11, D16), the final decision is recorded here.

## Summary table

| ID | Topic | Status | Decision in one line |
|---|---|---|---|
| D1 | Technical spikes before design approval | **Rejected** | No spike or prototype code before complete UI/UX design approval. |
| D2 | JavaScript vs TypeScript | **Approved (JavaScript)** | JavaScript ES2022+ only. No TypeScript. JSDoc + `checkJs` + runtime schema validation at IPC boundaries. |
| D3 | pdf-lib and qpdf | **Approved** | Remove pdf-lib from the core architecture. Use qpdf for structure, encryption, repair, validation. |
| D4 | PDFium isolation | **Approved** | PDFium (non-XFA build) runs in a separate helper (sidecar) process. |
| D5 | Bengali text shaping | **Approved** | Use rustybuzz for complex-script shaping and glyph handling. |
| D6 | OCR integration | **Approved** | Tesseract CLI as a sidecar. English and Bengali initially. |
| D7 | Office conversion | **Approved** | Use an externally installed LibreOffice when present. Do not bundle it in 1.0. |
| D8 | Advanced editing and signatures | **Approved** | Existing-text editing and digital-signature creation are post-1.0. 1.0 may offer signature verification and clearly labelled visual signature annotations. |
| D9 | Platforms and minimum OS | **Approved with conditions** | Windows 11 x64 is the initial Windows target. Windows 10 is not promised. ARM64 evaluated separately later. macOS minimum version and Intel/Apple Silicon support remain **open** until verified. |
| D10 | Windows code signing | **Approved with conditions** | Explore SignPath Foundation first. A paid OV certificate is a fallback only, with a confirmed quotation and explicit owner approval before any purchase. |
| D11 | Apple Developer Program | **Rejected (no enrolment)** | Do not enrol or pay. Keep macOS supported. Use ad-hoc signing and direct download. Document Gatekeeper warnings and manual steps honestly. See [ADR 0001](0001-macos-signing-and-distribution.md). |
| D12 | Automatic update checks | **Approved** | Ask on first launch. Disclose network activity. Changeable in Settings at any time. |
| D13 | Annotation source of truth | **Approved** | The saved PDF is the source of truth for annotations. SQLite holds only drafts, indexes and metadata. |
| D14 | Accessible UI primitives | **Open (deferred to Phase 0.5)** | Evaluate Radix UI and React Aria during design. Do not adopt either until the design is approved. |
| D15 | Documentation and roadmap updates | **Approved** | Documentation-only changes: Phase 0.5, ADRs, roadmap corrections and missing module specs. No application code. |
| D16 | Copyright holder | **Approved with conditions** | Individually owned, not company-owned. Legal name is a placeholder `[LEGAL NAME TO BE CONFIRMED]` until the owner provides it. See [ADR 0002](0002-individual-copyright-ownership.md). |

## Details

### D1 — Technical spikes before design approval
- **Decision:** Rejected. No application code, spike code or functional prototype before complete UI/UX design approval.
- **Allowed:** documentation, desk research, architecture analysis, and non-functional visual mockups.
- **Consequence:** Technical validation that needs code (PDFium packaging, WebKit performance, Tesseract builds, minimum Windows 11 build, minimum macOS version) moves to the start of Phase 1 as "Phase 1A — Technical validation", after design approval. Until then those items stay marked "to be verified".

### D2 — JavaScript only
- **Decision:** JavaScript (ES2022+). TypeScript must not be introduced anywhere in the project.
- **Conditions:** JSDoc type annotations on public functions and IPC contracts; type-checking via `checkJs` (the TypeScript compiler used only as a checker of `.js` files, with no `.ts` files); runtime schema validation for every frontend-to-native call. The schema library is chosen in Phase 1 and needs a licence review.

### D3 — Remove pdf-lib, add qpdf
- **Decision:** pdf-lib is removed from the core architecture. qpdf (Apache-2.0) handles merge/split structure, linearization, encryption/decryption, repair and structural validation. PDFium handles content.
- **Condition:** qpdf must be built without the LGPL GnuTLS crypto provider.

### D4 — PDFium sidecar
- **Decision:** PDFium via `pdfium-render`, non-XFA build, in a separate helper process with a versioned request/response protocol, a work queue, timeouts and automatic restart.

### D5 — Bengali shaping
- **Decision:** rustybuzz is approved for shaping inserted text (text boxes, watermarks, headers/footers, page numbers, form values where applicable).

### D6 — OCR
- **Decision:** Tesseract command-line tool bundled as a sidecar. Ship `eng` and `ben` models first. Other languages later as optional, checksum-verified downloads.

### D7 — Office conversion
- **Decision:** Detect a user-installed LibreOffice. Offer conversion only if found. Never bundle LibreOffice in 1.0.

### D8 — Scope of advanced editing and signatures
- **Decision:** Post-1.0: editing existing text objects, digital signature creation. In 1.0: signature verification and visual signature annotations that are labelled as not being digital signatures.

### D9 — Platforms
- **Windows:** Windows 11 x64 is the initial and only promised Windows target. Windows 10 is not promised. The minimum Windows 11 build is documented after technical validation (Phase 1A). Windows ARM64 is evaluated separately and its decision is documented before implementation.
- **macOS (open):** See "Remaining open items" below. Research so far:
  - PDF.js 6.x (current line) requires Safari 18 or later. In a Tauri app the system WebKit is used, so the technical floor is a macOS version that can run WebKit/Safari 18, which is macOS 13 Ventura or later with Safari 18 installed.
  - Apple announced that macOS 26 Tahoe is the last release supporting Intel Macs.
  - Recommendation for owner confirmation: support Apple Silicon first; treat Intel as best-effort or drop it; set the minimum to an Apple-supported macOS release that still receives security updates at the time of the first public release. Final numbers are set in Phase 1A.

### D10 — Windows code signing
- **Decision:** Explore SignPath Foundation (free for qualifying open-source projects). SignPath requires an already-released version, OSI-licensed components, CI builds, MFA, manual release approval and a published code-signing policy.
- **Condition:** No paid certificate or service may be purchased or committed to without a confirmed quotation and explicit owner approval.

### D11 — Apple Developer Program
- **Decision:** Do not enrol in or purchase the Apple Developer Program.
- **Conditions:** macOS stays a supported development and build target; distribution is direct download with ad-hoc signing; Gatekeeper warnings, manual installation steps and the limitations of ad-hoc signed releases must be documented; documentation must never claim that macOS releases are notarized or verified by Apple; macOS support must not be removed because of this decision. See [ADR 0001](0001-macos-signing-and-distribution.md).

### D12 — Update checks
- **Decision:** First launch asks whether to enable automatic update checks. The prompt discloses what is contacted (GitHub Releases) and what is sent. The setting can be changed later. Manual "Check for updates" always works.

### D13 — Annotations
- **Decision:** The saved PDF is the source of truth for saved annotations. SQLite may hold unsaved drafts, search indexes and metadata.

### D14 — Accessible UI primitives
- **Decision:** Deferred. Phase 0.5 must present Radix UI and React Aria with accessibility coverage, licence, JavaScript compatibility and design implications. No dependency is adopted before design approval.

### D15 — Documentation updates
- **Decision:** Approved as documentation-only work. Delivered on a review branch; nothing merges to `main` without owner review.

### D16 — Copyright holder
- **Decision:** Individual ownership. Placeholder `[LEGAL NAME TO BE CONFIRMED]` is used in `LICENSE` and notices until the owner supplies the exact legal name. No name may be invented or assumed. See [ADR 0002](0002-individual-copyright-ownership.md).

## Remaining open items (need owner confirmation)

| # | Item | Needed before |
|---|---|---|
| O1 | Exact legal name for `LICENSE` and notices | First public release (and before merging a final LICENSE) |
| O2 | macOS minimum version, and whether Intel Macs are supported | Phase 1A |
| O3 | Minimum Windows 11 build | Phase 1A (after validation) |
| O4 | Windows ARM64 timing | Before ARM64 implementation |
| O5 | Windows signing for releases made before SignPath approval (SignPath requires a prior release): ship the first release unsigned with documented SmartScreen warnings, or wait? | First public Windows release |
| O6 | Radix UI vs React Aria (D14) | End of Phase 0.5 |
| O7 | Mockup format and tool for Phase 0.5 deliverables | Start of Phase 0.5 mockups |
| O8 | Accessibility target (proposed: WCAG 2.2 AA for application UI) | Design system approval |
| O9 | Contributor terms (DCO or CLA) | Accepting outside contributions |
| O10 | Confirmation of the proposed 1.0 scope in `ROADMAP.md` | Design system approval |
