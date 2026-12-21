# Ph Reader --- Third-Party License Inventory

## Important

Ph Reader's own code is intended to use the MIT License. This does not
change the licenses of third-party libraries, binaries, fonts, OCR
language data, or conversion tools.

The following is an initial candidate inventory, not a completed legal
audit. Confirm the exact version, license file, transitive dependencies,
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

  pdf-lib           PDF                       MIT               Verify exact version
                    generation/manipulation                     

  Tesseract         OCR                       Apache-2.0        Verify language data
                                                                separately

  SQLite            Local database            Public domain     Verify bundled
                                                                distribution

  Tailwind CSS      Styling                   MIT               Verify exact version

  Lucide            Icons                     ISC               Verify package/assets

  LibreOffice       Optional conversion       MPL-2.0 and other Separate detailed
                                              notices           review required
  ------------------------------------------------------------------------------------

## Prohibited Without Explicit Approval

Do not add AGPL-licensed components or other dependencies that conflict
with the project's intended distribution model without explicit
project-owner approval and a documented legal review.

MuPDF's open-source AGPL offering requires special attention; do not
treat it as an MIT-compatible dependency.

## Required Release Artifacts

Maintain: - `LICENSE` - `NOTICE` - `THIRD_PARTY_LICENSES.md` -
Machine-readable dependency inventory/SBOM - Required upstream notices
and license texts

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
