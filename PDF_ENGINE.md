# Ph Reader --- PDF Engine Strategy

## 1. Purpose

No single library should be assumed to provide every PDF capability. Use
engine adapters and publish a capability matrix based on actual tests.

## 2. Candidate Engines

### PDF.js

Primary planned role: - PDF rendering in the reader. - Text-layer
selection and search. - Page display and navigation support. - Outline
and link interaction where supported.

PDF.js is not, by itself, a complete Acrobat-style existing-content
editor.

### PDFium

Candidate native engine: - PDF parsing and rendering. - Text extraction
and page operations supported by the selected binding. - Native
processing where validated.

Before adoption, verify binding maturity, platform builds, memory
ownership, thread safety, distribution terms, and all bundled
dependencies.

### pdf-lib

Candidate role: - Create PDFs. - Add pages. - Copy pages. - Add text and
images. - Set metadata and supported document properties. - Perform
supported form and page operations.

Do not assume it can faithfully edit arbitrary existing text objects or
preserve every advanced PDF feature.

### Tesseract

Candidate role: - Offline OCR. - Language-specific text recognition. -
Text extraction from rendered page images.

Package language data with license notices and allow users to manage
language packs.

### Office Conversion

Evaluate LibreOffice headless or another suitable tool for office-to-PDF
and PDF-to-office workflows. It may require separate installation or
bundled distribution review. Conversion fidelity varies; provide
warnings and quality tests.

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

  Add page       pdf-lib/PDFium   To be verified Feature        Planned
                                                 preservation   

  Existing text  Specialized      To be          Fonts/layout   Planned
  edit           implementation   evaluated      are difficult  

  OCR            Tesseract        Image-based    Recognition    Planned
                                  pages          errors         

  Redaction      Verified native  Must remove    Must be        Planned
                 workflow         content        security       
                                                 tested         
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
https://pdfium.googlesource.com/pdfium/ - https://pdf-lib.js.org/ -
https://github.com/tesseract-ocr/tesseract
