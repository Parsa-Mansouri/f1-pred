# Building the screens

Read first: `CLAUDE.md`, `docs/contracts.md`, `src/lib/types.ts`, `src/lib/view.ts`, `src/lib/labels.ts`, `src/lib/data/{season,actions,errors}.ts`, `src/lib/scoring/score.ts` (exports), everything in `src/components/ui`, and the finished weekend hub `src/app/weekend/[round]/page.tsx`, which sets the house pattern.

## Pattern
- Pages are Server Components. Load with `getSeason()`, `getWeekend(params.round)`, `getScores()`. Pass only what a Client Component needs, and never anything the bundle left out.
- Change things only through `src/lib/data/actions.ts`. Each returns `{ok}` or `{ok: false, message}`; show `message` as is. Success refreshes the route by itself.
- Never show something as locked, voted or saved before the server confirms it.
- Every route folder needs its own `loading.tsx` (reuse `PageSkeleton`, or shape one like the page). Without it Next.js reports a blocking route in the dev overlay; end with zero issues there. This Next.js version has Cache Components on: read `node_modules/next/dist/docs` before using an API you half remember.
- Weekend routes already sit inside `Screen`. Other routes wrap themselves in it.
- Add `<LiveRefresh waiting={...} />` where the other player or a result can change the page.
- Player 1 is always left and green (`parsa`), player 2 always right and orange (`amir`), on both phones. Say names, not "you" and "them", wherever the two sides are compared.

## Look
`docs/look.md`, all of it.

## Checking your work
- A shared dev server runs on port 3100 with made-up data in memory (`PIT_BOARD_DEMO`), already signed in. Don't start another, don't stop it, and don't run `next build`.
- Use the built-in browser (`mcp__Claude_Browser__*`). Others share it: open your own tab with `tabs_create`, pass your `tabId` on every call, and close it when done.
- Look at your screens at 360x560, 390x844, 1440x800 and 2560x1300, and fix what looks off. Check keyboard use, focus after dialogs, reduced motion, long names, and that nothing shifts.
- Edit only your own files. Don't add packages. Don't commit.
- Finish with `npx tsc --noEmit` and `npx eslint <your files>`.

Report in under 200 words: what you built, what you checked in the browser, what is unverified, and anything you need from shared files.
