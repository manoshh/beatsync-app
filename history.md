# BeatSync — Change History

A diary of changes, newest first. Each entry notes what was requested, what
changed, and the relevant files — for reference and for rolling back.

---

## 2026-07-14 — Load a deck without auto-playing

**Requested:** Loading a track onto a deck should NOT start playback
automatically — it should cue up paused, ready for the play button.

**Cause:** Both decks called `/play` (via `playWithRetry`) on load, which always
starts playback. Spotify has no native "load paused".

**Change:** Added a cue flow (`cueTrack` in `Home.jsx` for Deck A; reworked
`playWithRetry` in `DeckB.jsx` for Deck B): play muted → wait for the track to
actually start → pause and seek to 0:00 → restore volume. The deck ends cued and
paused with the correct track showing; the play button (mouse or MIDI) starts it.

**Verified:** `npm run lint` ✅ · `npm run build` ✅. (Playback behaviour to be
confirmed by the user — can't drive Spotify auth headlessly.)

---

## 2026-07-14 — Search returned too few results

**Requested:** Searching an artist returned only a handful of results.

**Cause:** `src/lib/spotify.js` `search()` didn't pass a `limit`, so Spotify used
its small default (5).

**Change:** Set `&limit=10`. Note: an earlier attempt used `limit=50`, but the
Spotify `/search` endpoint caps `limit` at **10** (default 5) — 50 returned a
`400 "Invalid limit"` and broke search entirely. 10 is the real maximum.

**Verified:** `npm run build` ✅ · confirmed against official Spotify docs.

---

## 2026-07-14 — Fix MIDI LED feedback (visual sync)

**Requested:** LED feedback / MIDI out for controller sync wasn't working — e.g.
clicking pause with the mouse while a deck plays should also turn off the
corresponding LED on the controller.

**Cause (two bugs in `src/hooks/useMidi.js`):**
1. **MIDI channel was discarded.** MIDI-learn stored only `note` + `type`, and
   LED feedback was always sent on channel 0. Controllers whose buttons live on
   another channel never lit/cleared.
2. **LED-off used a `0x80` Note Off**, which many controllers ignore.

**Changes:**
- Capture and store the MIDI `channel` on learn; echo LED feedback back on the
  same channel.
- Send LED-off as Note On with velocity 0 (widely compatible) instead of Note Off.
- Added `testMidiLed()` + a **"Test" (💡) button** per mapped action in Settings
  (shown when an LED output device is selected) to flash the LED without playing.
- Settings now shows the channel in each mapping (`NOTE #n · ch3`).

**Note:** existing mappings were saved without a channel — **re-learn** the
buttons so the correct channel is captured.

**Verified:** `npm run lint` ✅ · `npm run build` ✅. (Hardware LED behaviour to
be confirmed by the user on their controller.)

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
