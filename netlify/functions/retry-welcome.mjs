import { production } from '../../lib/production.mjs';
import { getDatabase } from '@netlify/database';
import { deliver } from '../../lib/mail.mjs';

export default async () => {
  if (!process.env.BREVO_API_KEY || !production) return;
  const db = getDatabase();
  const rows = await db.sql`SELECT email FROM uniagora_waitlist
    WHERE welcome_status IN ('pending','sending') AND next_attempt<=now()
    ORDER BY next_attempt LIMIT 10`;
  await Promise.all(rows.map(row => deliver(db,row.email)));
};
export const config = { schedule: '*/15 * * * *' };
