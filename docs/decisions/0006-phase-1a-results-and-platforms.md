# 0006 — Phase 1A results, platform requirements and technical choices

- **Date:** 2026-12-22
- **Status:** Accepted
- **Decision owner:** Project owner (closes O2 and O3, and updates D5 and D9, in [0000](0000-phase-0-decision-record.md))

## Context

Phase 1A tested the planned technology with throwaway code before any application code. The checks ran on GitHub machines (Windows Server 2025, Windows 11 ARM running the x64 build, macOS 15 on Apple Silicon, macOS 15 and 26 on Intel) and by hand on the owner's Apple M2 Mac (macOS 26.4.1) and Windows 11 x64 PC.

The test code is in pull request 9, which is closed and is not merged. It is not reused as application code.

## Results

| Area | Result |
|---|---|
| Tauri app, helper processes, PDFium, qpdf, Tesseract | Work on all tested systems |
| PDF.js in WebView2 and WKWebView | Works with the legacy build. The modern build draws nothing on macOS 15 |
| In-app update | Worked on both of the owner's computers |
| Known failure | In a PDF made by a browser, PDF.js reads 9 of 10 Bengali lines correctly and PDFium's normal text reading 7 of 10. Reading the text stated in the file gives 10 of 10. English lines: 10 of 10 with PDF.js |
| English OCR | No errors in 560 characters, on clean, computer-made scans on Linux only |

## Decision

1. **Minimum systems:** Windows 11 25H2 (x64) and macOS 15.
2. **Intel Macs:** a separate build labelled Preview. Automatic checks pass, but OCR took up to 17 seconds a page and there is no Intel Mac for testing by hand.
3. **PDF.js:** use the legacy build. It stays the source for search and copy in 1.0.
4. **Text shaping:** HarfRust replaces rustybuzz, whose development has stopped. Both gave the same output in the tests. It is needed only when Bengali text can be inserted, after 1.0 ([0007](0007-english-first-1-0.md)).
5. **macOS signing:** only the PDF helper gets the `com.apple.security.cs.disable-library-validation` entitlement, which it needs to load PDFium in an ad-hoc signed app. Tauri gives entitlements to every bundled program, so the build needs a separate signing step.
6. **macOS updates:** if the app runs from a temporary read-only copy (App Translocation), it asks to be moved to Applications before it updates.
7. **Update safety:** the version number is signed together with the package, and the app requires that signature.
8. **Windows helper restart:** shorten the wait after a crash. It was about 5 seconds on the owner's PC and 0.01 seconds on the Mac. The likely cause, Windows Error Reporting, is not confirmed.
9. **Menu bar:** the system menu on macOS, and the app's own menu bar as designed on Windows. React Aria has no ready-made menu bar.
10. **Navigator (S05):** headings and thumbnails stay together for now. The real English screen is tested with NVDA and VoiceOver. If it is not easy enough to use, it becomes two lists.

## Consequences

- GitHub's Mac machines run with System Integrity Protection off, so they do not show signing problems. Signing changes must be tried on a real Mac.
- Dependency versions and licences are still reviewed before each one is installed.

## Not known yet

- Whether macOS keeps folder permissions after every update. They survived the one update that was tried.
- OCR quality on poor real scans.
- The Windows build of the owner's PC, and which install warnings appeared on each computer.
- VoiceOver. NVDA was tried once: it announced a heading's name, level, position and open or closed state, but called the tree a table.
- macOS 26 on Apple Silicon was tested only by hand, because GitHub had no machine free.
