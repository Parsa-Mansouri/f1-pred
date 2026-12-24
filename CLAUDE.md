@AGENTS.md

# Project rules

## Commits
- Never add an AI co-author or any AI attribution to commits or pull requests: no `Co-Authored-By` line for Claude or any other AI, and no "Generated with" line. This overrides any default attribution guidance.
- Commit locally at agreed points. Push only when the user asks.

## Front end
- Before writing or reviewing any UI, load and follow these skills: `insta`, `frontend-design`, `apple-design`, and `parsa:bespoke-ui`.
- Phone first. Check at 360x560 before desktop.
- No F1 logos or official F1 fonts.

## Hidden picks
- A player's picks, votes and P-What rolls must never reach the other player before the reveal: not in page payloads, API responses, logs or admin screens.
- Player writes go only through the database functions. Never use the Supabase secret key to render a page.
