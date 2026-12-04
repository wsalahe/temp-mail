'use strict';

const path = require('path');

function num(v, d) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : d;
}

const cfg = {
  domain: (process.env.MAIL_DOMAIN || 'mail.example.com').toLowerCase(),
  httpPort: num(process.env.PORT, 8787),
  host: process.env.HOST || '0.0.0.0',
  dataDir: process.env.DATA_DIR || path.join(__dirname, '..', 'data'),
  retentionHours: num(process.env.RETENTION_HOURS, 24),
  maxMessages: num(process.env.MAX_MESSAGES, 50),
  mode: (process.env.MAIL_SOURCE || 'smtp').toLowerCase(),

  smtp: {
    port: num(process.env.SMTP_PORT, 25)
  },

  imap: {
    host: process.env.IMAP_HOST || '',
    port: num(process.env.IMAP_PORT, 993),
    user: process.env.IMAP_USER || '',
    pass: process.env.IMAP_PASS || '',
    mailbox: process.env.IMAP_MAILBOX || 'INBOX',
    pollSeconds: num(process.env.IMAP_POLL_SECONDS, 20),
    tls: process.env.IMAP_TLS !== '0',
    fallbackInbox: (process.env.IMAP_FALLBACK_INBOX || '').toLowerCase()
  },

  // Optional: let an external provider push parsed mail in (POST /api/ingest)
  ingestSecret: process.env.INGEST_SECRET || ''
};

module.exports = cfg;
