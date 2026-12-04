'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';

function randomLocal(len = 9) {
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

class Store {
  constructor(opts) {
    this.dataDir = opts.dataDir;
    this.domain = opts.domain;
    this.retentionHours = opts.retentionHours;
    this.maxMessages = opts.maxMessages;
    this.inboxes = new Map();   // address -> inbox
    this.byToken = new Map();   // token -> address
    this.file = path.join(this.dataDir, 'state.json');
    this.saveTimer = null;
  }

  load() {
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      for (const box of raw.inboxes || []) {
        this.inboxes.set(box.address, box);
        this.byToken.set(box.token, box.address);
      }
    } catch (e) {
      if (e.code !== 'ENOENT') console.warn('[store] could not load state:', e.message);
    }
  }

  save() {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.flush();
    }, 300);
  }

  flush() {
    try {
      fs.mkdirSync(this.dataDir, { recursive: true });
      const tmp = this.file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({ inboxes: [...this.inboxes.values()] }));
      fs.renameSync(tmp, this.file);
    } catch (e) {
      console.error('[store] save failed:', e.message);
    }
  }

  createInbox(local) {
    let address;
    do {
      address = (local || randomLocal()) + '@' + this.domain;
    } while (this.inboxes.has(address));
    const token = crypto.randomBytes(24).toString('hex');
    const box = { address, token, createdAt: Date.now(), messages: [] };
    this.inboxes.set(address, box);
    this.byToken.set(token, address);
    this.save();
    return { address, token, domain: this.domain };
  }

  inboxByToken(token) {
    const address = this.byToken.get(String(token || ''));
    return address ? this.inboxes.get(address) : null;
  }

  addMessage(parsed, recipients) {
    const stored = [];
    const seen = new Set();
    for (const rcpt of recipients || []) {
      const address = String(rcpt).toLowerCase();
      if (seen.has(address)) continue;
      seen.add(address);
      const box = this.inboxes.get(address);
      if (!box) continue;
      const msg = {
        id: crypto.randomUUID(),
        receivedAt: Date.now(),
        from: parsed.from,
        fromName: parsed.fromName,
        fromAddress: parsed.fromAddress,
        to: parsed.to,
        subject: parsed.subject,
        date: parsed.date,
        text: parsed.text,
        html: parsed.html,
        attachments: parsed.attachments,
        size: Buffer.byteLength(parsed.text || '', 'utf8') + Buffer.byteLength(parsed.html || '', 'utf8')
      };
      box.messages.unshift(msg);
      if (box.messages.length > this.maxMessages) box.messages.length = this.maxMessages;
      stored.push({ address, id: msg.id });
    }
    if (stored.length) this.save();
    return stored;
  }

  summary(box) {
    return {
      address: box.address,
      domain: this.domain,
      createdAt: box.createdAt,
      expiresAt: box.createdAt + this.retentionHours * 3600e3,
      messages: box.messages.map((m) => ({
        id: m.id,
        from: m.fromName || m.fromAddress,
        fromAddress: m.fromAddress,
        subject: m.subject,
        receivedAt: m.receivedAt,
        preview: (m.text || '').replace(/\s+/g, ' ').trim().slice(0, 160),
        hasHtml: !!m.html,
        attachments: (m.attachments || []).length
      }))
    };
  }

  messages(token) {
    const box = this.inboxByToken(token);
    return box ? this.summary(box) : null;
  }

  message(token, id) {
    const box = this.inboxByToken(token);
    if (!box) return null;
    const m = box.messages.find((x) => x.id === id);
    if (!m) return null;
    return Object.assign({ address: box.address }, m);
  }

  deleteMessages(token) {
    const box = this.inboxByToken(token);
    if (!box) return false;
    box.messages = [];
    this.save();
    return true;
  }

  deleteInbox(token) {
    const box = this.inboxByToken(token);
    if (!box) return false;
    this.inboxes.delete(box.address);
    this.byToken.delete(box.token);
    this.save();
    return true;
  }

  purge() {
    const cutoff = Date.now() - this.retentionHours * 3600e3;
    let changed = false;
    for (const [address, box] of this.inboxes) {
      const before = box.messages.length;
      box.messages = box.messages.filter((m) => m.receivedAt > cutoff);
      if (box.messages.length !== before) changed = true;
      if (!box.messages.length && box.createdAt < cutoff) {
        this.inboxes.delete(address);
        this.byToken.delete(box.token);
        changed = true;
      }
    }
    if (changed) this.save();
  }
}

module.exports = Store;
