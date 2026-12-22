# Ph Reader --- Testing Strategy

## 1. Goals

Verify functionality, document integrity, platform compatibility,
performance, accessibility, and security.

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

Record machine specifications and fixture details. Do not publish
arbitrary performance promises.

## 7. Platform Matrix

Test on Windows 11 25H2 or later (x64) and macOS 15 or later on Apple
Silicon, with automatic checks on Intel (ADR 0006), clean installs, upgrades, and
uninstall/reinstall scenarios. Verify the macOS ad-hoc signature,
first-launch Gatekeeper flow, and in-app update behaviour; verify
Windows signing status. Test PDF.js rendering in both WebView2 and
WKWebView.

## 8. Definition of Test Completion

A test result must include command, environment, fixture, expected
result, actual result, and pass/fail status. A feature cannot be marked
verified if required tests are skipped.
