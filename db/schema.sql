-- BeatSync — Neon Postgres schema
-- Run this once against your Neon database (SQL Editor in the Neon dashboard,
-- or: psql "$DATABASE_URL" -f db/schema.sql)

create table if not exists playlist_folders (
  id              uuid primary key default gen_random_uuid(),
  spotify_user_id text        not null,
  name            text        not null,
  playlist_ids    jsonb       not null default '[]'::jsonb,
  color           text        not null default '#22c55e',
  created_at      timestamptz not null default now()
);

create index if not exists idx_playlist_folders_user
  on playlist_folders (spotify_user_id);
