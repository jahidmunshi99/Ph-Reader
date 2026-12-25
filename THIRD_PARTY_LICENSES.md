# PhReader --- Third-Party License Inventory

## Important

PhReader's own code is intended to use the MIT License. This does not
change the licenses of third-party libraries, binaries, fonts, OCR
language data, or conversion tools.

The first table lists everything planned, the second what is in the app
today. This is not a completed legal audit. Confirm the exact version, license file, transitive dependencies,
bundled assets, and distribution obligations before release.

  ------------------------------------------------------------------------------------
  Component         Planned role              Common upstream   Audit status
                                              license           
  ----------------- ------------------------- ----------------- ----------------------
  Tauri             Desktop framework         MIT OR Apache-2.0 Verify exact
                                                                version/dependencies

  React             UI                        MIT               Verify exact version

  PDF.js            PDF rendering             Apache-2.0        Verify exact
                                                                version/assets

  PDFium            Native PDF engine         BSD-3-Clause      Verify build and
                                                                bundled components

  pdfium-render     Rust binding for PDFium   MIT OR Apache-2.0 Verify exact version

  qpdf              Structure, encryption,    Apache-2.0        Build without GnuTLS
                    repair, validation                          (LGPL); verify bundled
                                                                zlib/libjpeg

  HarfRust          Bengali text shaping,     MIT               Verify exact version
                    after 1.0                                   when it is added

  Tesseract         OCR (CLI helper)          Apache-2.0        Verify language data
                                                                separately

  Leptonica         Tesseract image library   BSD-2-Clause      Verify build

  tessdata (eng,    OCR language models       Apache-2.0        Record exact files
  ben)                                                          and source

  SQLite            Local database            Public domain     Verify bundled
                                                                distribution

  Tailwind CSS      Styling                   MIT               Verify exact version

  Lucide            Icons                     ISC               Verify package/assets

  Noto Sans         Bengali UI font,          SIL OFL 1.1       Not in the app; it
  Bengali           after 1.0                                   uses system fonts

  React Aria        Accessible UI primitives  Apache-2.0        Installed; see
  Components                                                    below

  LibreOffice       Optional conversion,      MPL-2.0 and other Not bundled in 1.0;
                    user-installed only       notices           used only if present
  ------------------------------------------------------------------------------------

## Packages in the App (2026-12-22)

The lock files `pnpm-lock.yaml` and `src-tauri/Cargo.lock` hold the exact
versions. `pnpm check:licenses` and `cargo deny check` stop the build when
a licence is not on the approved list.

| Package | Licence | Used for |
|---|---|---|
| react, react-dom | MIT | Interface |
| @tauri-apps/api, tauri, tauri-build | MIT or Apache-2.0 | Window and native calls |
| i18next, react-i18next | MIT | Texts in language files |
| react-aria-components | Apache-2.0 | Accessible controls |
| lucide-react | ISC | Icons |
| zustand | MIT | State of the window |
| valibot | MIT | Checking native answers |
| serde, serde_json, thiserror, log, time | MIT or Apache-2.0 | Native data, errors and log |
| rusqlite | MIT | Database; includes SQLite (public domain) |
| rusqlite_migration | Apache-2.0 | Changes of the tables |
| pdfjs-dist | Apache-2.0 | Reading and drawing PDF files; see below |
| tauri-plugin-dialog, tauri-plugin-opener, tempfile, percent-encoding | MIT or Apache-2.0 | File dialog, links, saving attachments |
| fs4 | MIT or Apache-2.0 | Free space of a disk |
| qpdf, qpdf-sys | MIT or Apache-2.0 | Marks and comments; build in qpdf (Apache-2.0), zlib (Zlib) and the JPEG library of the Independent JPEG Group (IJG) |
| Tesseract 5.5.6 | Apache-2.0 | Text recognition, a program of its own; its font without shapes is in `src-tauri/assets` |
| Leptonica 1.87.0 | BSD-2-Clause | Pictures, built into Tesseract |
| Language data `eng` (fast and best), `ben` (best) | Apache-2.0 | From `tessdata_fast` and `tessdata_best`; exact versions in `scripts/get-tesseract.js` |
| jpeg-encoder | (MIT or Apache-2.0) and IJG | Writing photos again after redaction |
| ring, untrusted | Apache-2.0 and ISC; ISC | Hashes and signatures |
| rustls-webpki | ISC | Certificates |
| rustls-native-certs, rustls-pki-types | MIT or Apache-2.0 | The roots that the computer trusts |
| @fontsource/dancing-script | OFL-1.1 | Letters of typed visual signatures |
| tailwindcss | MIT | Styles, build time only |

The updater, `tauri-plugin-updater` with `reqwest` and `rustls`, is MIT or
Apache-2.0 (ADR 0018).

Tauri brings five small MPL-2.0 packages: `cssparser`,
`cssparser-macros`, `dtoa-short`, `option-ext` and `selectors`. MPL-2.0
covers only its own files. We use them unchanged, and the release notices
must say where their source is.

This software is based in part on the work of the Independent JPEG Group.

The full list with all texts, 300 parts on 2026-12-24, is in
`src/assets/licences.json`, made by `scripts/make-licences.js` from the
lock files. The app shows it under Help > Open-source licences. Texts
that a package leaves out are in `scripts/licences/`.

`pdfjs-dist` brings files of others, which ship in the `pdfjs` folder with
their licence files:

| Files | Licence |
|---|---|
| Character maps of Adobe (`cmaps`) | BSD-3-Clause |
| Liberation Sans fonts | SIL OFL 1.1 |
| Foxit fonts | BSD-3-Clause |
| OpenJPEG decoder | BSD-2-Clause |
| JBIG2 decoder, from PDFium | BSD-3-Clause |
| qcms colours | MIT |
| CGATS001 colour profile | CC0-1.0 |
| Signs for notes | Apache-2.0, part of PDF.js |

Test files hold parts of Noto Sans Bengali (SIL OFL 1.1).

Test and build tools do not ship with the app. `axe-core` (MPL-2.0) is
one of them.

## Removed Candidates

-   pdf-lib (MIT): removed from the core architecture in Phase 0
    (unmaintained since November 2021; decision D3).

## PDFium Bundled Components

PDFium binaries include third-party code with their own notices, which
must all be shipped: FreeType (FreeType Project License --- requires an
acknowledgement in the documentation), libjpeg-turbo, OpenJPEG, Little
CMS (lcms2), zlib, libpng, Abseil, and others depending on the build.
Use the non-XFA build (no V8). Confirm the exact list from the chosen
binary's licence files.

## Prohibited Without Explicit Approval

Do not add AGPL-licensed components or other dependencies that conflict
with the project's intended distribution model without explicit
project-owner approval and a documented legal review.

MuPDF's open-source AGPL offering requires special attention; do not
treat it as an MIT-compatible dependency. The same applies to
Ghostscript and iText (AGPL), and to Poppler and pdftk (GPL).

## Required Release Artifacts

Maintain: - `LICENSE` (MIT) - `NOTICE` - `THIRD_PARTY_LICENSES.md` - Machine-readable
dependency inventory/SBOM - Required upstream notices and license texts
- An in-app "Open-source licences" screen

## Audit Procedure

1.  Lock dependency versions.
2.  Inspect direct and transitive dependencies.
3.  Inspect native binaries and bundled assets.
4.  Inspect OCR language data and fonts.
5.  Record license identifiers and source URLs.
6.  Review attribution and redistribution conditions.
7.  Re-run audit before every release.
8.  Publish the inventory with the release.

This file is informational and is not legal advice.
