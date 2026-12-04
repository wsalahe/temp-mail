'use strict';

// Single-process smoke test: boots the service in-process on random ports,
// creates an inbox, delivers one SMTP message, reads it back through the API.

const net = require('net');
const assert = require('assert');
const path = require('path');
const fs = require('fs');

const PORT = 20000 + Math.floor(Math.random() * 15000);
const SMTP_PORT = PORT + 1;
const DATA_DIR = path.join(__dirname, '..', 'data-test');

process.env.MAIL_DOMAIN = 'test.local';
process.env.MAIL_SOURCE = 'smtp';
process.env.SMTP_PORT = String(SMTP_PORT);
process.env.PORT = String(PORT);
process.env.DATA_DIR = DATA_DIR;

fs.rmSync(DATA_DIR, { recursive: true, force: true });

require(path.join(__dirname, '..', 'src', 'server.js'));

function smtp({ to, from, raw }) {
  return new Promise((resolve, reject) => {
    const sock = net.connect(SMTP_PORT, '127.0.0.1');
    let received = '';
    sock.on('data', (d) => { received += d.toString(); });
    sock.on('error', reject);
    const script = [
      'EHLO tester',
      'MAIL FROM:<' + from + '>',
      'RCPT TO:<' + to + '>',
      'DATA',
      raw + '\r\n.',
      'QUIT'
    ];
    let i = 0;
    const step = () => {
      if (i >= script.length) { sock.end(); resolve(received); return; }
      sock.write(script[i++] + '\r\n');
      setTimeout(step, 250);
    };
    setTimeout(step, 250);
    setTimeout(() => reject(new Error('smtp timeout: ' + received)), 8000);
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch('http://127.0.0.1:' + PORT + '/api/health');
      if (r.ok) break;
    } catch (e) { /* not up yet */ }
    await sleep(150);
  }

  const created = await (await fetch('http://127.0.0.1:' + PORT + '/api/inbox', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ address: 'signup1' })
  })).json();

  assert.strictEqual(created.address, 'signup1@test.local', 'inbox address');
  assert.ok(created.token && created.token.length > 20, 'inbox token');

  const encSubject = '=?utf-8?B?' + Buffer.from('اختبار الميل').toString('base64') + '?=';
  const raw = [
    'From: "Test Sender" <hello@example.org>',
    'To: ' + created.address,
    'Subject: ' + encSubject,
    'Date: Fri, 5 Dec 2026 00:00:00 +0200',
    'MIME-Version: 1.0',
    'Content-Type: multipart/alternative; boundary="XYZ"',
    '',
    '--XYZ',
    'Content-Type: text/plain; charset=utf-8',
    '',
    'مرحبا بك',
    '--XYZ',
    'Content-Type: text/html; charset=utf-8',
    '',
    '<p>مرحبا <b>بك</b></p>',
    '--XYZ--'
  ].join('\r\n');

  await smtp({ to: created.address, from: 'hello@example.org', raw });

  let inbox = null;
  for (let i = 0; i < 20 && !inbox; i++) {
    const r = await (await fetch('http://127.0.0.1:' + PORT + '/api/inbox/' + created.token)).json();
    if (r.messages && r.messages.length) inbox = r;
    else await sleep(150);
  }
  assert.ok(inbox, 'message arrived');
  assert.strictEqual(inbox.messages[0].subject, 'اختبار الميل', 'decoded subject');
  assert.strictEqual(inbox.messages[0].fromAddress, 'hello@example.org', 'sender address');

  const full = await (await fetch('http://127.0.0.1:' + PORT + '/api/message/' + created.token + '/' + inbox.messages[0].id)).json();
  assert.ok(/مرحبا بك/.test(full.text), 'plain body');
  assert.ok(/<b>بك<\/b>/.test(full.html), 'html body');

  const cleared = await (await fetch('http://127.0.0.1:' + PORT + '/api/inbox/' + created.token + '/clear', { method: 'POST' })).json();
  assert.strictEqual(cleared.cleared, true, 'clear works');

  const page = await (await fetch('http://127.0.0.1:' + PORT + '/')).text();
  assert.ok(page.includes('بريد مؤقت'), 'ui served');

  console.log('OK: create inbox -> receive smtp mail -> read -> clear -> ui served');
  console.log('  address: ' + created.address + '  subject: ' + inbox.messages[0].subject);
  fs.rmSync(DATA_DIR, { recursive: true, force: true });
  process.exit(0);
})().catch((e) => {
  console.error('FAILED: ' + e.message);
  process.exit(1);
});
