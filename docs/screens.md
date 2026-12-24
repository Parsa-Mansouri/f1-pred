# Building the screens

Read first: `CLAUDE.md`, `docs/contracts.md`, `src/lib/types.ts`, `src/lib/view.ts`, `src/lib/labels.ts`, `src/lib/data/{season,actions,errors}.ts`, `src/lib/scoring/score.ts` (exports), everything in `src/components/ui`, and the finished weekend hub `src/app/weekend/[round]/page.tsx`, which sets the house pattern. The approved plan and rules: `C:\Users\MnS\.claude\plans\so-hear-me-out-clever-mist.md`.

## Pattern
- Pages are Server Components. Load with `getSeason()`, `getWeekend(params.round)`, `getScores()`. Pass only what a Client Component needs, and never anything the bundle left out.
- Change things only through `src/lib/data/actions.ts`. Each returns `{ok}` or `{ok: false, message}`; show `message` as is. Success refreshes the route by itself.
- Never show something as locked, voted or saved before the server confirms it.
- Every route folder needs its own `loading.tsx` (reuse `PageSkeleton`, or shape one like the page). Without it Next.js reports a blocking route in the dev overlay; end with zero issues there. This Next.js version has Cache Components on: read `node_modules/next/dist/docs` before using an API you half remember.
- Weekend routes already sit inside `Screen`. Other routes wrap themselves in it.
- Add `<LiveRefresh waiting={...} />` where the other player or a result can change the page.
- Player 1 is always left and cobalt, player 2 always right and marigold, on both phones. Say names, not "you" and "them", wherever the two sides are compared.

## Look
Pit board: plates in slots, big condensed numbers, quiet surroundings. One main action per screen, at the bottom. Reuse the kit; if a component is missing something, say so in your report instead of editing it or making a second one. No cards in cards, uppercase labels, eyebrows, decorative icons, gradients, emoji or arrows in buttons. Copy is plain, short and in sentence case, and says what happens. Marigold is only a fill. Flop and surprise colours never go on a player's half.

## Checking your work
- A shared dev server is already running on port 3100. Don't start another, don't stop it, and don't run `next build`.
- Sign in as player one at `http://localhost:3100/kit/as?player=one` and as player two at `http://127.0.0.1:3100/kit/as?player=two`. The different hosts keep both signed in at once.
- Use the built-in browser (`mcp__Claude_Browser__*`). Other agents share it: open your own tab with `tabs_create`, pass your `tabId` on every call, and close it when done.
- Look at your screens at 360x560, 390x844 and 1280x800, and fix what looks off. Check keyboard use, focus after dialogs, reduced motion, long names, and that nothing shifts.
- The database holds demo data: round 1 is finished with votes under way, round 2 locks its qualifying within 2 hours of when it was loaded, and later rounds are open. Only write to the rounds assigned to you. Never run `scripts/demo.mjs` or `supabase db reset`. You may read or adjust your own rounds with `docker exec -i supabase_db_f1-pred psql -U postgres`.
- Edit only your own files. Don't add packages. Don't commit.
- Finish with `npx tsc --noEmit` and `npx eslint <your files>`.

Report in under 200 words: what you built, what you checked in the browser, what is unverified, and anything you need from shared files.
