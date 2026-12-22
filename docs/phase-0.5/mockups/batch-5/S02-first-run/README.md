# S02 — First run and onboarding (Batch 5)

**Owner's choice (2026-12-22): 2**

All three alternatives sit inside the hybrid shell. For owner review; not an approved design.

## 1 — Setup wizard (`1-setup-wizard/`)

- **Layout:** A dialog with four numbered steps (Language, Appearance, Updates and privacy, Default PDF app) and a summary. **Skip setup** keeps the safe defaults.
- **Strength / cost:** Every choice is seen and explained. It stands between the user and the first PDF. The main frame shows step 3, because the update consent is required.

## 2 — One welcome card (`2-welcome-card/`)

- **Layout:** Home shows one card with all choices already set to safe defaults, and a drop area below. **What is sent?** opens the network details in place.
- **Strength / cost:** One press to start, with nothing hidden. Fuller than a single wizard step.

## 3 — Questions in place (`3-in-place-questions/`)

- **Layout:** No setup. Language and theme come from Windows and can be changed from a strip at the bottom. The update question is a banner that stays until answered. The default-app question appears when a PDF is first opened from File Explorer.
- **Strength / cost:** Fastest start. The banner takes space until answered and may be ignored; until then checks stay off.

## Rules in every alternative

- Automatic update checks are **never pre-selected** (decision D12). In 3, both answers have equal weight and checks stay off until the user answers.
- What is contacted, what is sent and what is never sent is shown next to the choice.
- Bengali is preselected when Windows runs in Bengali; otherwise English.
- Windows lets only the user set the default PDF app. Ph Reader opens the Windows Settings page and never claims to do it itself.
- Everything can be changed later in Settings.

## Extra frames

| Frame | Shows |
|---|---|
| `S02-1-dark-standard-state-step-2-appearance` | Step 2: theme and spacing |
| `S02-1-light-standard-bengali` | Bengali UI |
| `S02-1-light-standard-state-step-1-language` | Step 1: language, preselected from Windows |
| `S02-1-light-standard-state-step-4-default-app` | Step 4: how to make Ph Reader the default PDF app |
| `S02-1-light-standard-state-summary` | Summary before starting |
| `S02-2-light-standard-bengali` | Bengali UI |
| `S02-2-light-standard-state-what-is-sent` | Network details opened |
| `S02-3-light-standard-bengali` | Bengali UI |
| `S02-3-light-standard-state-default-app-prompt` | Default-app question on a PDF opened from File Explorer |
| `S02-3-light-standard-state-what-is-sent` | Network details opened |

## Accessibility and keyboard

All choices are ordinary radio buttons, checkboxes and buttons in reading order. The wizard announces “step 3 of 4”. Changing the language does not move focus.

## macOS

“From Windows” becomes “from macOS”, and the default-app help points to Finder’s Get Info. Not drawn in this batch.
