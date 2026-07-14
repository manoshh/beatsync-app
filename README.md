# BeatSync

A Spotify DJ web app — two decks, MIDI control, audio routing, and playlist
folder tagging. React + Vite frontend, Vercel serverless functions, and a Neon
Postgres database. (Migrated off Base44.)

## Architecture

```
React frontend (Vite, static)  ──►  Vercel
      │  fetch('/api/folders')
      ▼
Vercel serverless functions (/api/*)  ──►  Neon Postgres
```

- **Auth:** Spotify OAuth (PKCE, fully client-side) — no separate backend login.
- **Data:** the only persisted data is playlist folders (tags), scoped by the
  user's Spotify id, stored in Neon.

## Local development

```bash
npm install
npm run dev        # frontend only (Vite), no /api routes
```

To run the `/api/*` serverless functions locally you need the Vercel CLI and a
Neon connection string:

```bash
npm i -g vercel
vercel link                       # link to your Vercel project (one-time)
vercel env pull .env.local        # pulls DATABASE_URL locally
vercel dev                        # runs frontend + /api together
```

## Environment variables

Set in Vercel (Project → Settings → Environment Variables), and locally via
`.env.local`:

| Variable       | Where       | Value                                                     |
| -------------- | ----------- | --------------------------------------------------------- |
| `DATABASE_URL` | Server only | Neon connection string (`postgresql://…?sslmode=require`) |

The Spotify client id is public and lives in `src/lib/spotify.js`.

## Database setup

Create a free project at [neon.tech](https://neon.tech), then run the schema:

```bash
psql "$DATABASE_URL" -f db/schema.sql
# or paste db/schema.sql into the Neon dashboard SQL editor
```

## Deploy

1. Push this repo to GitHub.
2. Import it in [Vercel](https://vercel.com) (auto-detects Vite).
3. Add `DATABASE_URL` in the Vercel project settings.
4. Add your Vercel domain's `/callback` URL to the Spotify app's redirect URIs
   at [developer.spotify.com](https://developer.spotify.com/dashboard).
