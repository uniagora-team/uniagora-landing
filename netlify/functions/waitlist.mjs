import { production } from '../../lib/production.mjs';
import { getDatabase } from '@netlify/database';
import { signup } from '../../lib/signup.mjs';
import { deliver } from '../../lib/mail.mjs';

export default async (request, context) => signup(request, async email => {
  const db = getDatabase();
  const rows = await db.sql`INSERT INTO uniagora_waitlist (email) VALUES (${email})
    ON CONFLICT (email) DO NOTHING RETURNING email`;
  if (rows.length && production && process.env.BREVO_API_KEY) {
    try {
      context.waitUntil(deliver(db, email).catch(() => console.error('waitlist_mail_pending')));
    } catch { console.error('waitlist_mail_pending'); }
  }
});

export const config = {
  rateLimit: { windowLimit: 15, windowSize: 60, aggregateBy: ['ip'], action: 'rate_limit' }
};
