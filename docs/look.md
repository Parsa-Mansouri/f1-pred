# How P22 looks

Read this before touching any screen. It records what Parsa asked for, in the order it matters.

## The feeling
A premium app, not a game and not a scoreboard. The top-five picks page ("Starting grid", `TopListPicker`) is the page Parsa
loves: "the hero is fucking amazing". Every other page takes its materials from it, but not its layout:

- **Paper:** a light page (`bg-night`), light bar on top, dark text.
- **Asphalt:** one mid-grey road surface (`asphalt`) for the picture that leads the page, full width, with white paint lines
  and white text. `PageHeader` puts the title on it and takes the picture as `children`. One asphalt area a page.
- **Cars:** real pictures of the car in each team's paint, big. `carPhoto("tile" | "grid", constructorId, carNumber)`
  gives the front corner (540x240) or the view from above, nose up (320x813). Null for an unknown team: show its colour.
  Use `next/image` with `unoptimized` and the right width and height.
- **Team colour tiles:** `color-mix(in oklab, <team colour> 26%, white)` behind a car or a driver, dark text on top. The
  chosen one turns `bg-chalk text-night`. This is where the colour on a page comes from.

## The one rule: tell everything apart at a glance
Someone glancing for one second must see where each part starts and ends and which one matters. If a page reads as one long
list of similar rows, it is wrong. So on every page:

1. **One lead.** One thing is clearly the biggest: the decision to make, the picture, or the answer. Everything else is smaller.
2. **Each section looks different.** Give it its own shape for its own content (a grid of drivers, a track strip, a pair of
   columns, a chart), not the same row again. After the asphalt, sections alternate `bg-night` and `bg-lift` (`Band`).
3. **Big heading, one-line answer, then the content.** "Where points come from. Parsa gains most on qualifying."
4. **Space separates, lines don't.** No boxes around everything, no hairlines between every row.

## Brand
- **Mark:** `Mark`. The two 2s are two racing lines, one green, one orange: last place on a grid of 22, and two players.
- **Player colours** `parsa` (green) and `amir` (orange) only ever mean that player: a dot, a thin bar, a chart line, a small
  chip. Never a big block, never decoration. Text on them is `text-night`. They lighten by themselves inside `asphalt`.
- **Rivalry stays quiet** ("Parsa +28") except at the reveals, which are the one dramatic moment.
- **Drivers** are shown by their car or their team's colour tile, with the surname. A code only where space is short.
- **Track outlines** (`src/data/outlines.json`, keyed by `placeFor(location).track`) are the picture for a weekend: thin line, no fill.

## Tokens
| Use | Class |
|---|---|
| Page / band or panel / control | `bg-night` / `bg-lift` / `bg-lift-2` |
| Text / quieter text | `text-chalk` / `text-chalk-soft` |
| Road surface | `asphalt`: inside it all of these names switch to their dark versions, so never write a hex or `text-white` |
| Main button | `Button` primary: the text colour, one per screen |
| Titles | `title` (a little wide) |
| Big numbers and names | `big` (scores that change: `big tabular` with `Digits`) |
| Problem / nice surprise | `text-flop` / `text-surprise`, always with a word or icon too |

One typeface, Archivo. Page title 1.75rem on phones, `clamp(2.25rem,3.3vw,4.5rem)` on desktop. Section heading 1.5rem and 2.25rem. Body 1rem.
Small text never under 0.875rem. Weights 400, 500 and `big`; no bold labels, no all-caps, no eyebrow labels, no middle dots.
Radius: `rounded-full` for buttons and chips, `rounded-2xl` for panels, `rounded-plate` for fields.

## Layout
- Phone first: check 360x560, then 390x844, then 1440x800, then 2560x1300.
- Use the full width on desktop. Side by side, not a thin column in the middle: content left, summary or picture right.
  Running text stays under 60 characters a line.
- **Desktop scrolling (Parsa's rule):** a page either fits one screen exactly (`data-fits`, `lg:h-svh`, sizes in `svh`/`vw`) or
  is at least two screens tall. Never a little bit of scroll. Check `scrollHeight` against `innerHeight` at 1440x800 and 2560x1300.
- Gutters: `px-5 lg:px-8`. Bands: `py-10 lg:py-16`. Touch targets at least 44px.
- The main action is in thumb reach on phones (`BottomBar`), and beside the thing it acts on where that is clearer on desktop.

## Motion
Only to answer a touch or show what changed: 150 to 300 ms, `transform` and `opacity`, interruptible. The reveals may go
further. Everything has a still version for `prefers-reduced-motion`.

## Never
Browser-default controls, layout that jumps, F1 or team logos, slanted split halves, huge narrow capitals, cards inside cards,
glow, gradients as decoration, an arrow after a link, or a player's picks before the reveal in anything sent to the browser.
