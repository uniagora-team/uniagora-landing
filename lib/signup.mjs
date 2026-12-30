const reply = (status, body) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store' }
});

export async function signup(req, store) {
  if (req.method !== 'POST') return reply(405, {success:false});
  if (!/^application\/json(?:;|$)/i.test(req.headers.get('content-type') || '')) return reply(415, {success:false});
  if (Number(req.headers.get('content-length')) > 1024) return reply(413, {success:false});
  let body;
  try {
    const text = await req.text();
    if (text.length > 1024) return reply(413, {success:false});
    body = JSON.parse(text);
  } catch { return reply(400, {success:false}); }
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const [local] = email.split('@');
  if (email.length > 254 || local.length > 64 || local.startsWith('.') ||
      local.endsWith('.') || email.includes('..') ||
      !/^[a-z0-9.!#$%&'*+/=?^_{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(email)) {
    return reply(400, {success:false, errors:{email:['Invalid email address.']}});
  }
  try {
    await store(email);
    // Return the same result for an existing address to protect membership privacy.
    return reply(200, {success:true});
  } catch {
    console.error('waitlist_insert_failed');
    return reply(503, {success:false});
  }
}
