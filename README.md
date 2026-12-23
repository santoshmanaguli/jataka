# Jataka

A free Vedic birth chart calculator that people can read and AI models can use.

- **Charts:** D1 to D60 (19 vargas), South and North Indian styles, Sripati chalit
- **Timing:** Vimshottari to five levels, Yogini, transits, Sade Sati and Dhaiya
- **Strength:** Shadbala with Ishta and Kashta, Ashtakavarga, Vimshopaka, Panchadha maitri
- **Also:** yogas, Mangal dosha, Jaimini karakas and arudhas, upagrahas, panchanga, choghadiya, Ashtakoota matching

## For AI models and agents

| Way in | Address |
|---|---|
| Guide for models | `/llms.txt` |
| Whole kundli as text | `/kundli?date=1947-08-15&time=00:00&place=New%20Delhi` |
| Dasha periods, matching, panchanga, towns | `/dasha`, `/match`, `/panchanga`, `/places` |
| MCP server (Streamable HTTP, no sign-in) | `/mcp` |
| OpenAPI, for Custom GPT actions | `/openapi.json` |
| Setup guide for people | `/ai` |

All of these come from one list of tools in `lib/agent.ts`.

## How it is built

| Part | Choice |
|---|---|
| App and API | Next.js on Vercel, functions in Mumbai (`bom1`) |
| Calculation | Swiss Ephemeris (WebAssembly, Moshier model), on the server in `lib/astro` |
| Charts of guests | In their own browser |
| Charts of signed-in people | Private Vercel Blob, or Postgres when `DATABASE_URL` is set (`lib/store.ts`) |
| Security | scrypt passphrases, signed HttpOnly cookies, AES-256-GCM on stored charts |

## Run it

```sh
npm install
npm run dev
npm test
```

It works with no settings. To turn on accounts, copy `.env.example` to `.env.local` and fill in `APP_SECRET`.

## Turn on accounts in Vercel

1. Project, Settings, Environment Variables: add `APP_SECRET`, for example from `openssl rand -base64 48`. Keep a copy: saved charts cannot be read without it.
2. Project, Storage: create a **private** Blob store, or a Neon Postgres database, and connect it to the project.
3. Redeploy. `/api/health` then shows which storage accounts use.

To change storage later, download a backup in Settings first and restore it after signing up again.

## Conventions

- Lahiri ayanamsa and mean nodes by default; Pushya-paksha, KP, Raman and true nodes are options.
- Houses by sign from Lagna. Dasha year of 365.25 days. Parashari D2.
- Ashtakavarga follows the BPHS tables. Eight chara karakas.
- Not included yet: Chara and other rashi dashas, Ashtottari, Bhava bala, varshaphal, KP sub-lords.

## Licence

AGPL-3.0-or-later, as Swiss Ephemeris requires. Anyone who hosts a changed copy must offer its source.
Place data: GeoNames, CC BY 4.0, bundled in `data/places.json`, with Open-Meteo search for smaller villages.
