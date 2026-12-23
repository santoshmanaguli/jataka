# Jataka

A private, self-hosted book of kundlis. Save birth details once and read the full chart on any device.

- **Charts:** D1 to D60 (19 vargas), South and North Indian styles, Sripati chalit
- **Timing:** Vimshottari to five levels, Yogini, transits, Sade Sati and Dhaiya
- **Strength:** Shadbala with Ishta and Kashta, Ashtakavarga, Vimshopaka, Panchadha maitri
- **Also:** yogas, Mangal dosha, Jaimini karakas and arudhas, upagrahas, panchanga, choghadiya, Ashtakoota matching

## How it is built

| Part | Choice |
|---|---|
| App and API | Next.js on Vercel, functions in Mumbai (`bom1`) |
| Calculation | Swiss Ephemeris (WebAssembly, Moshier model), on the server in `lib/astro` |
| Storage | Private Vercel Blob, or Postgres when `DATABASE_URL` is set (`lib/store.ts`) |
| Security | One owner, scrypt passphrase, signed HttpOnly cookie, AES-256-GCM on everything stored |

## Run it

```sh
npm install
cp .env.example .env.local   # fill in APP_SECRET and SETUP_CODE
npm run dev
npm test
```

Without a connected store, development data goes to an encrypted file in `.data/`.

## Deploy to Vercel

1. Create a private GitHub repository called `jataka` and push this folder to it.
2. In Vercel: Add New, Project, import `jataka`. Before pressing Deploy, add two environment variables: `APP_SECRET` (run `openssl rand -base64 48`) and `SETUP_CODE` (any long random text). Keep a copy of `APP_SECRET`.
3. In the project's Storage tab, create a **private** Blob store in Mumbai and connect it, or create a Neon Postgres database and connect that instead. Redeploy.
4. Open the site, enter the setup code and choose your passphrase.
5. To check it, open `/api/health`: it reports whether calculations and storage work.

## The Claude artifact copy

`node artifact/build.mjs` builds the same app into `artifact/dist` to run as a private Claude artifact. There, calculations run in the browser and charts are kept in the artifact's database. Backups move freely between the two.

## Move to Postgres

1. In the app: Settings, Download backup.
2. In Vercel: Storage, create a Neon database and connect it to this project. That adds `DATABASE_URL`.
3. Redeploy. The tables are created on first use.
4. Set a new passphrase with the setup code, then Settings, Restore from backup.

## Reset a forgotten passphrase

Change `SETUP_CODE` in Vercel, redeploy, and choose "Set up with a new code" on the sign-in screen. Charts are kept. Never change `APP_SECRET`: saved charts cannot be read without it.

## Conventions

- Lahiri ayanamsa and mean nodes by default; Pushya-paksha, KP, Raman and true nodes in Settings.
- Houses by sign from Lagna. Dasha year of 365.25 days. Parashari D2.
- Ashtakavarga follows the BPHS tables. Eight chara karakas.
- Not included yet: Chara and other rashi dashas, Ashtottari, Bhava bala, varshaphal, KP sub-lords.

## Licence

AGPL-3.0-or-later, as Swiss Ephemeris requires. If you let other people use a hosted copy, you must offer them its source.
Place data: GeoNames, CC BY 4.0 (through Open-Meteo on the server, bundled in `artifact/places.json`).
