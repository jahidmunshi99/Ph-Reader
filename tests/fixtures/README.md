# Test files

`tests/pdf-builder.js` makes most PDFs while the tests run. Only what it cannot make is kept here.
All of it was made for this project; nothing comes from someone else's document.

| File | What it is | Made with |
|---|---|---|
| `bengali.pdf` | Bengali and English with embedded fonts, compressed objects, linearized | A web page printed by Chromium with Noto Sans Bengali 5.3.1 (OFL 1.1), then pikepdf |
| `letter.pdf` | A letter with embedded fonts of which only some letters are there, a paragraph with equally long lines, a table and a coloured surface | A web page printed by Chromium with Carlito (OFL 1.1) and DejaVu Serif (Bitstream Vera licence) |
| `form.pdf` | A filled form, a highlight, scripts, and a link that would start a program | pikepdf |
| `japanese.pdf` | Text in the old encoding 90ms-RKSJ with a font that is not embedded | pikepdf |
| `updates/` | A public key, a file and a small Mac app with good and wrong signatures for version 9.9.9. The private keys were thrown away | `tauri signer` |
| `scan.pdf` | 3 pages without text: grey JPEG, CMYK JPEG, JPEG 2000 | Pillow and pikepdf |
| `xfa.pdf` | A form that only says "Please wait" without XFA | pikepdf |
| `password-is-open-sesame.pdf` | 2 pages, AES-256, password `open sesame` | `numberedPdf(2, 'secret')`, then pikepdf (qpdf) with `Encryption(user='open sesame', owner='the owner', R=6)` |
| `owner-password-is-owner.pdf` | 2 empty pages, RC4 with 128 bits, opens without a password, printing and changes are not allowed, password for the permissions `owner` | pikepdf with `Encryption(user='', owner='owner', R=3, aes=False, metadata=False)` |
| `application.pdf` | An empty form with every kind of field, among them letters in cells, a turned page, a field that is locked and one for a signature | Written by hand as plain PDF objects |
| `signatures/*.pdf`, `signatures/test-root.der` | Files signed with certificates that exist only for this, and their root. Reason, signer and later changes follow from the names | `tests/pdf-builder.js`, then pyHanko 0.38.2 (MIT). The private keys were never stored, so all files are made together when one is needed |
| `signatures/answers.json` | What the helper finds in them, for the tests of the interface | `PH_WRITE_ANSWERS=1 cargo test --lib signatures` |
| `recognition/*.pdf`, `recognition/*.txt` | Scans of English and Bengali text, 150 dots per inch, a little skew, shaded, blurred and grainy, and what is written on them | Text written for this, drawn by Chromium (Bengali with Noto Sans Bengali, OFL 1.1), then changed with Pillow |
| `application-locked.pdf` | The same form, AES-256, opens without a password, filling in and changes are not allowed, password for the permissions `owner` | pikepdf with `Encryption(user='', owner='owner', R=6)` |
