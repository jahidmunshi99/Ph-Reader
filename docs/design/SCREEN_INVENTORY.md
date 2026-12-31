# Screen inventory

- **Status:** approved by the owner on 2026-12-22 ([decision 0004](../decisions/0004-final-design-approval.md)). The blue accent was approved the same day.

| ID | Screen | Chosen alternative |
|---|---|---|
| S01 | [Main window](SCREENS/S01-main-window.md) | A, in the hybrid shell |
| S02 | [First run](SCREENS/S02-first-run.md) | 2, one welcome card |
| S03 | [Home](SCREENS/S03-home.md) | B |
| S04 | [Reader](SCREENS/S04-reader.md) | C |
| S05 | [Navigation](SCREENS/S05-navigation.md) | C |
| S06 | [Commands](SCREENS/S06-commands.md) | C, with a full menu bar |
| S07 | [Comments](SCREENS/S07-comments.md) | 3, review stream |
| S08 | [Editing](SCREENS/S08-editing.md) | 1, toolbar; the inspector was [removed](changes/2026-12-24-edit-toolbar/README.md) |
| S09 | [Organize pages](SCREENS/S09-pages.md) | 1, thumbnail pane |
| S10 | [Combine and split](SCREENS/S10-combine-split.md) | 1, dialogs |
| S11 | [Search](SCREENS/S11-search.md) | 2, right panel |
| S12 | [Text recognition (OCR)](SCREENS/S12-ocr.md) | 1, dialog |
| S13 | [Forms](SCREENS/S13-forms.md) | 1, field list on the right |
| S14 | [Password and protection](SCREENS/S14-password.md) | 1, dialog |
| S15 | [Redaction](SCREENS/S15-redaction.md) | 1, marks list on the right |
| S16 | [Signatures](SCREENS/S16-signatures.md) | 3, inspector tab |
| S17 | [Document properties](SCREENS/S17-properties.md) | 2, side panel |
| S18 | [Export and convert](SCREENS/S18-export.md) | 1, dialogs |
| S19 | [Print](SCREENS/S19-print.md) | 1, classic dialog |
| S20 | [Settings](SCREENS/S20-settings.md) | 2, page with search |
| S21 | [Updates](SCREENS/S21-updates.md) | 1, dialogs |
| S22 | [Help, about and licences](SCREENS/S22-help.md) | 1, Help menu and windows |
| S23 | [Jobs](SCREENS/S23-jobs.md) | 3, right panel |
| S24 | [Problems and recovery](SCREENS/S24-problems.md) | 2, banners first |

What each screen must cover, the 18 workflows and what is left for after 1.0 are in the [Phase 0.5 inventory](../phase-0.5/SCREEN_INVENTORY.md). All alternatives that were shown stay in [`docs/phase-0.5/mockups/`](../phase-0.5/mockups/).

## Built so far (2026-12-26)

| ID | Built | Not yet |
|---|---|---|
| S01, S06 | Title bar, menus, rail, document tabs, command palette | |
| S03 | Page, tools, recent files as cards or list, opening | Badge for scanned files |
| S02 | The whole card without the language, because 1.0 has only one | |
| S04 | Pages, toolbar, focus column, progress line, go to page | Full screen reading |
| S05 | Navigator, attachments, layers | Own bookmarks |
| S07 | Tools, marks, floating toolbar, comments with answers, filters and order, read-only annotations | |
| S08 | Words of the page, new text, images, shapes and overlays, look, place and order in the toolbar | Images that a file already has |
| S09 | Thumbnail pane, moving, turning, deleting, inserting, replacing, extracting, duplicate, crop, header and footer, page numbers, watermark, menu on a page | |
| S10 | Combine and split dialogs | |
| S11 | Search in one or all open documents and in comments | |
| S12 | Recognizing text on scans, languages, quality, results by page | |
| S13 | Filling in, list of fields, clearing, saving | |
| S14 | Asking for the password of a file, security properties, setting, changing and removing a password, permissions | |
| S15 | Marking words, areas and search results, the new file, its report, removing comments, properties and hidden content | |
| S16 | Checking signatures, a signature as a picture | |
| S17 | Description with editing, file, security, fonts, what is in the file, copying all properties | |
| S18 | Export of images and text, PDF from images, text and office files, smaller copies | |
| S19 | The whole dialog; on macOS printer, copies and sides are in the print window of the system | |
| S20 | All sections but Language, because 1.0 has only one | Space for previews |
| S21 | All dialogs, the message about a new version, the mark on Settings, the row in the Help menu | |
| S22 | Help (F1), about, licences, shortcut list and privacy (in Settings) | |
| S23 | Running and finished jobs, with Open and Show in folder | More than one job of a kind at a time |
| S24 | Banners for settings, native problems and XFA forms, files that cannot be opened, crash screen, questions before saving and closing, failed saving, unsaved work on Home, signed files | |

## Still to draw before the parts are built

- Full screen, loading and damaged files (S04, S24).
- The smallest window for the 17 screens that only have a written rule.
- Windows wider than 1440 px and 150 % and 200 % scaling.

These follow the approved rules. If one needs a different layout, it goes to the owner first.
