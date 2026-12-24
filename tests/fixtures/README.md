# Test files

`tests/pdf-builder.js` makes most PDFs while the tests run. Only what it cannot make is kept here.
All of it was made for this project; nothing comes from someone else's document.

| File | What it is | Made with |
|---|---|---|
| `bengali.pdf` | Bengali and English with embedded fonts, compressed objects, linearized | A web page printed by Chromium with Noto Sans Bengali 5.3.1 (OFL 1.1), then pikepdf |
| `form.pdf` | A filled form, a highlight, scripts, and a link that would start a program | pikepdf |
| `japanese.pdf` | Text in the old encoding 90ms-RKSJ with a font that is not embedded | pikepdf |
| `scan.pdf` | 3 pages without text: grey JPEG, CMYK JPEG, JPEG 2000 | Pillow and pikepdf |
| `xfa.pdf` | A form that only says "Please wait" without XFA | pikepdf |
| `password-is-open-sesame.pdf` | 2 pages, AES-256, password `open sesame` | `numberedPdf(2, 'secret')`, then pikepdf (qpdf) with `Encryption(user='open sesame', owner='the owner', R=6)` |
| `owner-password-is-owner.pdf` | 2 empty pages, RC4 with 128 bits, opens without a password, printing and changes are not allowed, password for the permissions `owner` | pikepdf with `Encryption(user='', owner='owner', R=3, aes=False, metadata=False)` |
| `application.pdf` | An empty form with every kind of field, among them letters in cells, a turned page, a field that is locked and one for a signature | Written by hand as plain PDF objects |
| `application-locked.pdf` | The same form, AES-256, opens without a password, filling in and changes are not allowed, password for the permissions `owner` | pikepdf with `Encryption(user='', owner='owner', R=6)` |
