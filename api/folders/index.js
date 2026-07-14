// /api/folders
//   GET  ?user_id=<spotify id>   → list that user's folders
//   POST { user_id, name, playlist_ids?, color? } → create a folder
import { sql } from '../_db.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const userId = req.query.user_id;
      if (!userId) return res.status(400).json({ error: 'user_id is required' });
      const rows = await sql`
        select id, name, playlist_ids, color
        from playlist_folders
        where spotify_user_id = ${userId}
        order by name asc
      `;
      return res.status(200).json(rows);
    }

    if (req.method === 'POST') {
      const { user_id, name, playlist_ids = [], color = '#22c55e' } = req.body || {};
      if (!user_id || !name?.trim()) {
        return res.status(400).json({ error: 'user_id and name are required' });
      }
      const [row] = await sql`
        insert into playlist_folders (spotify_user_id, name, playlist_ids, color)
        values (${user_id}, ${name.trim()}, ${JSON.stringify(playlist_ids)}::jsonb, ${color})
        returning id, name, playlist_ids, color
      `;
      return res.status(201).json(row);
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('/api/folders error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
