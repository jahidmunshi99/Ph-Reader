# PhReader --- Testing Strategy

## 1. Goals

Verify functionality, document integrity, platform compatibility,
performance, accessibility, and security.

## 1a. What Runs Today (2026-12-23)

| Layer | Where | Covers |
|---|---|---|
| Unit | `src/**/*.test.js(x)`, `scripts/` | Commands, shortcuts, macOS menu, palette, native answers, settings, crash screen, licences |
| Browser, with axe | `tests/e2e/` | Main window, Settings and design parts, in Chromium and WebKit |
| Rust | in `src-tauri/src/` | Settings, damaged and newer databases, two copies at once, log, permissions |
| Marks and saving | `src-tauri/tests/marks.rs`, with the real helper program | Every kind of mark, new objects and pictures on shared and turned pages, marks of other programs, protected, signed, changed and read-only files; a failure leaves the file as it was |
| Words of a page | `src-tauri/tests/words.rs`, with the real helper program; `src/services/marks/old-words.test.js`; `tests/e2e/edit-words.spec.js` | Old letters are gone from the new file and the rest of the page is as before; the font of the file and a similar one; scans, words that cannot be taken out and scripts that cannot be written; undo, saving, keyboard |
| Pages and new files | `src-tauri/tests/pages.rs`, with the real helper program | Moving, turning, removing, adding, copying and cropping pages, with marks and bookmarks; headers, numbers and watermarks added, changed and removed; combining, splitting by parts and by size; protected files; nothing is replaced |
| Forms | `src-tauri/tests/forms.rs`, with the real helper program | Every kind of field, what it holds and how it looks; turned fields, several places of one field, protected files, pages that were moved, copied or taken into new files; a field that is not there |
| Passwords | `src-tauri/tests/protection.rs`, with the real helper program | Setting, changing and removing; permissions and who may change them; old encryption; wishes that would not protect |
| Redaction | `src-tauri/tests/redaction.rs`, with the real helper program | Looks through the whole uncompressed new file for removed letters and pixels: all ways to write text, pictures with masks, shapes, form fields, texts for screen readers, hidden layers; pages that must become pictures; protected and rearranged files |
| Signatures | `src-tauri/src/helper/signatures/tests.rs` and `src-tauri/tests/signatures.rs` | Files signed by another program: RSA, PSS, ECDSA, time stamps, several signatures, certification, a password; changed bytes, left out bytes, other purposes, expired certificates, later comments and content |
| Text recognition | `src-tauri/tests/recognition.rs`, with the real programs | Shaded, skew and grainy scans in English and Bengali with at most 10 and 20 wrong signs; an empty page; a page that takes too long; unseen text on a page, also in a protected file; wrong wishes |
| Export and conversion | `src-tauri/tests/conversion.rs`, with the real helper program and, where it is installed, the real LibreOffice; `src/services/export/exports.test.js`; `tests/e2e/export.spec.js` | New documents from images and words; smaller copies that look the same; names and folders; an office file whose link must not be loaded, one that is stopped and one that is broken. CI installs LibreOffice on Windows and Apple Silicon and sets `PH_OFFICE_TESTS`, so that these tests cannot be left out there |
| Printing | `src-tauri/tests/printing.rs` on Windows with "Microsoft Print to PDF"; `src-tauri/src/printing/`; `src/services/print/print.test.js`; `tests/e2e/print.spec.js` | A real job with upright and turned sheets on A4 and A5, one that is stopped; what the printer gets for every choice; no printer, one that fails; the paper of the macOS print window. CI sets `PH_PRINT_TESTS`, so that the real job cannot be left out there |
| Real app | `.github/workflows/ci.yml` | Starts on Windows and macOS and draws three documents; four files opened at once on Windows share one window; also with a damaged database; menu keys and the print window on Windows |
| Properties | `src-tauri/tests/properties.rs`, with the real helper program; `src/services/pdf/packet.test.js`; `tests/e2e/properties.spec.js` | Fonts and their kinds; a description changed in both places, removed, and in protected files; the rest of the packet stays; the panel, its words, copying and saving |
| Recovery | `src-tauri/tests/recovery.rs`; `src/services/recovery/work.test.js`; `tests/e2e/recovery.spec.js` | Work of a copy that is gone and of one that still runs; added pictures and pages; damaged and later work; a file that was changed since; protected files and the switch; what is left after saving, undoing and giving up; a failed saving and a full disk |
| Updates | `src-tauri/tests/updates.rs` with a server on this computer; `scripts/make-update.test.js`; `tests/e2e/updates.spec.js` | A changed file, another key, another version number, files that do not belong together, no answer, a download that breaks off or is stopped; no check without agreement; every dialog; unsaved changes before the restart. On Windows and Macs CI lets a test build of version 0.0.1 update itself to the new build (`scripts/try-update.js`), with a key made for that run |
| Compatibility | `tests/e2e/corpus.spec.js` | The kinds of PDF in `docs/modules/reader/overview.md` |

## 2. Test Layers

### Unit

-   Utility functions.
-   Page and document models.
-   Validation.
-   State transitions.
-   Database repositories.
-   Error mapping.

### Component

-   Reader toolbar.
-   Page navigation.
-   Thumbnail panel.
-   Annotation tools.
-   Dialogs and settings.
-   Keyboard interactions.

### Integration

-   React-to-Tauri command contracts.
-   PDF engine adapters.
-   Database migrations.
-   Save and recovery.
-   OCR pipeline.
-   Update metadata handling.

### End-to-End

-   Open PDF.
-   Navigate and search.
-   Annotate and save a copy.
-   Reopen saved output.
-   Merge and split documents.
-   Print workflow.
-   Update workflow in a controlled test environment.

### Native

-   Rust unit and integration tests.
-   Filesystem permissions.
-   Atomic save behavior.
-   Process cancellation.
-   Resource cleanup.

## 3. PDF Test Corpus

Create synthetic or legally distributable fixtures for: - Small and
large documents. - 1,000+ page stress document. - Scanned pages. -
Searchable scans. - Password protection. - Digital signatures. -
AcroForms, and XFA samples (expected: reported as unsupported). - Embedded files. - Embedded fonts. - Tables
and complex layouts. - Unusual page dimensions and rotations. -
Annotations. - Bengali, English, and mixed Unicode. - Corrupted and
malformed documents.

Never commit private client documents or copyrighted samples without
permission.

## 4. Integrity Tests

For each destructive or save operation: - Keep the source file unchanged
by default. - Reopen the output. - Verify expected page count and
order. - Verify expected text/image/annotation results. - Check for
parser errors. - Confirm failed operations leave source intact. - Test
interrupted writes and low-disk-space behavior.

## 5. Security Tests

-   Malformed PDF handling.
-   Oversized document handling.
-   Path traversal attempts.
-   Untrusted attachment behavior.
-   External link confirmation.
-   IPC input validation.
-   Redaction extraction tests.
-   Update signature failure.
-   Permission boundary tests.
-   Helper-process crash and restart (PDFium, qpdf, Tesseract) without
    UI loss or source-file damage.

## 6. Performance Tests

Measure: - Startup time. - First-page render time. - Page navigation
latency. - Memory use on large PDFs. - Thumbnail generation. - OCR
throughput. - Batch processing responsiveness. - Save time and file
size.

Measured on 2026-12-23 on a Linux machine with 4 cores:

| What | Result |
|---|---|
| 1,500 pages, Chromium: first page | 1.0 s |
| Jump to the last page | 0.1 s |
| Search all pages | 3 to 4 s |
| 315 MB file, real app: start until the first page is drawn | 1.9 s, with 3.7 MB read |

Record machine specifications and fixture details. Do not publish
arbitrary performance promises.

## 7. Platform Matrix

Test on Windows 11 25H2 or later (x64) and macOS 15 or later on Apple
Silicon, with automatic checks on Intel (ADR 0006), clean installs, upgrades, and
uninstall/reinstall scenarios. Verify the macOS ad-hoc signature,
first-launch Gatekeeper flow, and in-app update behaviour; verify
Windows signing status. Test PDF.js rendering in both WebView2 and
WKWebView.

### Hand test of the foundation (Phase 1B)

Use the test builds that CI keeps for a pull request, on a real Mac and a
real Windows 11 PC. Write pass or fail, the system version and what
happened instead.

| No. | Do | Expected |
|---|---|---|
| 1 | Install and open the app | The Home page appears; the first-launch warning is the documented one |
| 2 | Move, resize, maximize, minimize and restore the window | It behaves like other apps; nothing is cut off at the smallest size |
| 3 | Open every menu with the mouse, then with the keyboard only | Every item can be reached; items that cannot be used now say why and do nothing |
| 4 | Press Ctrl+K (Cmd+K), type `settings`, press Enter | Settings opens |
| 5 | Choose Dark, close the app, open it again | It is still dark |
| 6 | Choose the system's theme and change the theme of the system | The app follows at once |
| 7 | Windows: turn on a contrast theme | All text and borders can be seen |
| 8 | Windows: turn on NVDA, then go through the menus, the tabs and Settings | It says the name, the kind and the state of each part |
| 9 | Close the app, fill `ph-reader.db` with other text, open the app | It opens and says that the settings were damaged |
| 10 | Turn off the network and open the app | Nothing is different |

Results:

| Date | Computer | Build | Passed | Failed | Not tested |
|---|---|---|---|---|---|
| 2026-12-23 | Windows 11 PC (exact version not told) | CI run 51145022377 | 1, 2, 4, 5, 8 | 3: Alt with the arrow keys did not move through the menus | 6, 7, 9, 10 |
| 2026-12-23 | The same Windows 11 PC | CI run 51260952127 | 3, and the logo in the title bar | none | 6, 7, 9, 10 |
| 2026-12-23 | Apple M2 Mac | CI run 51271019536 | 1, 4, 5, and resizing from 2 | none | the rest of 2, 3, 6, 9, 10 |

The owner did the tests on Windows. After the first one, Alt with an arrow
was made to work, and CI checks the menu keys in the real app on Windows
(`scripts/check-menu-keys.ps1`). At the owner's request, Claude did the
test on the owner's Mac. That build came from the pull request for opening
PDFs and contains the same foundation. The owner allowed the first launch
with Open Anyway in the system settings.

### Hand test of the reader (Phase 2)

| No. | Do | Expected |
|---|---|---|
| 1 | Open a PDF of your own with Ctrl+O (Cmd+O), and another by dropping it on the window | Both are shown, each in its tab |
| 2 | Scroll, zoom with Ctrl and the wheel or two fingers, try Fit width and the three layouts | Pages stay sharp and follow quickly |
| 3 | Open the Navigator, click a heading or a small page | The right page appears |
| 4 | Press Ctrl+F (Cmd+F), search a word, press F3 | Matches are marked and visited in order |
| 5 | Open a scanned PDF and a PDF with a password | The scan is shown; the password is asked |
| 6 | Click a web link in a PDF | The app asks, then the browser opens |
| 7 | Close the app and open it again | The files are on Home and open with a click |
| 8 | Press the print button, print two pages, once to paper or to a PDF file | The pages look like on the screen |
| 9 | Settings: switch off previews, then clear the history | Home shows no pictures, then no files |
| 10 | Windows: install, make PhReader the default app for PDF files, look at a folder with PDFs in large icons and in a list | Each file has the white page with the red book, not the logo |
| 11 | Windows, with version 0.1.0 ("Ph Reader") installed and the default app for PDF files: install the new version, then double-click a PDF | Only PhReader is in the Start menu, it opens the PDF, the icon is still the red book, Home still has the recent files |
| 12 | Windows 10: make the app the default with "Open with", "Choose another app", "Look for another app on this PC" and `ph-reader.exe`, then install the new version | PDFs have the red book icon and open with a double-click |

The owner tested the build of CI run 51265547842 on Windows 11 on
2026-12-23: all well, with three wishes (print button, more room between
the buttons, larger logo that goes to Home), which are built now.

Claude tested the build of CI run 51271019536 on the owner's MacBook Air
(M2, macOS 26.4.1) on 2026-12-23, at the owner's request:

-   Passed: opening with Cmd+O and by dropping, scrolling, zoom, the
    Navigator, search with Cmd+F, a scanned PDF, recent files, and
    printing with the button and Cmd+P (all 12 pages saved as
    a PDF file).
-   The password dialog and its Cancel button work. After the owner typed
    the password, the log showed that the file was opened; nobody
    checked the page on the screen.
-   Two faults, fixed after that build and not repeated on the Mac yet:
    the search field scrolled out of view while going through many
    matches, and the spelling suggestion of macOS lay over the results.
-   Not tested: zoom with two fingers, with Cmd and the wheel and with the
    zoom menu, Fit width, the other page layouts, printing on paper,
    printing pages of mixed sizes or on their side.
-   The app does not remember the size of its window; it opens at
    1280 x 720 again.

Numbers 8 and 10 are not tested on the owner's Windows PC yet; CI checks
that the print window opens and that the installer sets the icon. Numbers 6 and 9 were not reported
separately.

### Hand test of opening from the file manager

| # | Step | Expected |
|---|---|---|
| 1 | Windows: with PhReader open and minimized, double-click a PDF in Explorer | It opens in a new tab of the same window, which comes to the front |
| 2 | Windows: choose three PDFs in Explorer and press Enter, with PhReader closed | One window with three tabs |
| 3 | Mac: with PhReader closed, right-click a PDF in Finder, Open With > PhReader | The app starts with the PDF |
| 4 | Mac: the same with PhReader open, then drop another PDF on its icon in the Dock | Each opens in a new tab; Preview is still the default app |
| 5 | Mac: Get Info of a PDF, Open with PhReader, Change All, then double-click it | It opens in PhReader |

### Hand test of the Review workspace (Phase 3)

| No. | Do | Expected |
|---|---|---|
| 1 | Open a PDF, go to Review, choose words with the mouse, press Highlight, then Comment on other words | The words are marked; the comment is beside the page |
| 2 | Add an arrow, a stamp, a text box and a note; move and resize them; press Ctrl+Z (Cmd+Z) a few times | Each step is taken back, one by one |
| 3 | Press Ctrl+S (Cmd+S), choose Save a copy | The tab has the name of the copy; the original is as before |
| 4 | Open the copy in another program (Acrobat Reader, Edge, Preview) | All marks and comments are there and look the same |
| 5 | Comment in that program, save, open the file in PhReader | The comment is shown and can be answered |
| 6 | Change something and close the tab, then the window | PhReader asks each time |

Not done yet.

### Hand test of the Edit workspace (Phase 3)

| No. | Do | Expected |
|---|---|---|
| 1 | Go to Edit, press Add text, click on the page, write, click beside the box; change font, size and colour | The words look as chosen |
| 2 | Add a photo from a phone and a PNG with a transparent part | Both stand upright; the page is seen through the transparent part |
| 3 | Add a rectangle with a fill and an ellipse, move them, press Send back | The order changes; Ctrl+Z (Cmd+Z) takes each step back |
| 4 | Type numbers for X, Y and Width | The object is there and has that size |
| 5 | Press Overlay and drag over a line | A warning says that it is not secure |
| 5a | With Select, click a line of a letter made with Word, change a date and a name, click beside it | The new words stand where the old ones were, in the same font and colour |
| 5b | Save a copy, open it in PhReader and Acrobat Reader, search the old and the new words | Only the new ones are found; the rest of the page is as before |
| 6 | Save a copy and open it in Acrobat Reader, Edge or Preview | Everything is in the same place and looks the same |

Not done yet.

### Hand test of the Organize workspace (Phase 4)

| No. | Do | Expected |
|---|---|---|
| 1 | Open a PDF with several pages, go to Organize, drag a page to another place; move it back with Alt+Up | The large pages follow at once |
| 2 | Choose two pages with Ctrl (Cmd) and a click, press Rotate, then Delete, then Ctrl+Z (Cmd+Z) twice | Each step is taken back |
| 3 | Press Insert, From a file, choose another PDF and type a page range | These pages come after the chosen page |
| 4 | Press Ctrl+S (Cmd+S), choose Save a copy, open it in Acrobat Reader, Edge or Preview | Same order, nothing is missing; the original is as before |
| 5 | Press Combine, add three files, change their order, press the main button | The new file opens with all pages in this order |
| 6 | Press Split, choose Every 2 pages, press the main button | The files are in the folder that is named, and no other file was replaced |

Not done yet.

### Hand test of the remaining tools of Organize (Phase 4)

| No. | Do | Expected |
|---|---|---|
| 1 | Choose a page, press Duplicate, then Undo in the message | The copy is the next page and says "copy of …"; Undo takes it away |
| 2 | Press Crop, drag the handles, press Fit to content, then the main button | The page is smaller; Crop shows the whole page again, and Reset brings the edges back |
| 3 | Add to pages, Header and footer, click a place, type words, press Page number, then Add | The words are on all pages and thumbnails, with the right number |
| 4 | Add to pages, Page numbers, click another place, change Start at, then Add; move a page | The numbers follow the new order |
| 5 | Add to pages, Watermark, move, resize and turn it, change its strength, then Add; do the same with a picture, and with a scan. Save and open the file again, also in another program | It looks the same on every page and in both programs, also on the scan |
| 6 | Save a copy, open it in Acrobat Reader, Edge or Preview | It looks as in PhReader; the original is as before |
| 7 | Open the copy in PhReader, change the watermark and remove the page numbers, save | Only the new watermark is there, and no numbers |

Not done yet.

### Hand test of the Protect workspace (Phase 7, passwords)

| No. | Do | Expected |
|---|---|---|
| 1 | Open a PDF, go to Protect, press Password, type the same password twice, save | A new tab with the copy opens without asking; the original has no password |
| 2 | Open the copy in Acrobat Reader, Edge or Preview | It asks for the password, and opens with it |
| 3 | Close the copy, open it again with a wrong password, then the right one | The first is refused in words, the second opens |
| 4 | Press Password, take the first check mark away, save | The new copy opens everywhere without a password |
| 5 | On the tab Permissions switch printing off, type a password for the permissions, save, open the copy in Acrobat Reader | Printing is not offered there |
| 6 | Open that copy in PhReader and try to change its protection | It asks for the password for the permissions |

Not done yet.

### Hand test of redaction (Phase 7)

| No. | Do | Expected |
|---|---|---|
| 1 | Protect, Mark text, drag over a name; Mark area, drag over a part of a picture | Red outlines; the content can still be read; both are in the list |
| 2 | Mark search results, type a word, press Mark all | Every place on all pages is in the list |
| 3 | Apply redactions, Apply and save new file | A new tab with black boxes and a report; the original is unchanged |
| 4 | Open the new file in Acrobat Reader, choose all, copy, paste into a text editor; search the word | The removed words are not there; the rest looks as before |
| 5 | The same with a scan and with a Bengali document | Only the marked part is black |
| 6 | Apply again with Turn marked pages into pictures | The marked pages look the same, but no text can be chosen there |

Not done yet.

### Hand test of forms (Phase 7)

| No. | Do | Expected |
|---|---|---|
| 1 | Open a PDF form, choose Fill forms in the list of tools | The fields are coloured, and the list on the right names them |
| 2 | Type into the first field, go on with Tab to the end | Each field gets the focus and comes into view, also on the next page |
| 3 | Leave a required field empty, press Save filled copy | The field and the list say what is missing; Save draft anyway still saves |
| 4 | Fill it in and save, open the copy in Acrobat Reader, Edge or Preview | All values are there and look as in PhReader; the original is unchanged |
| 5 | Change a value in that other program, save, open the file in PhReader | The new value is shown and can be changed again |
| 6 | Fill in a field, do not save, press Print | The paper has the value |
| 7 | Press Clear, then Undo | All fields go back, then the values return |
| 8 | Type Bengali letters into a field | They are not taken, and a message says why |

Not done yet.

### Hand test of signatures (Phase 7)

Signed files to try are in `tests/fixtures/signatures`. Their root is not trusted by any computer.

| No. | Do | Expected |
|---|---|---|
| 1 | Open `signed.pdf`, go to Protect, press Signatures | Five answers; the content has not changed; the identity cannot be established on this computer |
| 2 | Open `signed-commented.pdf`, press Signatures, then Compare | One comment was added; both versions are side by side, and the comment is outlined |
| 3 | Open a contract that somebody really signed, and compare with Acrobat Reader | The same signer, time and later changes; the trust can differ, because Acrobat has its own list |
| 4 | Add a comment to `signed.pdf` and save | It is only saved as a copy, after a warning |
| 5 | Press Visual signature, type a name, place it, move it, save a copy | The name is on the page in every other program too |
| 6 | The same with Draw and with an image; tick Save for next time and restart | The last signature is there again |

Not done yet.

### Hand test of text recognition (Phase 6)

| No. | Do | Expected |
|---|---|---|
| 1 | Open a scan, choose Recognise text in the list of tools, press Start | The pages are listed with their progress; at the end it asks where to save |
| 2 | Save, press Ctrl+F (Cmd+F) in the new tab, search a word that can be seen | It is found and marked at the right place; the scan looks as before |
| 3 | Open the new file in Acrobat Reader, Edge or Preview, choose a line and copy it | The words are right, apart from a few letters |
| 4 | A photo of a page with Bengali: tick Bengali, choose Plain text and Best | A text file that opens in a text editor, with Bengali letters |
| 5 | Start with many pages, go on reading, then press Cancel | The window can be used all the time; no file is made |
| 6 | Switch the internet off and repeat test 1 | It works |

Not done yet.

### Hand test of export and conversion (Phase 6)

| No. | Do | Expected |
|---|---|---|
| 1 | Open a PDF with a comment, choose File > Export pages as images, JPEG, Screen 150, Export | One image for each page in the shown folder; Show in folder opens it with a file chosen; the comment is on the image |
| 2 | The same without "Include comments and highlights", in shades of grey | No comment and no colours; filled in fields of a form are still there |
| 3 | Export a long file with Fine 600, press Continue in background, go on reading | The window can be used all the time; at the end a message comes at the top |
| 4 | Press Stop in Jobs during an export | The images that are finished stay |
| 5 | File > Export text, and Extract images | A text file that opens in a text editor with the right letters and nothing added; the photos of the file as PNG |
| 6 | Tools > PDF from images: add three photos of a phone, change their order, A4 with 1 cm | Three upright pages in this order |
| 7 | Tools > PDF from a text file, one with columns or indents | The pages look like the preview, with the lines, columns and indents of the file |
| 8 | Without LibreOffice: Tools > PDF from an office file | It says that LibreOffice is missing; Get LibreOffice opens its page in the browser |
| 9 | Install LibreOffice, press Check again, convert a Word file and an Excel file | A PDF opens; compare it with the file |
| 10 | Tools > Make file smaller with a file of Word or a scanner | A smaller copy that looks the same, or the message that the file is small already |

Not done yet.

### Hand test of document properties

| No. | Do | Expected |
|---|---|---|
| 1 | Open a PDF, press Ctrl+D (Cmd+D) | Properties open on the right; title, dates, page size and file size are right |
| 2 | Edit, give another title and author, Save as new file | It asks where to save; the new file opens with them, the first file is unchanged |
| 3 | Open the new file in Acrobat Reader, Edge or Preview and look at its properties | The new title and author |
| 4 | Open Security, Fonts and In this file, with a protected file and one with attachments | They fit the file; Show opens the attachments |
| 5 | Copy all properties, paste into a text editor | All rows as text |

Done on 2026-12-25 on Windows 11 with the build of CI run 51744741305 and
`tests/fixtures/application.pdf`: tests 1, 2 and 3 (Acrobat Pro). Test 4 only
with this file, and test 5 without pasting. A file with a password, one with
attachments, and a Mac are not tested. A file of 6,093 bytes was shown as
7 kB; it is 6.1 kB now.

### Hand test of printing (Phase 5)

| No. | Do | Expected |
|---|---|---|
| 1 | Windows: open a PDF, press Ctrl+P | Your usual printer with its state, its paper, and a preview |
| 2 | Print two pages on both sides | One sheet; the back stands the right way up when it is turned like a book |
| 3 | Print a page in Actual size and measure something on it with a ruler | It has its real length |
| 4 | Print a wide page, then two pages on a sheet | The paper is used across; nothing is cut off |
| 5 | Choose Microsoft Print to PDF, two copies, and cancel the question for the file; then do it again and save | After cancelling the dialog is still there; the saved file has all pages twice |
| 6 | A PDF with comments: Document only | The comments are not on paper |
| 7 | Press Use the Windows print dialog | It opens and shows the same pages |
| 8 | Mac: press Cmd+P, choose A4 or Letter, Landscape, Print | The print window opens with this paper; every sheet has one page and none is empty |
| 9 | Mac: Actual size, print or save as PDF, and measure | It has its real length |
| 10 | Settings, Print: choose A4 and both sides, then press Ctrl+P (Cmd+P) in a document | The dialog starts with A4; on Windows also with both sides |

Not done yet.

### Hand test of recovery (Phase 8)

| No. | Do | Expected |
|---|---|---|
| 1 | Open a PDF, add a comment and a picture, delete a page, wait two seconds, and end PhReader in the Task Manager (Mac: Force Quit) | The PDF itself is unchanged |
| 2 | Start PhReader | Home lists the file with what was changed and the time |
| 3 | Press Restore, then Ctrl+Z (Cmd+Z), then save a copy | Everything is there, undo works, and the copy is right in another program |
| 4 | Close and start PhReader again | Nothing is offered |
| 5 | Do test 1 with a file that has a password | Nothing is offered |
| 6 | Save a copy to a full USB stick | The message says how much space is free and needed |

Done on 2026-12-25 on Linux with the real app, ended with `kill -9`: tests 1
to 3 with one comment and Replace the original in place of a copy. Windows
and a Mac are not tested.

### Hand test of the first start and settings

| No. | Do | Expected |
|---|---|---|
| 1 | Start the app with an empty data folder | The welcome card, with the update box not ticked |
| 2 | Windows: press Open Windows Settings | The page Default apps opens |
| 3 | Mac: follow the words about Finder | PDF files open in PhReader |
| 4 | Open a PDF, go to a later page, wait two seconds, close the app, open the PDF again | It opens at that page |
| 5 | Settings: Compact spacing, Area around pages Dark | Both change at once |

### Hand test of updates (Phase 9)

Needs two published versions with an updater, so it is possible from the
second one on.

| No. | Do | Expected |
|---|---|---|
| 1 | Help > Check for updates in the older version, Download and install, Restart and install | The new version opens. Windows shows only the progress of the installer; a Mac shows no Gatekeeper warning |
| 2 | Settings > Updates | Both versions are in the history |
| 3 | Mac: start the older version from the disk image and update | It says that the app must be moved to Applications |
| 4 | Do test 1 with an unsaved change in a document | The question about unsaved changes comes first; Cancel keeps all as it was |
| 5 | Do test 1 with a second window of PhReader open | It asks to close the other window |
| 6 | Switch off the network and check | It says that there is no answer, and Try again works |

Done on 2026-12-25 with test builds, from 0.0.1 to 0.2.0, by a program and not
by hand: test 1 on Linux, on Windows Server and on an Intel Mac of GitHub.
GitHub's Macs do not show Gatekeeper problems, so a real Mac is still needed.

### Hand test of a release draft

| No. | Do | Expected |
|---|---|---|
| 1 | Windows: download the installer from the draft with the browser, install and open it | Only the documented SmartScreen warning; the app opens a PDF |
| 2 | Mac: the same with the DMG, following the notes of the release | Only the documented warning; Open Anyway works; the app opens a PDF |
| 3 | Help > Open-source licences: search a part, copy its text, save all | The text is on the clipboard; the file holds all texts |
| 4 | Help > Report a problem | A question, then the page on GitHub |

Not done yet.

## 8. Definition of Test Completion

A test result must include command, environment, fixture, expected
result, actual result, and pass/fail status. A feature cannot be marked
verified if required tests are skipped.
