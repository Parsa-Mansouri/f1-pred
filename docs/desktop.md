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

## The standard: hierarchy first
The owner called the first version "text dumped everywhere" and "floating text". **/weekend/8/verdict is the page they should all live up to.** Open it at 2560x1300 and 390x844 and read its code before designing yours. This section wins over anything above that sounds more timid, and it applies to phones too: where the phone layout is floating text, fix that as well.

- **Decide the reading order before writing code**: the one thing this screen is about, then the comparison, then the numbers behind it, then everything else. Write it down in your report.
- **Four text sizes that are clearly different**, never a page of near-equal lines. From `lg`: hero numbers 8rem and up, the subject of a block 4 to 6rem, section titles 3.75 to 4.5rem, body 1 to 1.25rem. On phones: 4.5rem, 2 to 3rem, 2.25rem, 1rem. Small grey text is only for labels attached to a number and short notes.
- **Nothing floats.** Text belongs to a solid block of colour or a clear column with a strong left edge. What belongs together touches; what doesn't is well apart. Prefer filled blocks (cobalt, marigold, ink, white) that butt against each other over outlined boxes with gaps.
- **Colour carries meaning at scale**: a player's content sits on that player's colour, flop on red, surprise on green, outcomes and "what happens next" on ink, team colours on anything about a team or driver.
- **Numbers are numbers**: set them large in the display face with a small label beneath, never inside a sentence. Compare with facing bars.
- **The seam** is the signature: use `Seam` from src/components/ui/Seam.tsx for the main head-to-head score at the top of a screen (see src/components/verdict/ScoreBand.tsx, which you may import). One per screen.
- Surnames big with the first name small above, not three-letter codes, wherever there's room.
- After each screenshot ask: could a stranger say in two seconds what this screen is about and what to do? If not, change the hierarchy, not the padding.
