# Jataka

A free Vedic birth chart calculator that people can read and AI models can use.

- **Charts:** D1 to D60 (19 vargas), South and North Indian styles, Sripati chalit
- **Timing:** Vimshottari to five levels, Yogini, transits, Sade Sati and Dhaiya
- **Strength:** Shadbala with Ishta and Kashta, Ashtakavarga, Vimshopaka, Panchadha maitri
- **Pregnancy:** Adhana (conception) and Prashna charts with the Brihat Jataka 4.11–4.12 rules on a boy or a girl, checked over a span when the moment is not known
- **Compare:** any two charts side by side, saved or Adhana or Prashna, with any divisional chart
- **Also:** yogas, Mangal dosha, Jaimini karakas and arudhas, upagrahas, panchanga, choghadiya, Ashtakoota matching

## For AI models and agents

| Way in | Address |
|---|---|
| Guide for models | `/llms.txt` |
| Whole kundli as text | `/kundli?date=1947-08-15&time=00:00&place=New%20Delhi` |
| Dasha periods, matching, pregnancy charts, panchanga, towns | `/dasha`, `/match`, `/garbha`, `/panchanga`, `/places` |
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
| Charts of signed-in people | Postgres (`lib/store.ts`) |
| Security | scrypt passphrases, one-time recovery codes, signed HttpOnly cookies, shared rate limits, script nonces, optional AES-256-GCM on stored charts |

## Run it

```sh
npm install
npm run dev
npm test
```

It works with no settings. To turn on accounts locally, copy `.env.example` to `.env.local` and fill it in.

## Turn on accounts in Vercel

1. Project, Storage: create a Neon Postgres database and connect it to the project. Tables are created on first use.
2. Redeploy. `/api/health` then shows `"accounts":"postgres"`.

## Turn on chart encryption

1. Make a secret. In PowerShell: `$b = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)`. On macOS or Linux: `openssl rand -base64 48`.
2. Keep a copy in a password manager. **Without it, encrypted charts can never be read again.**
3. Project, Settings, Environment Variables: add it as `APP_SECRET`, for Production, marked sensitive.
4. Redeploy. `/api/health` then shows `"encryption":"on"`. Everyone is signed out once.

Charts saved earlier are encrypted the next time their owner signs in. Encryption protects against someone reading the database alone; whoever controls the Vercel project can still read the charts, because the server needs the key.

## Accounts and safety

- Passphrases: 10 characters or more, checked against known leaks by sending only the first 5 characters of a hash to haveibeenpwned.com.
- A recovery code resets the passphrase and works once. There is no email reset, because no email is collected.
- A new passphrase ends every other session. Attempts are limited per address and per username for 15 minutes.
- Preview deployments cannot reach accounts.

## Conventions

- Lahiri ayanamsa and mean nodes by default; Pushya-paksha, KP, Raman and true nodes are options.
- Houses by sign from Lagna. Dasha year of 365.25 days. Parashari D2.
- Ashtakavarga follows the BPHS tables. Eight chara karakas.
- Not included yet: Chara and other rashi dashas, Ashtottari, Bhava bala, varshaphal, KP sub-lords.

## Licence

AGPL-3.0-or-later, as Swiss Ephemeris requires. Anyone who hosts a changed copy must offer its source.
Place data: GeoNames, CC BY 4.0, bundled in `data/places.json`, with Open-Meteo search for smaller villages.

## Google Sheet backup

Account, Google Sheet backup, makes a script for your own Google Sheet. It copies every chart into the sheet each hour through `GET /api/backup`, using a key that can only read. Only a hash of the key is stored. Turning the backup off or resetting the passphrase cancels the key. If this site cannot be reached, the script leaves the sheet as it is, and charts you delete in Jataka stay in the sheet, marked as removed.
