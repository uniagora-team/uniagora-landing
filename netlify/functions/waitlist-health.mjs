import { production } from '../../lib/production.mjs';
import { getDatabase } from '@netlify/database';

export default async () => {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    const db = getDatabase();
    await db.sql`SELECT email FROM uniagora_waitlist LIMIT 0`;
    return Response.json({storage:'ready',production,welcome:production && process.env.BREVO_API_KEY?'configured':'pending setup'}, {headers});
  } catch {
    return Response.json({storage:'unavailable'}, {status:503,headers});
  }
};
