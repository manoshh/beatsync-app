# BeatSync — Change History

A diary of changes, newest first. Each entry notes what was requested, what
changed, and the relevant files — for reference and for rolling back.

---

## 2026-07-14 — Fix stray Base44 stub text on the live page

**Requested:** A weird white line of "code" showed at the top of the deployed
page before the app loaded.

**Cause:** The Base44 export had prepended a `const db = globalThis.__B44_DB__…`
stub line to `index.html`, *above* `<!doctype html>`, so the browser rendered it
as visible text. `index.html` also carried Base44 leftovers (a `db.com` favicon,
a missing `manifest.json` link, title "DJ Deck").

**Changes:**
- Rewrote `index.html`: removed the stub line, dropped the broken favicon and
  manifest link, set title to "BeatSync", added a small inline SVG favicon.
- Deleted `src/components/ui/image.jsx` — an unused component still referencing
  the stale `media.db.com` host (the last Base44-ish reference in code).

**Verified:** `npm run build` ✅. Pushed → Vercel auto-redeploys.

---

## 2026-07-14 — Migrate off Base44 → Neon + Vercel

**Requested:** Continue the app exported from Base44, leave Base44 entirely, and
host it on GitHub + Vercel with a real database (Neon), folders scoped by
Spotify user id.

**Changes:**
- **Removed Base44 completely:** deleted the SDK/plugin usage, `base44Client.js`,
  entity stubs, and all `db.*` calls. Fixed `vite.config.js` (it referenced an
  undefined `base44()` plugin, which broke the build) and added an `@ → src`
  alias.
- **Deleted dead code:** unused auth pages (`Login`, `Register`, `ForgotPassword`,
  `ResetPassword`), `AuthContext`, `ProtectedRoute`, `AuthLayout`, `GoogleIcon`,
  `UserNotRegisteredError`, `app-params.js`, and the `base44/` config dir.
  Simplified `App.jsx` (no auth gating) and `PageNotFound.jsx`.
- **New backend:** Vercel serverless functions in `api/folders/` (list/create +
  update/delete) backed by **Neon Postgres** via `@neondatabase/serverless`
  (`api/_db.js`). Client helper `src/lib/folders.js`. `PlaylistPanel.jsx` now
  persists folders to the API, scoped by the current Spotify user id.
- **Config/docs:** `db/schema.sql` (playlist_folders table), `vercel.json` (SPA
  rewrites), `.gitignore`, `.env.example`, rewrote `README.md` / `AGENTS.md`,
  renamed package to `beatsync`.

**Verified:** `npm run build` ✅ · `npm run lint` ✅ · dev server boots ✅ · Neon
table created and full API CRUD tested end-to-end against the live database ✅.

**Auth:** Spotify OAuth (PKCE, client-side) — unchanged.

**Pushed to GitHub:** https://github.com/manoshh/beatsync-app

**Deployed to Vercel:** https://beatsync-app-iota.vercel.app — `DATABASE_URL`
set in Vercel env. Verified live: frontend 200, SPA deep-route rewrite 200, and
full `/api/folders` create/read/update/delete roundtrip against Neon ✅.

**Still pending (needs user):** add `https://beatsync-app-iota.vercel.app/callback`
to the Spotify app's redirect URIs so login works in production.
