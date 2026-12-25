# P22 with Parsa and Amir

A private F1 2027 prediction site for two players. Next.js on Vercel, data in Supabase, results from OpenF1 and Jolpica.

## Put it online

You need a free [Supabase](https://supabase.com/dashboard) project and a [Vercel](https://vercel.com) account.

**1. Load the database.** Create an empty Supabase project, then run these in this folder. `link` asks which project.

```powershell
npx supabase@latest login
```
```powershell
npx supabase@latest link
```
```powershell
npx supabase@latest db push --remote
```

If the last one hangs at "Initialising login role", the network is blocking database connections. Try another one, such as a phone hotspot.

Never add `--include-seed`: that file holds test accounts with a public password.

**2. Turn off signup.** In Supabase, under Authentication > Sign In / Providers, switch off "Allow new users to sign up". Leave Email on.

**3. Create the two accounts.** This asks for the three values under Project Settings > API Keys, then both names, emails and passwords. Player 1 is blue and can fix results.

```powershell
npm run setup
```

**4. Deploy.** Push this repository to GitHub, import it in Vercel, paste the whole contents of `.env.hosted` into Environment Variables, and press Deploy.

**5. Connect the results.** Use the production address shown under Domains in Vercel. The longer address of a single deployment is protected, so Supabase can't reach it.

```powershell
npm run setup -- --url https://your-site.vercel.app
```

The 2027 calendar appears within five minutes. `/admin` shows when data was last fetched.

## Work on it locally

Needs Docker Desktop and the Supabase CLI.

```powershell
supabase start
```
```powershell
node scripts/local-env.mjs
```
```powershell
npm run dev
```

| Command | What it does |
|---|---|
| `node scripts/demo.mjs` | Fills the local 2027 season by replaying a real 2026 weekend |
| `npm test` | Scoring, ingestion and other logic |
| `npm run test:db` | Database rules, including attempts to see hidden picks |
| `node scripts/make-seed.mjs` | Rebuilds the driver and team list |

Points live in `src/lib/scoring/rules.ts`. Database functions and data source quirks are described in `docs/contracts.md`.

## Credits

The car is [F1 2026 concept (polygon model)](https://sketchfab.com/3d-models/f1-2026-concept-polygon-model-ea3bde709b1e4dc9b0ec8557d106ed42) by Qvist_designs, used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and slimmed down with `scripts/build-car.mjs`. Track shapes use map data from OpenStreetMap contributors (ODbL), with heights from Open-Meteo (CC BY 4.0, Copernicus elevation data).
