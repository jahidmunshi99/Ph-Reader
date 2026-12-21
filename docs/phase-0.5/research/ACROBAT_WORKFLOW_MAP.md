# Acrobat workflow map → Ph Reader (desk research, for owner review)

- **Status:** reviewed. The owner approved the four Batch 1 changes in §5, which are applied. This is not approval of the overall design.
- **Date:** 2026-12-21
- **Why:** The owner wants Ph Reader's menus and tools to be organised as clearly as in Adobe Acrobat. This document maps *where commands live* in Acrobat to where they would live in Ph Reader. It uses Acrobat only as a **workflow and usability reference**, as the project rules require (`AGENTS.md`, design plan §1.3).
- **What we do not copy:** Adobe's visual identity, colours, icons, logos, illustrations, exact labels where they are distinctive (for example "Fill & Sign"), the exact panel proportions, or the overall look. Copying the "look and feel" closely can create trade dress and copyright risk even with small changes. Organising commands by the same *tasks* is normal industry practice and is what this map proposes.

## বাংলা সারসংক্ষেপ

Acrobat-এর হুবহু চেহারা নয়, তাদের **কাজ গোছানোর পদ্ধতি** (কোন কমান্ড কোন মেনু বা টুল গ্রুপে থাকে) Ph Reader-এ নেওয়া হবে। ফলে Acrobat ব্যবহারকারীরা কমান্ড প্রত্যাশিত জায়গায় পাবেন, কিন্তু Ph Reader-এর রং, আইকন ও লেআউট নিজস্ব থাকবে। নিচের সারণিতে দেখানো হয়েছে Acrobat-এ প্রতিটি কাজ কোথায় থাকে এবং Ph Reader-এর A, B, C তিন ধারায় তা কোথায় থাকবে। শেষে Batch 1 মকআপে কী কী পরিবর্তন প্রস্তাব করা হচ্ছে তা আছে। আপনার অনুমোদন ছাড়া কোনো মকআপ বদলানো হবে না।

---

## 1. How Acrobat organises its interface (two generations)

Acrobat's interface changed in 2023. Both versions matter, because users know one or the other.

### 1.1 Classic Acrobat DC (2015–2023, still selectable for a while)

| Area | What it holds |
|---|---|
| Menu bar | File, Edit, View, Sign (later E-Sign), Window, Help |
| Top-level views | **Home** (recent files, starred, scans, shared), **Tools** (the "Tools Center": a grid of every tool grouped by task), then one tab per open document |
| Common toolbar | Save, print, email/share, search, page navigation, zoom, selection/hand |
| Right-hand tools pane | Shortcuts to favourite tools (customisable) |
| Left navigation pane | Page thumbnails, bookmarks, attachments, layers, signatures, and more |
| Tool behaviour | Opening a tool shows its **secondary toolbar** above the document and often a tool-specific right pane. Closing the tool returns to reading. |

### 1.2 Current Acrobat (the "new Acrobat", 2023 onwards)

| Area | What it holds |
|---|---|
| **Menu** (☰, top-left on Windows) | One menu that combines File, Edit and View commands on Windows. On macOS the native File, Edit and View menus remain. |
| Global top bar | Document tabs and the Home tab. Search, save, print and share on the right. |
| **All tools** pane (left) | A single entry point to every tool, grouped by task |
| **Quick tools** toolbar (left, floating) | A short, customisable set of frequent actions: comment, highlight, draw, add text, fill and sign |
| Right-hand panel | Navigation (bookmarks, page thumbnails, comments and similar) at the top. Zoom and view options at the bottom. |
| Document pane | Page centred. Context menus and a contextual toolbar appear near the selected content. |
| Tool behaviour | Choosing a tool opens its options in the left pane and a contextual toolbar. The tool is closed or exited to return to reading. |

The move of the navigation panel to the right is one of the most criticised parts of the new layout in Adobe's own feedback forum. Ph Reader should keep navigation on the **left** (see §4).

### 1.3 Acrobat's task grouping (All tools / Tools Center)

Simplified to the groups that matter for Ph Reader. Names are paraphrased.

| Acrobat task group | Typical tools |
|---|---|
| Create and convert | Create PDF (from files, images, scanner), Export PDF (Word, Excel, images, text), Combine files |
| Edit | Edit text and images, add text, add images, links, headers and footers, watermark, background |
| Organise | Organize pages (insert, delete, rotate, extract, replace, split), Combine files, Compress / optimise |
| Comment and review | Highlight, sticky note, draw, shapes, stamps, comment list, share for review |
| Forms and signatures | Fill and sign, prepare a form, request e-signatures, certificates and digital IDs |
| Protect | Password protect, encrypt, redact, remove hidden information, protect with certificates |
| Scan and OCR | Recognise text in scanned documents, enhance scans |
| Print and production | Print, print production, preflight (professional) |
| Other | Compare files, measure, rich media, accessibility checker, AI assistant, PDF Spaces |

## 2. Command map: Acrobat → Ph Reader (1.0 scope only)

Items outside the approved 1.0 scope are marked "after 1.0", and no space is designed for them now.

| Task | Where it is in Acrobat | Ph Reader A (Ribbon) | Ph Reader B (Tool hub) | Ph Reader C (Workspace rail) |
|---|---|---|---|---|
| Open, save, save a copy, print, properties, close | File menu / ☰ Menu; save and print also in the top bar | **File** menu (Alt, F); Save and Print in quick access | **☰ Menu** at top-left; Save and Print in the top bar | **☰ Menu** at the top of the rail (proposed); Save and Print in the top bar |
| Recent files | Home | Home tab + File → Open recent | Home tab + ☰ → Open recent | Library workspace + ☰ |
| Find in document | Top-bar search / Ctrl+F | Find box + Ctrl+F | Search field + Ctrl+F | Palette + Ctrl+F (find bar) |
| Page thumbnails, outline, attachments, layers | Left pane (classic) / right panel (new) | Left pane tabs | Left drawer | Left navigator + inspector |
| Zoom, fit, layout, rotate view, full screen | View menu; bottom-right view controls | **View** tab + status bar | Floating page controls + View options | Read workspace toolbar |
| Highlight, underline, note, draw, shapes, stamps | Comment tool; Quick tools | **Comment** tab | **Comment** tool | **Review** workspace |
| Add text and images (no existing-text editing in 1.0) | Edit a PDF | **Edit** tab | **Edit** tool | **Edit** workspace |
| Insert, delete, rotate, extract, reorder pages | Organize pages | **Pages** tab | **Organize pages** tool | **Organize** workspace |
| Combine and split | Combine files; Organize → Split | **Pages** tab → Combine / Split | **Combine files** tool | **Organize** workspace |
| Headers, footers, page numbers, watermark | Edit a PDF → more | **Pages** tab | **Organize pages** tool → More | **Organize** workspace |
| Fill forms | Fill & Sign | **Forms** tab | **Fill forms** tool | **Edit** workspace (forms inspector) |
| Visual signature (not digital) | Fill & Sign → Sign yourself | **Forms** tab → Visual signature | **Fill forms** tool → Visual signature | **Protect** workspace → Signatures |
| Verify signatures | Signature panel and banner | **Protect** tab + signature banner | **Signatures** tool + banner | **Protect** workspace |
| Password, encryption, permissions | Protect a PDF | **Protect** tab | **Protect** tool | **Protect** workspace |
| Redact | Redact a PDF | **Protect** tab → Redact | **Redact** tool | **Protect** workspace |
| Remove hidden information / metadata | Protect → Remove hidden information | **Protect** tab | **Protect** tool | **Protect** workspace |
| OCR (English, Bengali) | Scan & OCR | **Tools** tab → Recognise text | **Recognise text** tool | **Process** workspace |
| Export to images or text; create from images | Export a PDF; Create a PDF | **File** → Export, **Tools** tab | **Convert** tool | **Process** workspace |
| Office conversion (LibreOffice if installed) | Export a PDF / Create a PDF | **Tools** tab | **Convert** tool | **Process** workspace |
| Optimise / compress (basic, qpdf) | Compress a PDF | **Tools** tab | **Optimise** tool | **Process** workspace |
| Preferences | Edit → Preferences / ☰ Menu | File → Settings | ☰ → Settings | Rail → Settings |
| Help, about, licences | Help menu | File → Help | ☰ → Help | Rail → Help |
| E-sign requests, AI assistant, compare, measure, PDF Spaces, Bates, print production | various | after 1.0 | after 1.0 | after 1.0 |

## 3. What Ph Reader adopts from Acrobat's organisation

1. **One task vocabulary everywhere.** The same task groups in the same order in every direction: *Comment, Edit, Organize pages, Fill forms, Protect, Recognise text, Convert*. In A they are ribbon tabs, in B they are Tools-hub groups, in C they are workspaces. Users who know Acrobat will find each task where they expect it.
2. **A Home tab before the document tabs**, holding recent files and quick tools. All three directions already do this.
3. **A single ☰ Menu at top-left on Windows** for File, Edit and View commands (Open, Save, Save a copy, Print, Properties, Settings, Help). B already has it. The proposal adds it to C and keeps A's File menu (same contents). On macOS the native menu bar stays.
4. **Tools open with a contextual toolbar and are exited explicitly.** This matches B exactly and is how Acrobat behaves.
5. **A small customisable quick-tools set** for frequent actions (highlight, comment, draw, add text). C already has a quick-access set. B would get a compact quick-tools strip.
6. **View controls grouped together near the page** (zoom, fit, layout, rotate), like Acrobat's bottom-right controls. B's floating page controls already do this.

## 4. Where Ph Reader deliberately differs

| Topic | Acrobat | Ph Reader | Reason |
|---|---|---|---|
| Navigation panel side | Right (new Acrobat) | **Left** | Classic Acrobat, browsers and most readers use the left. It is one of the most criticised changes in Adobe's feedback forum. |
| Brand and colour | Adobe red | Ph Reader's own accent and mark | Identity and legal risk |
| Icons | Adobe's icon set | Lucide-based plus custom PDF icons | Licence and identity |
| Labels | "Fill & Sign", "Scan & OCR", … | "Fill forms", "Recognise text", … | Avoid distinctive wording; plainer language that translates better into Bengali |
| Visual signature | "Sign yourself" | "Visual signature — not a digital signature" | Honesty about what 1.0 provides (decision record) |
| Online, AI and cloud features | Built in | None in 1.0 (offline-first) | Privacy model |

## 5. Changes to the Batch 1 mockups (approved by the owner on 2026-12-21 and applied)

| Screen | Proposed change | Directions |
|---|---|---|
| S01 shell | Add **☰ Menu** at top-left of C. Use one task order everywhere: A ribbon tabs become Home · Comment · Edit · Pages · Forms · Protect · Tools · View (already matches), B Tools-hub groups are reordered to match, C rail stays Library · Read · Review · Edit · Organize · Protect · Process. | B, C |
| S01 / S04 (B) | Add a compact **quick-tools strip** (highlight, comment, draw, add text, customise ⋯) at the left edge of the canvas, and keep floating page controls for view settings. This is B's equivalent of Acrobat's Quick tools, in Ph Reader's style. | B |
| S03 Home | Rename "Popular tools" to the shared task names and order. A's Quick actions and C's "Open in" follow the same names. | A, B, C |
| S06 commands | B's Tools hub groups become exactly: Comment · Edit · Organize pages · Fill forms · Protect · Recognise text · Convert. A's File menu and the new ☰ Menu get identical contents, so the help text can be shared. | A, B, C |
| S05 navigation | No change: keep navigation on the left in all directions. | — |

**Direction B is closest to Acrobat's current workflow** (task hub, contextual toolbar, quick tools, view controls near the page). If the owner wants an Acrobat-like workflow, B with the changes above is the recommended base. A and C remain available for comparison, as the design plan requires.

## Sources

- Adobe, "Learn about the new Acrobat": https://helpx.adobe.com/acrobat/learn-new-acrobat.html
- Adobe, "Workspace basics": https://helpx.adobe.com/acrobat/using/workspace-basics.html
- Adobe, "Explore Acrobat tools" (help index of task groups): https://helpx.adobe.com/acrobat/using/explore-acrobat-tools.html
- Adobe Community, "Learn about new Acrobat" (layout: Menu, All tools, Quick tools, right rail): https://community.adobe.com/questions-9/learn-about-new-acrobat-1285554
- Adobe Acrobat feedback forum, "Pages should be on left, tools on right": https://acrobat.uservoice.com/forums/590923-acrobat-for-windows-and-mac/suggestions/47223995-came-here-to-say-how-much-i-hate-the-new-look-pag
- WPS, description of the new Acrobat Pro layout: https://www.wps.com/office-quick-solution/pdf-troubleshooting/why-is-the-new-adobe-acrobat-pro-interface-different-fixes-and-alternatives/

**Limits of this research:** Adobe's help pages returned mostly navigation indexes, so the Classic DC layout (§1.1) and some tool names are summarised from general knowledge of the product, confirmed only in outline by the sources above. Acrobat's labels change between releases. Before Batch 6 the map should be checked once against a current Acrobat installation, by the owner or a tester. No Adobe screenshots or assets are used or stored in this repository.
