// Shared Neon connection for the serverless API routes.
// DATABASE_URL is a Vercel/Neon environment variable — never exposed to the client.
import { neon } from '@neondatabase/serverless';

if (!process.env.DATABASE_URL) {
  // Surfaces a clear error in the Vercel function logs instead of a cryptic crash.
  console.error('DATABASE_URL is not set');
}

export const sql = neon(process.env.DATABASE_URL);
