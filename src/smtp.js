'use strict';

// A small SMTP receiver: enough of RFC 5321 to accept mail for one domain.

const net = require('net');

function extractAddress(arg) {
  const m = /<([^>]*)>/.exec(arg || '');
  if (m) return m[1].trim().toLowerCase();
  const parts = String(arg || '').trim().split(/\s+/);
  const last = parts[parts.length - 1] || '';
  return /@/.test(last) ? last.replace(/[<>]/g, '').toLowerCase() : '';
}

function dotUnstuff(buf) {
  let out = buf;
  if (out[0] === 0x2e && out[1] === 0x2e) out = out.slice(1);
  out = Buffer.from(out.toString('latin1').replace(/\r\n\.\./g, '\r\n.'), 'latin1');
  return out;
}

function createSmtpServer(opts) {
  const {
    port = 25,
    host = '0.0.0.0',
    domain = 'localhost',
    maxSize = 15 * 1024 * 1024,
    onMessage = () => {},
    log = console
  } = opts;

  const server = net.createServer((sock) => {
    sock.setTimeout(5 * 60 * 1000);
    let buf = Buffer.alloc(0);
    let inData = false;
    let session = null;
    let closed = false;

    const write = (s) => { if (!sock.destroyed) sock.write(s); };

    write('220 ' + domain + ' ESMTP temp-mail ready\r\n');

    sock.on('error', () => {});
    sock.on('timeout', () => sock.destroy());
    sock.on('close', () => { closed = true; });

    sock.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      if (buf.length > maxSize * 2) {
        write('552 5.3.4 message too big\r\n');
        sock.destroy();
        return;
      }
      pump();
    });

    function pump() {
      while (!closed) {
        if (inData) {
          const end = buf.indexOf('\r\n.\r\n');
          if (end < 0) return;
          const raw = dotUnstuff(buf.slice(0, end));
          buf = buf.slice(end + 5);
          inData = false;
          const { from, rcpt } = session || { from: '', rcpt: [] };
          session = null;
          write('250 2.0.0 ok: queued\r\n');
          try {
            onMessage({ from, to: rcpt, raw });
          } catch (e) {
            log.error('[smtp] handler failed:', e.message);
          }
          continue;
        }
        const nl = buf.indexOf('\r\n');
        if (nl < 0) return;
        const line = buf.slice(0, nl).toString('utf8');
        buf = buf.slice(nl + 2);
        const sp = line.indexOf(' ');
        const verb = (sp < 0 ? line : line.slice(0, sp)).toUpperCase();
        const arg = sp < 0 ? '' : line.slice(sp + 1);

        if (verb === 'EHLO') {
          write('250-' + domain + '\r\n250-SIZE ' + maxSize + '\r\n250-8BITMIME\r\n250 HELP\r\n');
        } else if (verb === 'HELO') {
          write('250 ' + domain + '\r\n');
        } else if (verb === 'MAIL') {
          session = { from: extractAddress(arg), rcpt: [] };
          write('250 2.1.0 ok\r\n');
        } else if (verb === 'RCPT') {
          if (!session) { write('503 5.5.1 need MAIL first\r\n'); continue; }
          const addr = extractAddress(arg);
          if (!addr || !/@/.test(addr)) { write('501 5.1.3 bad address\r\n'); continue; }
          if (domain !== 'localhost' && !addr.endsWith('@' + domain)) {
            write('550 5.1.1 no such user here\r\n');
            continue;
          }
          session.rcpt.push(addr);
          write('250 2.1.5 ok\r\n');
        } else if (verb === 'DATA') {
          if (!session || !session.rcpt.length) { write('503 5.5.1 need RCPT first\r\n'); continue; }
          inData = true;
          write('354 end with <CRLF>.<CRLF>\r\n');
        } else if (verb === 'RSET') {
          session = null;
          inData = false;
          write('250 2.0.0 ok\r\n');
        } else if (verb === 'NOOP') {
          write('250 2.0.0 ok\r\n');
        } else if (verb === 'QUIT') {
          write('221 2.0.0 bye\r\n');
          closed = true;
          sock.end();
          return;
        } else {
          write('502 5.5.2 command not implemented\r\n');
        }
      }
    }
  });

  server.listen(port, host);
  return server;
}

module.exports = { createSmtpServer, extractAddress, dotUnstuff };
