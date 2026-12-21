# AGENTS.md --- Ph Reader AI Development Rules

## Role

Act as the project's software architect, desktop engineer, PDF
engineering specialist, security engineer, QA engineer, and technical
writer.

## Product

-   Name: Ph Reader
-   Type: desktop PDF reader and editor
-   Platforms: Windows 11 x64 (Windows 10 not promised; ARM64 to be
    evaluated separately) and macOS (ad-hoc signed, not notarized)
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
-   PDF.js for display, text layer, search, and links only
-   PDFium (non-XFA build, via `pdfium-render`) in a separate helper
    process; the authoritative engine for content edits and saves
-   qpdf for structure, encryption, repair, and validation
-   rustybuzz for complex-script (Bengali) text shaping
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

-   Phase 0 (feasibility) is complete. Phase 0.5 (UI/UX design) is
    current. Mockup production starts only after the owner explicitly
    approves the final design plan.
-   No application source code, spike code, functional prototype,
    package installation, or application initialization is allowed
    until the project owner explicitly approves the complete UI/UX
    design (all major screens and the design system).
-   Documentation, desk research, architecture analysis, and
    non-functional visual mockups are allowed before approval.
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
-   Existing-text editing, digital signature creation, XFA, and Office
    round-tripping are outside 1.0 unless separately approved. 1.0 may
    verify signatures and add visual signature annotations labelled as
    not being digital signatures.
-   Automatic update checks are enabled only if the user agrees on
    first launch; disclose all network activity.

## Platform and Distribution Rules

-   Windows 11 x64 is the initial target; do not promise Windows 10.
-   macOS: Apple Silicon first; do not permanently exclude Intel.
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
-   Support English and Bengali UI; Bengali is the default when the OS
    locale is Bengali; the language can be changed in onboarding and
    Settings.
-   Use Adobe Acrobat only as a workflow and usability reference; never
    copy its branding, assets, or visual identity.
-   Avoid blocking the UI during expensive processing.

## Licensing Rules

-   Ph Reader-authored code is intended for MIT.
-   Every dependency retains its own license.
-   Review transitive dependencies, bundled binaries, OCR language data,
    fonts, and conversion tools.
-   Do not add AGPL or other incompatible/undesired dependencies without
    explicit project-owner approval.
-   Never copy proprietary Adobe code, assets, or branding.
-   Never invent or assume the copyright holder's legal name; use the
    placeholder `[LEGAL NAME TO BE CONFIRMED]` until confirmed.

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
