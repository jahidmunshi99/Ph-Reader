# PhReader --- Feature Inventory

## Status Definitions

-   Planned: specified, not implemented.
-   In Progress: implementation underway.
-   Implemented: code exists, not yet fully verified.
-   Testing: undergoing verification.
-   Verified: tests and manual checks passed for documented scope.
-   Documented: documentation is complete.
-   Released: included in a published release.

Do not mark a feature complete based on UI appearance alone.

Items marked **(post-1.0)** are outside the proposed 1.0 scope (see
`ROADMAP.md` and `docs/decisions/0000-phase-0-decision-record.md`).

## Reader

-   [ ] Open local PDF (Testing)
-   [ ] Multiple document tabs (Testing)
-   [ ] Drag and drop (Testing)
-   [ ] Recent documents (Testing)
-   [ ] Stars for files (Testing)
-   [ ] Page navigation and page number input (Testing)
-   [ ] Single-page, continuous, and facing-page modes (Testing)
-   [ ] Zoom, fit width, fit page (Testing)
-   [ ] Full screen and presentation mode
-   [ ] Rotate view (Testing)
-   [ ] Thumbnails (Testing)
-   [ ] Bookmarks and outline (Testing; the outline of the file only)
-   [ ] Find text and navigate results (Testing)
-   [ ] Links and attachment listing (Testing)
-   [ ] Metadata and document properties (Testing; title, author, subject
    and keywords can be changed in a new file)
-   [ ] Print and print preview, with settings to start with (Testing; not
    tried on paper. On a Mac the
    print window of the system has printer, copies and sides)

## Editing

-   [ ] Add text (Testing; Western letters, three fonts; until the file is
    closed it can be changed)
-   [ ] Add shaped Bengali text **(post-1.0)**
-   [ ] Change words that a page already has (Testing; line by line,
    Western letters; not in scans, sideways text and some fonts)
-   [ ] Insert and resize new images (Testing)
-   [ ] Replace, crop, and remove images that a file already has
-   [ ] Select and manipulate supported objects
-   [ ] Shapes (Testing) and freehand drawing (in Review only)
-   [ ] Overlays that only cover, with a warning (Testing)
-   [ ] Undo and redo (Testing; for marks, comments, new objects and pages)
-   [ ] Save and Save As (Testing; for marks, comments and new objects)
-   [ ] Autosave and recovery (Testing; not for files with a password and
    not for marks for redaction)
-   [ ] Explicit warnings for unsupported edits

## Annotation

-   [ ] Highlight, underline, strikethrough (Testing)
-   [ ] Sticky notes and comments (Testing)
-   [ ] Freehand drawing and shapes (Testing)
-   [ ] Text boxes (Testing; Western letters only)
-   [ ] Stamps (Testing)
-   [ ] Comment list and filtering (Testing)
-   [ ] Annotation import/export where supported
-   [ ] Flatten annotations with confirmation

## Page Management

-   [ ] Insert blank pages (Testing)
-   [ ] Insert pages from another PDF (Testing)
-   [ ] Delete, extract, replace (Testing)
-   [ ] Duplicate pages (Testing)
-   [ ] Reorder pages (Testing)
-   [ ] Rotate pages (Testing)
-   [ ] Crop pages (Testing; hides, does not remove)
-   [ ] Merge and split PDFs (Testing)
-   [ ] Page numbers, headers, footers, watermarks (Testing; Western
    letters only)
-   [ ] Detect blank pages **(post-1.0)**

## Creation and Conversion

-   [ ] Create PDF from images (Testing)
-   [ ] Create PDF from text (Testing; Western letters only)
-   [ ] Create PDF from office formats through a user-installed
    LibreOffice, which is not bundled (Testing)
-   [ ] Export pages to images (Testing; PNG and JPEG)
-   [ ] Extract text and images (Testing)
-   [ ] Batch conversion **(post-1.0)**
-   [ ] Document fidelity report **(post-1.0)**

## OCR

-   [ ] OCR full document and selected pages (Testing)
-   [ ] English language data (Testing)
-   [ ] Bengali language data (Testing)
-   [ ] Multilingual OCR (Testing; English and Bengali together)
-   [ ] Searchable PDF output (Testing)
-   [ ] Plain text output (Testing)
-   [ ] OCR confidence for each page (Testing)
-   [ ] Correcting recognized words **(post-1.0)**
-   [ ] More languages **(post-1.0)**
-   [ ] Offline processing (Testing)

## Security and Signatures

-   [ ] Password-protected PDF handling (Testing; opening, setting,
    changing and removing)
-   [ ] Encryption and permission inspection (Testing)
-   [ ] Digital signature creation **(post-1.0)**
-   [ ] Visual signature, labelled as not a digital signature (Testing)
-   [ ] Signature verification and trust reporting (Testing; revocation is
    not checked)
-   [ ] Comparing a signed version with the file as it is now (Testing)
-   [ ] Signature invalidation warnings (Testing; when saving)
-   [ ] True content redaction (Testing)
-   [ ] Metadata sanitization (Testing; as a part of redaction)
-   [ ] Suspicious action/link warnings
-   [ ] Attachment inspection

## Forms

-   [ ] Fill supported forms (Testing; Western letters only)
-   [ ] Text fields, checkboxes, radio buttons, lists (Testing)
-   [ ] Save and print completed forms (Testing)
-   [ ] Import/export form data (FDF, XFDF) **(post-1.0)**
-   [ ] Create supported form fields **(post-1.0)**
-   [ ] XFA forms **(post-1.0; reported as unsupported in 1.0)** (the
    notice is in Testing)

## Productivity

-   [ ] Document comparison **(post-1.0)**
-   [ ] Batch processing queue
-   [ ] Basic optimization with qpdf (Testing); advanced compression **(post-1.0)**
-   [ ] Collections, favorites, and tags **(post-1.0)**
-   [ ] Reading progress
-   [ ] Version snapshots **(post-1.0)**
-   [ ] Restore previous working version **(post-1.0)**

## Platform and Operations

-   [ ] Windows 11 x64 installer (NSIS per-user) (Testing; unsigned test
    builds only)
-   [ ] macOS ad-hoc signed DMG/ZIP with documented manual install
    (Testing; test builds only)
-   [ ] Main window with menus, tabs, workspaces and command palette
    (Testing)
-   [ ] Keyboard shortcuts (Testing; list in Settings)
-   [ ] Settings page and local error log (Testing; every section has
    its settings)
-   [ ] Light, dark, and system theme (Testing)
-   [ ] English interface with all text in language files (Testing)
-   [ ] Bengali interface **(post-1.0)**
-   [ ] GitHub Releases (Testing; a workflow makes a draft)
-   [ ] Signed update artifacts (Testing; not used in a release yet)
-   [ ] First-launch consent for automatic update checks (Testing; on the
    welcome card, never ticked in advance)
-   [ ] Continue a recent file at the page where it was left (Testing)
-   [ ] Update verification and failure recovery (Testing)
-   [ ] Dependency license inventory (Testing; checked for every pull
    request, full texts in the app)
-   [ ] Automated CI and release tests (In Progress; CI works, release
    tests are Planned)

## Feature Record Template

For each feature, record: - Owner/module - Status - User workflow -
Supported PDF types - Known limitations - Tests - Documentation links -
Release version
