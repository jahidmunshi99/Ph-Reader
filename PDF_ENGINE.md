# PhReader --- PDF Engine Strategy

## 1. Purpose

No single library should be assumed to provide every PDF capability. Use
engine adapters and publish a capability matrix based on actual tests.

## 2. Approved Engines

Approved in Phase 0 (decisions D3--D7) and tested in Phase 1A (ADR
0006). Exact versions are subject to licence review.

### PDF.js

Role: display only. - PDF rendering in the reader. - Text-layer
selection and search. - Page display and navigation support. - Outline
and link interaction where supported.

Use the legacy build: the modern build draws nothing on macOS 15. PDF.js
is the source for search and copy in 1.0. Known limitation: Bengali text
can be read wrongly in some PDFs, for example those made by a browser
(ADR 0007).

PDF.js never saves documents; its built-in editor is not used as a save
path.

### PDFium

Role: authoritative content engine (non-XFA build, via
`pdfium-render`, in a separate helper process). - PDF parsing and
rendering for native tasks. - Text extraction. - Adding text, image,
and path objects. Not in the app today.

Phase 1A tested platform builds, packaging, signing and helper-process
isolation. Memory ownership and all bundled third-party notices must
still be reviewed when it is added to the app.

### qpdf

Role: - Marks and comments (ADR 0008), page operations, combining and
splitting (ADR 0009), filling in forms (ADR 0012), passwords and
permissions, in the app today. - Linearization. - Encryption and
decryption (AES-256), permissions. - Repair of damaged files. -
Structural validation of saved output.

Runs as a helper process. Build without the LGPL GnuTLS crypto
provider.

### HarfRust (after 1.0)

Replaces rustybuzz, whose development has stopped (ADR 0006).

Role: shaping of inserted complex-script text (Bengali and others)
before glyphs are placed through PDFium. Neither PDFium nor PDF.js
shapes Bengali text for insertion.

### Tesseract

Role: offline OCR through the Tesseract command-line tool, started for each
page with a picture that PDF.js has drawn (ADR 0014). It comes with English
and Bengali data. qpdf writes the words over the scan as text that is not
drawn. See `docs/modules/ocr/overview.md`.

### Office conversion (LibreOffice, external)

Uses a LibreOffice that the person has installed, without a window, one
file at a time, with settings of its own that are thrown away afterwards
(ADR 0015). It is not bundled in 1.0. Fidelity varies; the dialog says so.
See `docs/modules/conversion/overview.md`.

### Not supported in 1.0

-   Moving the text of a page along when words are changed (ADR 0020).
-   Digital signature creation (post-1.0); verification is in scope.
-   XFA forms (detected and reported as unsupported).

## 3. Capability Detection

For each opened document, detect or inspect where possible: - Encryption
and password requirement. - Digital signatures. - AcroForm/XFA form
presence. - Embedded files. - Annotations. - Embedded fonts. - Page
dimensions and rotation. - JavaScript/actions. - Linearization and
structural issues. - Unsupported or malformed structures.

Do not claim complete detection if the chosen API cannot detect a
property reliably.

## 4. Capability Matrix

Maintain a tested matrix:

  ----------------------------------------------------------------------------
  Operation      Engine           Supported      Limitations    Test status
                                  scope                         
  -------------- ---------------- -------------- -------------- --------------
  Render page    PDF.js           To be verified Complex PDF    Planned
                                                 differences    

  Text search    PDF.js           Extractable    Scanned pages  Planned
                                  text           need OCR       

  Move, turn,    qpdf             Also from      Tags and       Tested, see
  add, remove                     other files    attachments of `tests/pages.rs`
  pages                                          other files
                                                 stay behind

  Duplicate and  qpdf             Boxes in the   Cropping       Tested, see
  crop pages                      page           hides and      `tests/pages.rs`
                                                 removes        
                                                 nothing        

  Headers, page  qpdf             3 fonts,       Western        Tested, see
  numbers and                     pictures; can  letters; one   `tests/pages.rs`
  watermarks                      be changed     of each kind   
                                  later          in a file      

  Combine and    qpdf             By ranges,     No password,   Tested, see
  split                           pages, book-   no signatures  `tests/pages.rs`
                                  marks or size  in new files

  Marks and      qpdf             12 kinds;      Text boxes     Tested, see
  comments                        others are     and stamps:    `tests/marks.rs`
                                  kept           Western letters

  New text,      qpdf             3 fonts,       Western        Tested, see
  images and                      5 shapes,      letters; fixed `tests/marks.rs`
  shapes                          pictures       after closing

  Words of a     qpdf             Line by line,  Western        Tested, see
  page           PDF.js finds     in the font    letters; not   `tests/words.rs`
  changed        the lines        of the file    in scans       

  Password and   qpdf             AES-256; older No other      Tested, see
  permissions                     kinds are read algorithms    `tests/
                                                               protection.rs`

  OCR            Tesseract; qpdf  Upright pages, Recognition    Tested, see
                 writes the text  English and    errors, more   `tests/
                                  Bengali        with small     recognition.rs`,
                                                 print          ADR 0014

  Export to      PDF.js draws     PNG, JPEG,     Very large     Tested, see
  images         the pages        three          pages get      `tests/e2e/
                                  densities      fewer pixels   export.spec.js`

  New files      qpdf             Images; text   Other scripts  Tested, see
                                  with Western   than Western   `tests/
                                  letters        in text files  conversion.rs`,
                                                                ADR 0015

  Smaller files  qpdf             Without any    Large photos   Tested, see
                                  loss           stay as large  `tests/
                                                                conversion.rs`

  Office files   LibreOffice,     Its formats    Lines, fonts   Tested with a
                 installed by     that the       and pages can  plain file; no
                 the person       dialog lists   differ         fidelity tests

  Redaction      qpdf; PDF.js     Unknown        Attached files Tested, see
                 for pages that   content makes  not looked     `tests/
                 become pictures  a page a       into           redaction.rs`,
                                  picture                       ADR 0010

  Properties     PDF.js reads;    Title, author, An unreadable  Tested, see
                 qpdf lists       subject and    XMP packet is  `tests/
                 fonts and        keywords, in   left out       properties.rs`
                 writes           both places

  Checking       qpdf, ring,      RSA, PSS and   No revocation; Tested, see
  signatures     rustls-webpki    ECDSA; time    roots of this  ADR 0013
                                  stamps         computer only
  ----------------------------------------------------------------------------

## 5. Editing Model

Distinguish clearly between: 1. Adding a new text object. 2. Placing an
overlay that visually covers existing content. 3. Editing an existing
PDF text object. 4. Reconstructing page content through OCR or
conversion.

The UI must label the operation accurately.

## 6. Save Integrity

-   Work on a copy.
-   Write to a temporary file.
-   Flush and close resources.
-   Reopen output with a parser.
-   Validate page count and expected operation results.
-   Preserve the source if validation fails.
-   Warn when signatures or unsupported structures may be invalidated or
    lost.

## 7. Test Corpus

Include synthetic and legally distributable samples: - Text PDF -
Scanned PDF - Searchable scanned PDF - Encrypted PDF - Signed PDF -
Forms - Embedded files - Embedded fonts - Large and unusual page sizes -
Bengali and mixed-script text - Annotations - Corrupted and malformed
files

## 8. References

Use official upstream documentation and repositories: -
https://github.com/mozilla/pdf.js -
https://pdfium.googlesource.com/pdfium/ - https://github.com/qpdf/qpdf -
https://github.com/harfbuzz/harfrust -
https://github.com/tesseract-ocr/tesseract
