# Component library: Radix or React Aria

Question from decision D14. Checked 2026-12-22 in the npm registry and on both projects' pages. **Recommendation: React Aria Components.** Nothing is installed or adopted; that needs the owner's approval.

| | Radix (`radix-ui`) | React Aria Components |
|---|---|---|
| Version, date | 1.9.1, 2026-12-17 | 1.23.0, 2026-12-02 |
| Licence | MIT | Apache-2.0 |
| Stable releases in 12 months | 17, after a quiet period from August 2025 to June 2026 | 12 |
| React | 16.8 to 19 | 16.8 to 19 |
| Plain JavaScript | Yes | Yes |
| Looks | None, we style it | None, we style it |
| Tree (S05) | Not listed | Yes, with drag and drop |
| Grid list, page thumbnails (S09) | Not listed | Yes |
| Long lists of 1,000 pages or more | Not listed | Virtualizer |
| Keyboard reordering (S09, S10) | Not listed | Yes |

The chosen design depends on the last four rows. With Radix they would need extra libraries or our own work.

React Aria is made by Adobe. It has no appearance of its own, so using it copies nothing from Acrobat.

## To check in Phase 1

- Its built-in screen-reader messages cover 34 languages, and **Bengali is not among them**. Ph Reader has to supply its own Bengali messages, or test what happens without them.
- Size of the final bundle was not measured.
- Behaviour in the Windows and macOS web views with NVDA and VoiceOver.

Base UI (`@base-ui/react` 1.10.0, MIT) is a third option that was only noted, not compared.

Sources: [React Aria releases](https://react-aria.adobe.com/releases/) · [Radix releases](https://radix-ui.com/primitives/docs/overview/releases) · npm registry pages of both packages.
