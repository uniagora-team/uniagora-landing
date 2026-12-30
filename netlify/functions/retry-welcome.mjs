import { production } from '../../lib/production.mjs';
import { getDatabase } from '@netlify/database';
import { deliver } from '../../lib/mail.mjs';

export default async () => {
  if (!process.env.BREVO_API_KEY || !production) return;
  const db = getDatabase();
  const rows = await db.sql`SELECT email FROM uniagora_waitlist
    WHERE welcome_status IN ('pending','sending') AND next_attempt<=now()
    ORDER BY next_attempt LIMIT 10`;
  if (rows.length) console.info('waitlist_due', rows.length);
  await Promise.all(rows.map(row => deliver(db,row.email)));
  const states = await db.sql`SELECT welcome_status, count(*)::int AS total
    FROM uniagora_waitlist WHERE joined_at >= now() - interval '24 hours'
    GROUP BY welcome_status`;
  console.info('welcome_last_24h', JSON.stringify(states));
};
export const config = { schedule: '*/15 * * * *' };
