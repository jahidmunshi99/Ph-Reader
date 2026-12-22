# Phase 1A test code: throwaway

This folder answers one question: do the chosen tools really work together on Windows 11 and macOS? It is **not** the Ph Reader app. It is not merged into `main` and nothing here is reused as application code.

| Folder | What it is |
|---|---|
| `fixtures/` | Test PDFs made by `make.py`. No personal files. |
| `fonts/` | Noto Sans Bengali, SIL Open Font License 1.1. |
| `pdf-helper/` | PDFium in its own process; HarfRust writes Bengali text into a PDF. |
| `app/` | One Tauri window that shows PDFs with PDF.js and runs the checks. |

`.github/workflows/phase-1a.yml` builds the installers, installs them on clean GitHub machines and runs every check there.

Run it on Linux (needs the Tauri system packages, Rust and Node):

```sh
cd app
npm ci
npm run vendor
npx tauri build --bundles deb
src-tauri/target/release/bundle/deb/…/ph-spike-app --self-test /tmp/results
```

Checks listed in `KNOWN_FAILURES` (`app/web/main.js`) fail on every system. They are open findings, not passes.
