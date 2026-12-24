# Redaction Module

## Purpose

Permanently remove selected sensitive content from a PDF output.

## Critical Requirement

Drawing a black rectangle, white rectangle, or other overlay over text
is not redaction.

## Required Workflow

1.  User selects text, image, or page region.
2.  Show the selected redaction area.
3.  Explain that signatures may be invalidated.
4.  Create a new working output.
5.  Remove underlying content using a verified redaction implementation
    (the helper program rewrites the page and the pixels of images with
    qpdf, with no incremental-update history; see
    [ADR 0010](../../decisions/0010-redaction-with-qpdf.md)). Offer
    "rasterize page" as an explicit maximum-safety option.
6.  Sanitize relevant metadata and hidden content where in scope.
7.  Reopen output.
8.  Search/extract text and inspect rendered output to verify removal.
9.  Save as a new file by default.

## Acceptance Tests

-   Removed text cannot be recovered through text extraction.
-   Covered image content is not present in the output.
-   Hidden layers or alternate content do not reveal redacted material
    within the supported scope.
-   Original file remains unchanged.
-   Limitations are disclosed.
