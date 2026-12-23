# Test files

`tests/pdf-builder.js` makes most PDFs while the tests run. Only what it cannot make is kept here.
All of it was made for this project; nothing comes from someone else's document.

| File | What it is | Made with |
|---|---|---|
| `password-is-open-sesame.pdf` | 2 pages, AES-256, password `open sesame` | `numberedPdf(2, 'secret')`, then pikepdf (qpdf) with `Encryption(user='open sesame', owner='the owner', R=6)` |
