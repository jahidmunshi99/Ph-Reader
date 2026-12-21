# Ph Reader — Screen and Workflow Inventory (Phase 0.5 draft)

- **Status:** Final inventory for owner approval together with the design plan. Not an approved design.
- **Scope:** Every major screen and workflow in the 1.0 planning baseline. All 24 screens receive three design alternatives, all presented as mockups (see [`UI_UX_DESIGN_PLAN.md`](UI_UX_DESIGN_PLAN.md)).
- After approval, the approved designs move to `docs/design/` (`SCREEN_INVENTORY.md`, `SCREENS/`, and the other files named in the project instructions).

## 1. Major screens (each needs ≥3 alternatives)

| ID | Screen | Type | Main content and states | Source feature areas |
|---|---|---|---|---|
| S01 | Main application window and shell | Window | Title bar, document tabs, command system, side panels, status bar. States: no document, one document, many tabs, narrow window, full screen. | All |
| S02 | First-run and onboarding | Flow (2–4 steps) | Language (English/Bengali; Bengali preselected when the OS locale is Bengali), theme, **automatic update-check consent with network disclosure (D12)**, privacy summary, optional "set as default PDF app" guidance. | Platform, Updates, Privacy |
| S03 | Home / welcome | Screen | Open file, drag-and-drop target, recent documents, quick actions, empty state, missing/moved file state. | Reader |
| S04 | PDF document reader | Workspace | Page canvas, view modes (single, continuous, facing), zoom, rotate view, page number input, full screen and presentation mode, loading/progress, password prompt, error states. | Reader |
| S05 | Navigation and thumbnail sidebar | Panel | Thumbnails, outline/bookmarks, attachments list, layers (read-only), annotations list entry point. States: no outline, 1,000+ pages, scanned document. | Reader |
| S06 | Toolbar and command system | System | How commands are organised and reached: toolbars/ribbon/menus, command palette, context menus, keyboard shortcuts, disabled-with-reason states. | All |
| S07 | Annotation and commenting | Workspace | Highlight, underline, strikethrough, sticky notes, ink, shapes, stamps; comment list with filters and replies; flatten with confirmation. | Annotation |
| S08 | PDF editing workspace | Workspace | Add text (shaped Bengali), images, shapes; select/move/resize added objects; overlay labelling; undo/redo; "editing existing text is not available in 1.0" messaging. | Editing |
| S09 | Page management (organize) | Workspace | Page grid, reorder by drag, insert blank/from file, delete, duplicate, extract, replace, rotate, crop; headers/footers, page numbers, watermarks. | Page management |
| S10 | Combine and split files | Flow | Merge multiple PDFs (order list), split by ranges/size/bookmarks, output naming, progress. | Page management |
| S11 | Search and advanced search | Panel/flow | Find bar, results list, match case/whole word, search in annotations, scanned-page "needs OCR" notice. | Reader |
| S12 | OCR | Flow + panel | Language selection (eng, ben), page range, quality vs speed, progress per page, results review with confidence, correction, searchable output. | OCR |
| S13 | Forms | Workspace | Fill AcroForm fields, field navigation, validation, save/print completed form, import/export data; "XFA not supported" state. | Forms |
| S14 | Security: password and encryption | Dialogs + panel | Open password prompt, encryption and permissions inspection, apply/remove password (qpdf), signature-invalidation warning. | Security |
| S15 | Redaction | Workspace + flow | Mark areas/text/search hits, review list, apply (new file), verification report, signature warning, "overlay is not redaction" education. | Security |
| S16 | Signatures | Panel + flow | Signature verification report (integrity, trust, validity, timestamp, changes after signing); visual signature annotation creation, clearly labelled "not a digital signature". | Security and Signatures |
| S17 | Document properties and metadata | Dialog/panel | Title, author, subject, keywords, producer, PDF version, page size, fonts, encryption, capabilities detected, metadata sanitisation. | Reader, Security |
| S18 | Export and conversion | Flow | Export pages to images, extract text/images, create PDF from images/text, office conversion via installed LibreOffice (detected / not detected states), basic optimisation (qpdf). | Creation and Conversion |
| S19 | Print and print preview | Dialog | Printer, page range, scaling, orientation, annotations on/off, preview, progress. | Reader |
| S20 | Settings and preferences | Screen | General, appearance (theme, density), language, reading defaults, editing defaults, OCR languages, **privacy and network activity**, storage/cache/history, shortcuts, advanced. | Platform |
| S21 | Update management | Panel/dialogs | Check now, auto-check toggle, release notes, download progress, signature verification result, restart to install, failure and recovery, history. macOS "not notarized" note where relevant. | Updates |
| S22 | Help, about and licences | Screen | Help topics, keyboard shortcut reference, about (version, platform, build, signing status), **open-source licences screen**, MIT licence, privacy statement, report a problem. | Help |
| S23 | Background tasks and notifications | Panel + toasts | Job list (OCR, export, optimisation, merge), progress, cancel, completion, errors with actions. | Productivity |
| S24 | Errors, warnings and recovery | Dialog set | Save failed, disk full, file locked, unsupported feature, signature will be invalidated, crash recovery ("restore unsaved work"), helper-process restarted. | Integrity |

## 2. Supporting surfaces (designed with their parent screen, also need alternatives where they differ)

- File open/save dialogs (native OS dialogs — not redesigned; only pre/post states designed).
- Context menus (page, text selection, annotation, thumbnail).
- Tooltips, keyboard focus rings, drag-and-drop indicators.
- Status bar content (page x of y, zoom, mode, background job indicator).
- Unsaved-changes indicator and close-tab confirmation.

## 3. Core workflows to walk through in every design direction

| ID | Workflow | Screens |
|---|---|---|
| W01 | First launch → consent → open first PDF | S02, S03, S04 |
| W02 | Open a password-protected PDF | S03, S14, S04 |
| W03 | Read, navigate by outline, jump to page, change view mode | S04, S05 |
| W04 | Search, go through results, search a scanned page (prompt to OCR) | S11, S12 |
| W05 | Highlight text, add a comment, reply, save a copy | S07, S24 |
| W06 | Add Bengali text box and an image, undo/redo, save | S08 |
| W07 | Reorder, rotate, delete pages; add page numbers | S09 |
| W08 | Combine three files; split one by ranges | S10, S23 |
| W09 | OCR a scanned Bengali document and review low-confidence words | S12, S23 |
| W10 | Fill a form and print it | S13, S19 |
| W11 | Encrypt with a password; remove a password | S14 |
| W12 | Redact a name everywhere and verify | S15, S11 |
| W13 | Check a signed PDF; add a visual signature and see the warning | S16, S24 |
| W14 | Export pages to PNG; convert DOCX with and without LibreOffice installed | S18 |
| W15 | Change language to Bengali, theme to dark, turn off update checks | S20 |
| W16 | Update available → review notes → install → restart; update verification fails | S21, S24 |
| W17 | App restarts after a crash → restore unsaved work | S24 |
| W18 | View open-source licences and version information | S22 |

## 4. Out of scope for Phase 0.5 designs (post-1.0)

Existing-text editing, digital signature creation, form field designer, document comparison, collections/favorites/tags, version snapshots, batch-queue management UI beyond S23, advanced compression, XFA. Designs should leave room for these without designing them now.
