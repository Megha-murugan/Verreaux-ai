# Verreaux AI { AI-Assisted but Human-Verified Code Review Tool }

A browser-based tool that reviews Python code with custom rule-based static analysis. The submitted code is never executed, and a human reviewer accepts or rejects each suggestion.
### Visit site at : https://megha-murugan.github.io/Verreaux-ai/

## Features
- Custom rules, with no linters, analysis libraries or AI APIs at runtime
- Line number, issue type, severity, explanation and suggested action for every issue
- Accept or reject each suggestion (rejection requires a reason)
- Final report showing each decision, including issues not yet reviewed

## How to run
Download or clone the project and open `index.html` in a browser. No installation or server is needed.

1. Paste Python code.
2. Click **Review Code**.
3. Accept or reject each issue.
4. Click **Finalize Report**.

## Rules
| Rule | Severity | What it flags | Why it matters |
|---|---|---|---|
| Unused Variable | Low | A variable assigned but not referenced on another line | Clutter or unfinished logic |
| Redundant Loop | Medium | `range(1)`, `range(0, 1)` or a one-item list | The loop is unnecessary |
| Maximum Nesting Depth | Medium | Code more than 3 indent levels deep | Hard to read and maintain |
| Function Length | Medium | A function body over 30 lines, excluding blanks and `#` comments | Hard to test and debug |
| Range Len | Low | `range(len(x))` where the index is only used on `x` | Direct iteration is clearer |
| Unused Loop Variable | Low | A loop variable not used in the loop body | Misleads the reader |

## Files
| File | Purpose |
|---|---|
| `index.html` | Page structure |
| `style.css` | Styling |
| `app.js` | Reads the code and applies the rules |
| `reporter.js` | Builds the issue cards and final report |
| `ui.js` | Handles review, accept and reject actions |

Flow: Python code → `app.js` → `reporter.js` → human review → final report

## Known limitations
- Python only.
- Uses line and text patterns rather than a full syntax tree, so results can be wrong or incomplete.
- Text inside strings and docstrings may be mistaken for code.
- Rejection reasons are displayed without HTML escaping.
- Decisions are lost when the page is reloaded.

## Team
- Megha Murugan : backend and detection logic (app.js). The logic runs in the browser, so there is no server and API.
- Mhaske Deepti : frontend and design (index.html, style.css, reporter.js, ui.js).

## AI assistance
AI (Claude) was used to help generate and explain code in this project. The detection rules are custom, and the tool calls no AI service when it runs.
