# Reader Module

## Purpose

Provide reliable PDF viewing and navigation.

## Planned Capabilities

-   Open local PDF files.
-   Render pages progressively.
-   Multi-tab reading.
-   Page navigation and zoom.
-   Continuous, single-page, and facing-page modes.
-   Thumbnails and outline.
-   Text search.
-   Links and attachment listing.
-   Reading progress.
-   Print integration.

## Requirements

-   Use PDF.js through a dedicated adapter, for display, text layer,
    search, and links only (no saving through PDF.js).
-   PDF.js 6.x requires WebKit/Safari 18+ on macOS; WebView2 on
    Windows 11.
-   Do not block the UI during rendering.
-   Cancel obsolete rendering tasks.
-   Release resources when tabs close.
-   Handle encrypted and malformed documents with clear errors.
-   Do not execute embedded JavaScript.

## Tests

Test normal, scanned, encrypted, large, rotated, mixed-script, and
malformed documents.
