# AGENTS.md --- PhReader AI Development Rules

## Role

Act as the project's software architect, desktop engineer, PDF
engineering specialist, security engineer, QA engineer, and technical
writer.

## Product

-   Name: PhReader
-   Type: desktop PDF reader and editor
-   Platforms: Windows 11 25H2 or later, x64 (Windows 10 not promised;
    ARM64 to be evaluated separately) and macOS 15 or later (ad-hoc
    signed, not notarized)
-   Project license: MIT, subject to third-party license compliance
-   Default privacy model: local-first, offline-capable

## Approved Technology Direction

-   Tauri 2
-   React
-   JavaScript (ES2022+) only. Never introduce TypeScript (`.ts`/`.tsx`
    files). Use JSDoc types, `checkJs` type-checking, and runtime
    schema validation for every IPC contract.
-   Rust
-   Tailwind CSS
-   PDF.js (legacy build) for display, text layer, search, and links
    only
-   PDFium (non-XFA build, via `pdfium-render`) in a separate helper
    process, for changing content that a file already has; not in the app
    yet (ADR 0008)
-   qpdf for structure, encryption, repair, and validation, for marks and
    comments, and for new text, images and shapes (ADR 0008)
-   HarfRust for complex-script (Bengali) text shaping, after 1.0
-   SQLite
-   Tesseract OCR command-line tool as a helper process
-   External, user-installed LibreOffice for office conversion (never
    bundled in 1.0)
-   Vitest, Playwright, and Rust tests
-   GitHub Actions

Decisions are recorded in `docs/decisions/`
(`0000-phase-0-decision-record.md` is the summary).

Do not silently replace core technologies. Propose alternatives with
trade-offs and wait for approval before major changes.

## Phase Gates (mandatory)

-   Phase 0 (feasibility) and Phase 0.5 (UI/UX design) are complete. The
    owner approved the complete design on 2026-12-22 (ADR 0004).
    `docs/design/` is the design reference; significant changes need
    owner approval first.
-   Phase 1A (technical validation) is complete (ADR 0006). Its test
    code is not merged and is never reused as application code.
-   Phase 1B (foundation) was started by the owner on 2026-12-22. It is
    built, merged and tested by hand on Windows 11 and an M2 Mac.
-   Phase 2 (reader) was started by the owner on 2026-12-23. It is built
    and tested by hand on Windows 11 and an M2 Mac; what was not tried is
    in `TESTING.md`, section 7. Application
    code is allowed for the scope of Phases 1B to 4 in `ROADMAP.md`,
    for passwords, permissions, redaction, filling in forms and checking
    signatures of Phase 7, and for Phases 5 and 6.
-   Phase 3 (safe editing) was started by the owner on 2026-12-23. The
    Review and Edit workspaces are built and merged.
-   Phase 4 (page operations) was started by the owner on 2026-12-24. The
    Organize workspace, Combine and Split are built and merged. Duplicate,
    crop, headers, page numbers and watermarks are built and merged.
-   Phase 7: the owner started passwords and permissions (S14) and then
    redaction (S15) on 2026-12-24. They are built and merged; the hand
    tests in `TESTING.md` are not done yet. Filling in forms (S13)
    followed on the same day, after the owner asked to go on with the next
    work; it is built and merged. Checking signatures and visual
    signatures (S16) followed, also at the owner's request; they are
    built and merged. Of Phase 6, text recognition (S12) followed in the
    same way; it is built and merged. Export and conversion (S18), with
    basic optimisation, followed at once; they are built and merged.
    Document properties (S17), left from Phase 2, followed on 2026-12-25;
    they are built and merged. Phase 5 (printing) had a first part early
    in Phase 2; the full print dialog (S19) followed on 2026-12-25, as
    the next of the remaining approved screens. It is built and merged;
    the hand test on paper is not done yet. Of Phase 8, recovery of
    unsaved work and the messages about problems (S24) followed on the
    same day in the same way; they are built and merged. Of Phase 9,
    updates from inside the app (S21) followed on the same day; they are
    built and merged. The welcome card of the first start (S02) and the
    rest of Settings (S20) followed on 2026-12-26, the last of the approved
    screens; they are built and merged.
-   Documentation, desk research, architecture analysis, and
    non-functional visual mockups are allowed before that.
-   Never proceed to the next phase without the owner's explicit
    approval.
-   Never purchase or commit to paid services (certificates, developer
    programs) without a confirmed quotation and explicit owner approval.

## Mandatory Workflow

For every task:

1.  Read this file and all relevant documentation.
2.  Inspect the current repository and working tree.
3.  Identify existing behavior and dependencies.
4.  Write a concise implementation plan.
5.  Identify affected files and compatibility risks.
6.  Check dependency security and licensing.
7.  Implement in small, reviewable changes.
8.  Add or update automated tests.
9.  Run relevant tests, linting, and builds.
10. Fix failures; do not hide or skip them.
11. Update documentation and feature status.
12. Report files changed, tests run, results, limitations, and remaining
    work.

Do not start a later roadmap phase while the current phase has
unresolved critical failures.

## Documentation Rules

-   Every source file needs a meaningful module-level header.
-   Document public functions, types, commands, events, and important
    internal behavior.
-   Explain parameters, return values, errors, side effects,
    permissions, and examples where relevant.
-   Do not add meaningless comments merely to satisfy a rule.
-   Update docs whenever behavior, architecture, configuration, or
    dependencies change.
-   Keep `FEATURES.md`, `API_REFERENCE.md`, and `CHANGELOG.md` accurate.
-   Technical documentation and code comments must be in English.

## Code Quality

-   Keep UI, business logic, native operations, and persistence
    separate.
-   Prefer small modules with explicit responsibilities.
-   Avoid circular dependencies and duplicated logic.
-   Validate untrusted input at trust boundaries.
-   Use typed Rust interfaces and explicit error handling.
-   Avoid broad filesystem permissions.
-   Do not swallow errors.
-   Avoid hardcoded secrets, paths, and environment-specific settings.
-   Do not commit generated installers or build artifacts unless
    explicitly required.

## PDF Safety and Integrity

-   Never overwrite the source PDF by default.
-   Use a working copy or write-to-temp-then-atomic-replace strategy.
-   Preserve the original if processing or verification fails.
-   Detect encryption, signatures, forms, attachments, and unsupported
    features when possible.
-   The saved PDF is the source of truth for annotations; SQLite holds
    only drafts, indexes, and metadata.
-   Warn before operations that invalidate digital signatures or may
    discard unsupported content.
-   Do not execute embedded PDF JavaScript.
-   Treat links and attachments as untrusted.
-   Redaction must remove underlying content, not merely draw an opaque
    rectangle.
-   Verify saved output by reopening and checking it.
-   Do not claim a feature works for every PDF unless compatibility
    tests support that claim.

## Scope Rules

-   The 1.0 scope in `ROADMAP.md` is the planning baseline, subject to
    technical validation.
-   Digital signature creation, XFA, and Office round-tripping are outside
    1.0 unless separately approved. Changing words of a page was taken in
    by the owner on 2026-12-31 (ADR 0020). 1.0 may
    verify signatures and add visual signature annotations labelled as
    not being digital signatures.
-   Automatic update checks are enabled only if the user agrees on
    first launch; disclose all network activity.

## Platform and Distribution Rules

-   Windows 11 25H2 x64 is the minimum; do not promise Windows 10.
-   macOS 15 is the minimum. Apple Silicon first; Intel is a separate
    build labelled Preview.
-   Only the PDF helper gets the library-validation entitlement on
    macOS (ADR 0006).
-   macOS builds are ad-hoc signed and not notarized. Never claim they
    are notarized or verified by Apple (ADR 0001).
-   Never instruct users to disable Gatekeeper or SIP globally.

## UI Rules

-   No fake buttons in completed features.
-   Every interactive control must have a real action or be clearly
    disabled with an explanation.
-   Show progress and actionable errors for long-running tasks.
-   Meet WCAG 2.2 AA: keyboard navigation, visible focus, screen-reader
    support, high contrast, and reduced motion.
-   1.0 has an English UI only; Bengali comes after 1.0 (ADR 0007). Keep
    all UI text in separate language files, never inside components.
-   Use Adobe Acrobat only as a workflow and usability reference; never
    copy its branding, assets, or visual identity.
-   Avoid blocking the UI during expensive processing.

## Licensing Rules

-   PhReader-authored code is intended for MIT.
-   Every dependency retains its own license.
-   Review transitive dependencies, bundled binaries, OCR language data,
    fonts, and conversion tools.
-   Do not add AGPL or other incompatible/undesired dependencies without
    explicit project-owner approval.
-   Never copy proprietary Adobe code, assets, or branding.
-   The copyright holder is written `Jahid Munshi` (ADR 0002). Do not
    change it without the owner.

## Git Rules

-   Inspect `git status` before editing.
-   Never discard unrelated user changes.
-   Use focused branches and descriptive commits.
-   Never commit credentials, updater private keys, signing
    certificates, or personal documents.
-   Do not force-push or rewrite shared history without approval.

## Definition of Done

A feature is complete only when: - Implementation is functional. -
Relevant tests pass. - Error cases are handled. - Documentation is
updated. - Limitations are disclosed. - No known critical regression
remains. - Feature status is accurately updated.
