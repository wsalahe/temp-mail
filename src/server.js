'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const cfg = require('./config');
const Store = require('./store');
const { parseMessage } = require('./mime');
const { createSmtpServer } = require('./smtp');
const { ImapClient } = require('./imap');

const store = new Store({
  dataDir: cfg.dataDir,
  domain: cfg.domain,
  retentionHours: cfg.retentionHours,
  maxMessages: cfg.maxMessages
});
store.load();

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json'
};

function sendJson(res, code, body) {
  const payload = JSON.stringify(body);
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'access-control-allow-origin': '*'
  });
  res.end(payload);
}

function sendFile(res, name) {
  const file = path.join(PUBLIC_DIR, name);
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('not found');
      return;
    }
    res.writeHead(200, {
      'content-type': TYPES[path.extname(file)] || 'application/octet-stream',
      'cache-control': 'no-cache'
    });
    res.end(data);
  });
}

// Simple per-IP limit on inbox creation so the service cannot be farmed.
const hits = new Map();
function allowCreate(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (list.length >= 20) return false;
  list.push(now);
  hits.set(ip, list);
  return true;
}

function readBody(req, limit = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function deliver(parsed, recipients) {
  const domain = '@' + cfg.domain;
  const list = (recipients || []).filter((r) => String(r).toLowerCase().endsWith(domain));
  const stored = store.addMessage(parsed, list);
  if (stored.length) {
    console.log('[mail] ' + parsed.fromAddress + ' -> ' + stored.map((s) => s.address).join(', ') + ' | ' + parsed.subject);
  }
  return stored;
}

function handleRaw(raw, extraRecipients) {
  const parsed = parseMessage(raw);
  const recipients = (extraRecipients && extraRecipients.length ? extraRecipients : parsed.recipients);
  return deliver(parsed, recipients);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;

  try {
    if (req.method === 'GET' && (p === '/' || p === '/index.html')) return sendFile(res, 'index.html');
    if (req.method === 'GET' && ['/app.js', '/style.css', '/favicon.svg', '/manifest.webmanifest'].includes(p)) {
      return sendFile(res, p.slice(1));
    }

    if (p === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        mode: cfg.mode,
        domain: cfg.domain,
        inboxes: store.inboxes.size,
        uptime: Math.round(process.uptime())
      });
    }

    if (req.method === 'POST' && p === '/api/inbox') {
      const body = await readBody(req).catch(() => Buffer.alloc(0));
      let wanted = '';
      try { wanted = (JSON.parse(body.toString('utf8') || '{}').address || '').toLowerCase(); } catch (e) { /* ignore */ }
      const local = /^[a-z0-9._-]{3,32}$/.test(wanted) ? wanted : '';
      const ip = req.socket.remoteAddress || 'unknown';
      if (!allowCreate(ip)) return sendJson(res, 429, { error: 'too many inboxes created, try again later' });
      const box = store.createInbox(local);
      return sendJson(res, 200, Object.assign(box, { createdAt: Date.now() }));
    }

    if (req.method === 'GET' && p.startsWith('/api/inbox/')) {
      const token = decodeURIComponent(p.slice('/api/inbox/'.length));
      const data = store.messages(token);
      if (!data) return sendJson(res, 404, { error: 'inbox not found or expired' });
      return sendJson(res, 200, data);
    }

    if (req.method === 'DELETE' && p.startsWith('/api/inbox/')) {
      const token = decodeURIComponent(p.slice('/api/inbox/'.length));
      const ok = store.deleteInbox(token);
      return sendJson(res, ok ? 200 : 404, { deleted: ok });
    }

    if (req.method === 'POST' && p.startsWith('/api/inbox/') && p.endsWith('/clear')) {
      const token = decodeURIComponent(p.slice('/api/inbox/'.length, -'/clear'.length));
      const ok = store.deleteMessages(token);
      return sendJson(res, ok ? 200 : 404, { cleared: ok });
    }

    if (req.method === 'GET' && p.startsWith('/api/message/')) {
      const rest = p.slice('/api/message/'.length).split('/');
      const msg = store.message(decodeURIComponent(rest[0] || ''), decodeURIComponent(rest[1] || ''));
      if (!msg) return sendJson(res, 404, { error: 'message not found' });
      return sendJson(res, 200, msg);
    }

    // Optional push endpoint for an external mail provider.
    if (req.method === 'POST' && p === '/api/ingest') {
      if (!cfg.ingestSecret) return sendJson(res, 404, { error: 'not found' });
      if (req.headers['x-ingest-secret'] !== cfg.ingestSecret) return sendJson(res, 401, { error: 'unauthorized' });
      const body = await readBody(req, 20 * 1024 * 1024);
      const stored = handleRaw(body);
      return sendJson(res, 200, { stored: stored.length });
    }

    return sendJson(res, 404, { error: 'not found' });
  } catch (e) {
    console.error('[http]', e);
    return sendJson(res, 500, { error: 'server error' });
  }
});

function startSmtp() {
  const srv = createSmtpServer({
    port: cfg.smtp.port,
    domain: cfg.domain,
    onMessage: ({ to, raw }) => handleRaw(raw, to)
  });
  srv.on('error', (e) => console.error('[smtp] ' + e.message));
  console.log('[smtp] listening on port ' + cfg.smtp.port + ' for @' + cfg.domain);
}

let imapTimer = null;
function startImap() {
  if (!cfg.imap.host || !cfg.imap.user) {
    console.error('[imap] IMAP_HOST and IMAP_USER are required in imap mode');
    return;
  }
  const client = new ImapClient(cfg.imap);
  let busy = false;

  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      if (!client.connected) {
        await client.connect();
        await client.select(cfg.imap.mailbox);
        console.log('[imap] connected to ' + cfg.imap.host);
      }
      const uids = await client.searchUnseen();
      for (const uid of uids) {
        const raw = await client.fetchRaw(uid);
        if (raw) handleRaw(raw);
        await client.markSeen(uid);
      }
    } catch (e) {
      console.warn('[imap] ' + e.message);
      try { if (client.sock) client.sock.destroy(); } catch (err) { /* ignore */ }
      client.connected = false;
    } finally {
      busy = false;
    }
  };

  imapTimer = setInterval(tick, Math.max(5, cfg.imap.pollSeconds) * 1000);
  tick();
  console.log('[imap] polling ' + cfg.imap.host + ' every ' + cfg.imap.pollSeconds + 's');
}

server.listen(cfg.httpPort, cfg.host, () => {
  console.log('[web] http://' + cfg.host + ':' + cfg.httpPort + '  domain=' + cfg.domain + '  mode=' + cfg.mode);
});

if (cfg.mode === 'imap') startImap();
else startSmtp();

setInterval(() => store.purge(), 10 * 60 * 1000).unref();

function shutdown() {
  console.log('shutting down');
  try { store.flush(); } catch (e) { /* ignore */ }
  if (imapTimer) clearInterval(imapTimer);
  try { server.close(); } catch (e) { /* ignore */ }
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
