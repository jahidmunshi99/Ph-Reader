# OCR Module

## Purpose

Recognize text in scanned PDF pages and make documents searchable.

## Planned Engine

Tesseract OCR command-line tool, run as a helper process (decision
D6), subject to platform packaging and language-data review. English
and Bengali data included, English preselected; other languages later as optional, checksum-verified
downloads.

## Capabilities

-   Full-document OCR.
-   Selected-page OCR.
-   English and Bengali language packs.
-   Multilingual OCR.
-   Confidence reporting where available.
-   Searchable PDF output.
-   Export recognized text.

## Workflow

1.  Render selected page at a suitable resolution.
2.  Preprocess image if needed.
3.  Run OCR with selected language data.
4.  Capture text and geometry.
5.  Create a searchable text layer or export text.
6.  Preserve original scan image.
7.  Allow review and correction.

## Limitations

OCR accuracy depends on scan quality, language, fonts, skew, noise, and
layout. Never promise perfect recognition.
