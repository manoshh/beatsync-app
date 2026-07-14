// /api/folders/:id
//   PATCH  { name?, playlist_ids?, color? } → update fields
//   DELETE                                  → remove the folder
import { sql } from '../_db.js';

export default async function handler(req, res) {
  const { id } = req.query;
  if (!id) return res.status(400).json({ error: 'id is required' });

  try {
    if (req.method === 'PATCH') {
      const { name, playlist_ids, color } = req.body || {};
      const [row] = await sql`
        update playlist_folders set
          name         = coalesce(${name ?? null}, name),
          playlist_ids = coalesce(${playlist_ids != null ? JSON.stringify(playlist_ids) : null}::jsonb, playlist_ids),
          color        = coalesce(${color ?? null}, color)
        where id = ${id}
        returning id, name, playlist_ids, color
      `;
      if (!row) return res.status(404).json({ error: 'Not found' });
      return res.status(200).json(row);
    }

    if (req.method === 'DELETE') {
      await sql`delete from playlist_folders where id = ${id}`;
      return res.status(204).end();
    }

    res.setHeader('Allow', 'PATCH, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('/api/folders/[id] error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
