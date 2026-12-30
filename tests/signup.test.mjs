import test from 'node:test';
import assert from 'node:assert/strict';
import { signup } from '../lib/signup.mjs';
import { deliver } from '../lib/mail.mjs';
const post = email => new Request('https://example.org/',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email})
});
test('normalizes addresses and accepts repeated submissions',async()=>{
  const addresses=new Set();
  for(const e of [' Student+one@Campus.Example ','student+one@campus.example']){
    const res=await signup(post(e),a=>addresses.add(a));
    assert.equal((await res.json()).success,true);
  }
  assert.deepEqual([...addresses],['student+one@campus.example']);
});
test('rejects bad input before writing',async()=>{
  for (const e of [null,12,'a@b','x..y@site.com','x@-site.com','x@site.com\nCC: bad']) {
    assert.equal((await signup(post(e),()=>assert.fail())).status,400);
  }
  assert.equal((await signup(new Request('https://example.org/'))).status,405);
});
test('storage failure never reports success',async()=>{
  assert.equal((await signup(post('a@site.com'),()=>{throw Error()})).status,503);
});
test('provider success, failure and missing credentials',async()=>{
  delete process.env.BREVO_SMTP_LOGIN;
  const calls=[];
  const db={sql:async parts=>{calls.push(parts.join('?'));return [{attempts:1}]}};
  delete process.env.BREVO_API_KEY;
  await deliver(db,'test@example.org',async()=>assert.fail());
  assert.equal(calls.length,0);
  process.env.BREVO_API_KEY='unit-test';
  await deliver(db,'test@example.org',async()=>Response.json({messageId:'ok'}));
  assert.match(calls.at(-1),/accepted_at/);
  await deliver(db,'test@example.org',async()=>new Response('',{status:503}));
  assert.match(calls.at(-1),/pending/);
});

test('SMTP uses STARTTLS, sends only claimed jobs and retries rejection',async()=>{
  process.env.BREVO_SMTP_LOGIN='unit@example.org';
  process.env.BREVO_API_KEY='fake';
  const calls=[];
  const db={sql:async parts=>{calls.push(parts.join('?'));return [{attempts:1}]}};
  const email='test@example.org';
  const smtp=opts=>({sendMail:async msg=>{
    assert.equal(opts.requireTLS,true);
    assert.equal(opts.auth.user,process.env.BREVO_SMTP_LOGIN);
    assert.equal(msg.to.address,email);
    assert.match(msg.html,/waitlist/);
    return {messageId:'one',accepted:[email]};
  }});
  await deliver(db,email,assert.fail,smtp);
  assert.match(calls.at(-1),/accepted_at/);
  await deliver(db,email,assert.fail,()=>({sendMail:async()=>({accepted:[]})}));
  assert.match(calls.at(-1),/pending/);
  await deliver({sql:async()=>[]},email,assert.fail,assert.fail);
  delete process.env.BREVO_SMTP_LOGIN;
});
