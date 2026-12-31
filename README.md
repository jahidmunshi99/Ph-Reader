<div align="center">

<img src="src/assets/logo.svg" width="96" height="96" alt="PhReader logo">

# PhReader

**A free, open-source PDF reader and editor for Windows 11 and macOS.**

Read, comment on, edit, organize and protect your PDF files.<br>
Your documents stay on your own computer.

[![Status: preview](https://img.shields.io/badge/status-preview-1557B0)](#project-status)
[![License: MIT](https://img.shields.io/badge/license-MIT-1557B0)](LICENSE)

<br>

<a href="https://github.com/jahidmunshi99/Ph-Reader/releases/download/v0.3.0/PhReader-0.3.0-windows-x64.exe"><img src="docs/images/download-windows.svg" alt="Download for Windows 11" height="56"></a>
&nbsp;
<a href="https://github.com/jahidmunshi99/Ph-Reader/releases/download/v0.3.0/PhReader-0.3.0-mac-apple-silicon.dmg"><img src="docs/images/download-macos.svg" alt="Download for macOS, Apple silicon" height="56"></a>
&nbsp;
<a href="https://github.com/jahidmunshi99/Ph-Reader/releases/download/v0.3.0/PhReader-0.3.0-mac-intel-preview.dmg"><img src="docs/images/download-macos-intel.svg" alt="Download for macOS, Intel" height="56"></a>

<sub>Free · No account · No subscription · No telemetry</sub>

<sub>Created by <a href="https://github.com/jahidmunshi99"><b>Jahid Munshi</b></a></sub>

<br>

<img src="docs/images/review.png" alt="PhReader with an open PDF, two highlighted lines and their comments beside the page" width="860">

<sub>Commenting in version 0.2.0</sub>

</div>

> [!NOTE]
> Do you have version 0.1.0 or 0.2.0? Install the new one by hand once; from 0.3.0 on PhReader can update itself.
> Version 0.1.0 was called "Ph Reader". On Windows the new installer replaces it; on a Mac move the old app to the Trash. Settings and recent files stay.

> [!IMPORTANT]
> This is a **Preview**. Keep a copy of important documents.
> It is not signed, so Windows and macOS show a warning at the first start.
> The [release notes](https://github.com/jahidmunshi99/Ph-Reader/releases/tag/v0.3.0) show what to click, the checksums and the known limits.

## Download

| Your computer | Needs | Download |
|---|---|---|
| **Windows** (64-bit, x64) | Windows 11 25H2 or later | [Download 0.3.0](https://github.com/jahidmunshi99/Ph-Reader/releases/download/v0.3.0/PhReader-0.3.0-windows-x64.exe) |
| **Mac with Apple silicon** (M1 or newer) | macOS 15 or later | [Download 0.3.0](https://github.com/jahidmunshi99/Ph-Reader/releases/download/v0.3.0/PhReader-0.3.0-mac-apple-silicon.dmg) |
| **Mac with an Intel processor** (Preview) | macOS 15 or later | [Download 0.3.0](https://github.com/jahidmunshi99/Ph-Reader/releases/download/v0.3.0/PhReader-0.3.0-mac-intel-preview.dmg) |

**Want to hear about new versions?** Let PhReader look for them once a day (**Settings › Updates**), or at the top of this page choose **Watch › Custom › Releases**, and GitHub will tell you.
Every version appears on the [Releases page](https://github.com/jahidmunshi99/Ph-Reader/releases).

## What PhReader does

All of this is in version 0.3.0 and still being tested by hand; [FEATURES.md](FEATURES.md) shows the exact state of each feature.

| Feature | What you will get |
|---|---|
| 📖 **Read** | Tabs, thumbnails, outline, search, zoom and page views, printing. |
| 💬 **Comment** | Highlight, underline, notes, drawing, shapes and stamps, saved in the PDF itself. |
| ✏️ **Edit** | Add text, images and shapes to a page. From 0.4.0 on also change the words that are already there. |
| 🗂️ **Organize pages** | Reorder, rotate, crop, insert and delete pages. Merge and split files. |
| 📝 **Fill forms** | Fill in, save and print supported PDF forms. |
| 🔒 **Protect** | Passwords, redaction that really removes the content, and signature checking. |
| 🔎 **Recognize text (OCR)** | Turn scanned pages into searchable PDFs, offline, in English and Bengali. |
| 🔄 **Convert** | Export pages as images, extract text, and make PDFs from images, text files and, with LibreOffice installed, office files. |

Creating digital signatures is planned for after 1.0. Words are changed line by line, in Western letters; scanned pages cannot be edited.

<details>
<summary><b>See the approved design</b></summary>
<br>

These pictures are designs, not screenshots of a finished app.

| Reading | Comments |
|---|---|
| <img src="docs/phase-0.5/final-design/S04-reader/S04-light-standard.png" alt="Design of the reading view with a page and a heading list" width="420"> | <img src="docs/phase-0.5/final-design/S07-comments/S07-light-standard.png" alt="Design of the review view with comments beside the page" width="420"> |
| **Organizing pages** | **Text recognition, dark theme** |
| <img src="docs/phase-0.5/final-design/S09-pages/S09-light-standard.png" alt="Design of the page organizing view" width="420"> | <img src="docs/phase-0.5/final-design/S12-ocr/S12-dark-standard.png" alt="Design of the text recognition view in the dark theme" width="420"> |

All 24 screens are described in [docs/design](docs/design/README.md).

</details>

## Our promises

- **Private.** Documents are processed on your computer. The app will check for updates only if you agree.
- **Careful with your files.** The original PDF is not overwritten by default.
- **Usable by everyone.** Keyboard use, screen readers and high contrast are part of the design (target: WCAG 2.2 AA).
- **Open.** The code is public under the MIT License.

## Project status

| Step | State |
|---|---|
| Research and planning | ✅ Done |
| Design of all 24 screens | ✅ Done |
| App foundation: window, menus, themes, settings | ✅ Done |
| Opening and reading PDFs | ✅ Done |
| Comments, new text and images, saving | ✅ Done |
| Organizing, combining and splitting | ✅ Done |
| Passwords, permissions and redaction | ✅ Done |
| Filling in forms | ✅ Done |
| Checking signatures, visual signatures | ✅ Done |
| Text recognition (OCR) | ✅ Done |
| Export and conversion | ✅ Done |
| Document properties | ✅ Done |
| Printing with preview, printer and paper | ✅ Done |
| Unsaved work comes back after a crash | ✅ Done |
| Updates from inside the app | ✅ Done |
| Welcome card, all settings and the help window | ✅ Done |
| First public release (Preview 0.1.0) | ✅ Done |
| Second release (Preview 0.2.0) | ✅ Done |
| Third release (Preview 0.3.0) | ✅ Done |
| Changing words of a page, page menu, print settings | ✅ Done, in the next version |

The full plan is in the [roadmap](ROADMAP.md), and finished work is in the [changelog](CHANGELOG.md).

## Help and feedback

Found a problem or have an idea? [Open an issue](https://github.com/jahidmunshi99/Ph-Reader/issues/new). Please do not attach private documents.

## For developers

PhReader is built with Tauri 2, Rust, React (JavaScript only) and Tailwind CSS.
You need Node.js 24, pnpm, Rust, and Microsoft C++ Build Tools on Windows or Xcode Command Line Tools on macOS, with CMake.

```bash
git clone https://github.com/jahidmunshi99/Ph-Reader.git
cd Ph-Reader
pnpm install
pnpm tauri dev    # run the app
pnpm check        # format, lint, types, unit tests and licences
```

[BUILD_AND_RELEASE.md](BUILD_AND_RELEASE.md) has the full setup. Outside code contributions are not accepted yet;
see [CONTRIBUTING.md](CONTRIBUTING.md). Read [AGENTS.md](AGENTS.md) before changing anything.

<details>
<summary><b>Project documents</b></summary>
<br>

| Document | What it covers |
|---|---|
| [Architecture](ARCHITECTURE.md) | System parts and boundaries |
| [Features](FEATURES.md) | Every feature and its state |
| [Roadmap](ROADMAP.md) | Phases and the 1.0 scope |
| [PDF engine](PDF_ENGINE.md) | PDF.js, PDFium and qpdf, and their limits |
| [Database](DATABASE.md) | Local SQLite data |
| [API reference](API_REFERENCE.md) | Native commands |
| [Security](SECURITY.md) | Security and privacy requirements |
| [Testing](TESTING.md) | Test strategy and release gates |
| [Build and release](BUILD_AND_RELEASE.md) | Local builds, signing, releases |
| [Troubleshooting](TROUBLESHOOTING.md) | Common problems |
| [Contributing](CONTRIBUTING.md) | Contribution rules |
| [Agent rules](AGENTS.md) | Rules for AI development |
| [Third-party licences](THIRD_PARTY_LICENSES.md) | Dependencies and their licences |
| [Design](docs/design/README.md) | Design system and all screens |
| [Decisions](docs/decisions/) | Architecture decision records |
| [Module specifications](docs/modules/) | Detailed feature specifications |
| [Phase 0](docs/phase-0/) and [Phase 0.5](docs/phase-0.5/) | Feasibility report and design work |

</details>

## Credits

PhReader is created and maintained by **[Jahid Munshi](https://github.com/jahidmunshi99)**, full-stack developer and UI/UX designer.
It builds on open-source work such as Tauri, React and PDF.js; see [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## ☕ Buy me a cup of tea

PhReader is free, and I build it because I enjoy it.
If you would like to treat me to a cup of tea, [send me a message](https://linkedin.com/in/ebookformattingexpert). Thank you! ধন্যবাদ!

## License

PhReader's own code is released under the [MIT License](LICENSE). Third-party components keep their own licences.

<div align="center"><sub>PhReader · Made by <a href="https://github.com/jahidmunshi99">Jahid Munshi</a></sub></div>
