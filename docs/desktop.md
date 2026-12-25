# Desktop layouts

The screens were built for phones and then stretched. This pass makes them use a big monitor properly. The owner's monitor is 2560x1440 and their complaint was: "it's only taking the very middle of my monitor, you're not using the space". Stretched rows with a metre of nothing in the middle are the same mistake.

## Rules
- **Phones must not change.** Below `lg` (64rem) keep every class as it is, and check 360x560 and 390x844 still look the same. Add `lg:`, `xl:` and `2xl:` variants, or restructure so the phone result is identical.
- **Use the space for content, not for stretching.** Put sections side by side, show things a phone hides behind a tap, and give the important thing a bigger size. Lists of short rows become columns or a grid. Keep running text under 65 characters a line.
- **Fill the first screen.** At 2560x1300 and 1440x800 the first view should be full and balanced, with no large dead area and nothing important below the fold that could sit beside something else.
- Full-bleed colour (the two players' halves) goes edge to edge. Everything else uses the `gutter` utility instead of `px-4` for page-edge padding (16px on phones, 40px from `lg`, 64px from `2xl`).
- Order in the HTML stays the phone order, so keyboard and screen reader order still make sense. Place with grid.
- Avoid `position: sticky` side panels taller than the window. The bottom bar is about 5.5rem tall and always at the foot on every size.
- Mouse users get hover states (`hover:` is already limited to devices that hover) that never change size or weight.
- Parsa is always left and cobalt, Amir always right and marigold. Marigold is only a fill. No cards in cards, uppercase labels, eyebrows, gradients, emoji or arrows in buttons, and no new shadows.
- Zero layout shift, 44px targets, visible focus, reduced motion respected.

## Checking
- The site runs on port 3100 in demo mode: no login, no Docker, no database. Data is in memory (`src/lib/supabase/demo.ts`): rounds 1 to 8 are finished (8 has votes under way), round 9 is open with Amir already locked, later rounds are open and empty. Your clicks change it for everyone, so use only the rounds you were given for locking anything.
- Do not start, stop or restart the server, run `next build`, touch Docker, install packages, or commit.
- Use the built-in browser (`mcp__Claude_Browser__*`, load with ToolSearch if needed). Others share it: open your own tab with `tabs_create`, pass `tabId` on every call, close it at the end. Never touch the tab called `seed`: the owner is watching it.
- Look at screenshots at 2560x1300, 1440x800, 1024x768, 390x844 and 360x560. Judge them honestly and iterate.
- Edit only your own files. If a shared file needs something, say so in your report.
- Finish with `npx tsc --noEmit` and `npx eslint <your files>`.
