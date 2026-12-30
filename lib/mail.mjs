import nodemailer from 'nodemailer';

async function sendWelcome(message, key, send, smtp) {
  const user = process.env.BREVO_SMTP_LOGIN?.trim();
  if (user) {
    // The existing Netlify secret holds the Brevo SMTP password in relay mode.
    const transport = smtp({
      host: 'smtp-relay.brevo.com', port: 587, secure: false, requireTLS: true,
      auth: {user, pass:key}, connectionTimeout: 5000, greetingTimeout: 5000,
      socketTimeout: 8000, disableFileAccess: true, disableUrlAccess: true
    });
    const info = await transport.sendMail({
      from: {name:message.sender.name,address:message.sender.email},
      to: {address:message.to[0].email, name:''},
      subject:message.subject, text:message.textContent, html:message.htmlContent
    });
    if (info.accepted?.length !== 1) throw new Error('smtp_rejected');
    return info.messageId;
  }
  const response = await send('https://api.brevo.com/v3/smtp/email', {
    method:'POST', signal:AbortSignal.timeout(6500),
    headers:{'api-key':key,'Content-Type':'application/json',accept:'application/json'},
    body:JSON.stringify(message)
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    const message = String(detail?.message ?? '');
    // Only log fixed categories. Provider messages may contain private data.
    const category = /unrecognised IP|unauthorized IP|unrecognized IP/i.test(message) ? 'ip_restricted'
      : /sender/i.test(message) ? 'sender'
      : /account|activat/i.test(message) ? 'account'
      : /key|authentication/i.test(message) ? 'credentials'
      : 'provider';
    console.error('welcome_rejected', response.status, category);
    throw new Error(String(response.status));
  }
  return (await response.json()).messageId;
}

export async function deliver(db, email, send = fetch, smtp = nodemailer.createTransport) {
  const key = process.env.BREVO_API_KEY?.trim();
  if (!key) return;
  const [job] = await db.sql`UPDATE uniagora_waitlist
    SET welcome_status='sending', attempts=attempts+1, next_attempt=now()+interval '10 minutes'
    WHERE email=${email} AND welcome_status IN ('pending','sending') AND next_attempt <= now()
    RETURNING attempts`;
  if (!job) return;
  let messageId;
  try {
    messageId = await sendWelcome({
      sender:{name:'UniAGORA',email:process.env.BREVO_SENDER_EMAIL || 'eddyolly23@gmail.com'},
      to:[{email}],subject:'Welcome to the UniAGORA waitlist!',
      textContent:'You’re on the UniAGORA waitlist! We’ll email you when the campus marketplace opens. Follow updates at https://whatsapp.com/channel/0029Vb8JuVF7oQhfrO0XoE3n',
      htmlContent:'<div style="font:17px/1.6 Arial;color:#0c382c;max-width:540px;margin:auto;padding:24px"><strong>Uni<span style="color:#b95000">AGORA</span></strong><h1>You’re on the waitlist!</h1><p>Thanks for joining. We’ll email you when the campus marketplace opens for shopping, selling and local delivery.</p><p><a style="color:#07563b" href="https://whatsapp.com/channel/0029Vb8JuVF7oQhfrO0XoE3n">Follow launch updates on WhatsApp</a></p><small>If you didn’t sign up, you can ignore this message.</small></div>'
    }, key, send, smtp);
    if (!messageId) throw new Error('missing_id');
  } catch (err) {
    console.error('waitlist_mail_failed', Number(err.responseCode) || 0, /^\d{3}$/.test(err.message) ? err.message : 'transport');
    await db.sql`UPDATE uniagora_waitlist SET
      welcome_status=CASE WHEN attempts>=5 THEN 'failed' ELSE 'pending' END,
      next_attempt=now()+interval '15 minutes' * attempts
      WHERE email=${email} AND welcome_status='sending'`;
    return;
  }
  console.info('welcome_provider_accepted');
  await db.sql`UPDATE uniagora_waitlist SET welcome_status='accepted', accepted_at=now(),
    provider_id=${messageId} WHERE email=${email}`;
}
