# AGENTS.md

## Project Context

BeatSync is a Spotify DJ web app (two decks, MIDI, audio routing, playlist
folder tagging). It was migrated off Base44 — do not reintroduce any Base44 SDK,
plugin, or `db.*` entity calls.

Start with `README.md` for setup, environment variables, and the deploy workflow.

## Architecture

- **Frontend:** React + Vite (static), deployed on Vercel.
- **Auth:** Spotify OAuth (PKCE), fully client-side — see `src/lib/spotify.js`.
- **Backend:** Vercel serverless functions in `api/`, talking to Neon Postgres
  via `@neondatabase/serverless`.
- **Data:** only playlist folders are persisted, scoped by Spotify user id.

## Key Files

- `src/`: frontend application source (`@` aliases to `src/`).
- `src/lib/spotify.js`: Spotify PKCE auth + API helpers.
- `src/lib/folders.js`: client for the `/api/folders` routes.
- `api/folders/`: serverless CRUD for playlist folders.
- `api/_db.js`: shared Neon connection (`DATABASE_URL`).
- `db/schema.sql`: Postgres schema.
- `.env.local`: local-only env values (`DATABASE_URL`); never commit secrets.

## Working Notes

- `npm run dev` runs the frontend only. Use `vercel dev` to run `/api` too.
- `DATABASE_URL` is server-side only — never import it into client code.
- Run `npm run build` and `npm run lint` before finishing code changes.
