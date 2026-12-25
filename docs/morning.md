# Morning notes, 26 December 2026

The redesign is finished on this PC, on `main`. It is **not pushed**: say the word and it goes up.

To see it, run `npm run demo -- -p 3100` and open http://localhost:3100. It uses made-up results and needs no login.

## Look at these first
1. **Home:** both cars race on the next circuit. Try Garage, Season and Last race at the top.
2. **A reveal:** /weekend/8/reveal/race_top5
3. **The verdict page:** /weekend/8/verdict
4. **P-What:** /weekend/12/p-what
5. **Picking:** /weekend/10/pick/race_top5
6. **Sign in:** /login

## What I decided while you slept
- **Two cars, not more.** At your monitor's size the graphics chip already needs about 11 of the 16.7 ms it has per frame. A third car risks choppiness.
- **Racing line:** cars take the inside of corners, slow down for them and stay close to each other.
- **All 24 circuits** are traced from real position or map data, with hills. The scenery fits each place but isn't a copy of it.
- **Branding:** the P22 mark, where the two 2s are racing lines in your green and Amir's orange. Dark, quiet pages and one typeface.
- **Account menu:** title picks, admin, credits and sign out are behind one icon at the top right.
- **The big drama is only at the reveals and in P-What.** Everything else stays calm.

## Matte paint
I couldn't make it fail again, so I can't promise I found your exact problem. I did fix two things that could cause it: matte paint not drawing at all, and settings left over from the previous circuit when you switch views. Matte works on the finished production build and in the garage. If it still fails, press Ctrl+F5 and send me a screenshot.

## Not checked
- A real phone. I only imitated phone sizes.
- Saving a car, or anything else, through the live site with a real sign-in.
- Reduced motion, screen readers and a full keyboard run.
- The database tests that need Docker.

## Next
1. Tell me what you don't like.
2. Tell me to push.
3. Import the repo on Vercel, then follow README.md from there.
