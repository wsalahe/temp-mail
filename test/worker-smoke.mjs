import worker from '../worker/src/index.js';

class KV {
  constructor() { this.map = new Map(); }
  async get(k) { return this.map.has(k) ? this.map.get(k) : null; }
  async put(k, v) { this.map.set(k, v); }
  async delete(k) { this.map.delete(k); }
}

const env = { INBOX: new KV(), MAIL_DOMAIN: 'tempmail.test', INGEST_SECRET: 'test-secret' };
const base = 'https://temp-mail.test';

function req(path, opts = {}) {
  return new Request(base + path, opts);
}

const created = await (await worker.fetch(req('/api/inbox', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address: 'signup1' })
}), env)).json();
console.log('inbox:', created.address);
if (created.address !== 'signup1@tempmail.test') throw new Error('bad address');

const form = new FormData();
form.set('recipient', created.address);
form.set('from', '"Test Site" <no-reply@test-site.com>');
form.set('subject', 'Your code is 123456');
form.set('body-html', '<p>Your code is <b>123456</b></p>');
form.set('body-plain', 'Your code is 123456');

const ing = await (await worker.fetch(req('/api/ingest', {
  method: 'POST', headers: { 'x-ingest-secret': 'test-secret' }, body: form
}), env)).json();
console.log('ingest:', JSON.stringify(ing));

const inbox = await (await worker.fetch(req('/api/inbox/' + created.token), env)).json();
if (inbox.messages.length !== 1) throw new Error('message not stored');
console.log('inbox view:', inbox.messages[0].subject, '|', inbox.messages[0].from);

const msg = await (await worker.fetch(req('/api/message/' + created.token + '/' + inbox.messages[0].id), env)).json();
if (!/123456/.test(msg.html)) throw new Error('html body missing');

const page = await worker.fetch(req('/'), env);
const html = await page.text();
if (!html.includes('بريد مؤقت')) throw new Error('ui missing');

const unauth = await worker.fetch(req('/api/ingest', { method: 'POST', body: form }), env);
if (unauth.status !== 401) throw new Error('ingest not protected');

console.log('OK: worker api, webhook ingest, message read, ui served, ingest auth enforced');
