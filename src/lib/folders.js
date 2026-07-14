// Client for the playlist-folders API (Vercel serverless → Neon Postgres).
// Folders are scoped by the current user's Spotify id.

async function req(path, options = {}) {
  const res = await fetch(`/api/folders${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) throw new Error(`folders API ${res.status}`);
  if (res.status === 204) return null;
  return res.json();
}

export const foldersApi = {
  list: (userId) => req(`?user_id=${encodeURIComponent(userId)}`),
  create: (userId, { name, playlist_ids = [], color }) =>
    req('', {
      method: 'POST',
      body: JSON.stringify({ user_id: userId, name, playlist_ids, color }),
    }),
  update: (id, patch) =>
    req(`/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  remove: (id) => req(`/${id}`, { method: 'DELETE' }),
};
