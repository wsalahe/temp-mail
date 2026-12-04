'use strict';

// Minimal IMAP client: LOGIN, SELECT, UID SEARCH UNSEEN, UID FETCH, UID STORE.
// Enough to pull a catch-all mailbox down for the temp mail service.

const tls = require('tls');
const net = require('net');

function quote(s) {
  return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
}

class ImapClient {
  constructor(o) {
    this.o = o;
    this.sock = null;
    this.buf = Buffer.alloc(0);
    this.tagN = 0;
    this.waiter = null;
    this.connected = false;
  }

  _open() {
    return new Promise((resolve, reject) => {
      const base = { host: this.o.host, port: this.o.port };
      const sock = this.o.tls === false
        ? net.connect(base)
        : tls.connect(Object.assign({ servername: this.o.host }, base));
      const fail = (e) => { this.connected = false; reject(e); };
      sock.setTimeout(60000, () => sock.destroy(new Error('imap timeout')));
      sock.once('error', fail);
      sock.on('error', (e) => {
        this.connected = false;
        if (this.waiter) { const w = this.waiter; this.waiter = null; w.reject(e); }
      });
      sock.on('close', () => {
        this.connected = false;
        if (this.waiter) { const w = this.waiter; this.waiter = null; w.reject(new Error('imap connection closed')); }
      });
      sock.on('data', (c) => { this.buf = Buffer.concat([this.buf, c]); this._pump(); });
      sock.once(this.o.tls === false ? 'connect' : 'secureConnect', () => { this.connected = true; resolve(); });
      this.sock = sock;
    });
  }

  _parse() {
    const b = this.buf;
    const i = b.indexOf('\r\n');
    if (i < 0) return null;
    const line = b.slice(0, i).toString('latin1');
    const m = /\{(\d+)\}$/.exec(line);
    if (m) {
      const n = parseInt(m[1], 10);
      if (b.length < i + 2 + n) return null;
      const literal = b.slice(i + 2, i + 2 + n);
      this.buf = b.slice(i + 2 + n);
      return { line, literal };
    }
    this.buf = b.slice(i + 2);
    return { line, literal: null };
  }

  _pump() {
    if (!this.waiter) return;
    const ev = this._parse();
    if (!ev) return;
    const w = this.waiter;
    this.waiter = null;
    w.resolve(ev);
  }

  _next() {
    const ev = this._parse();
    if (ev) return Promise.resolve(ev);
    return new Promise((resolve, reject) => { this.waiter = { resolve, reject }; });
  }

  _cmd(text) {
    const tag = 'a' + (++this.tagN);
    this.sock.write(tag + ' ' + text + '\r\n');
    const events = [];
    const loop = () => this._next().then((ev) => {
      events.push(ev);
      if (ev.line.startsWith(tag + ' ')) {
        const status = ev.line.slice(tag.length + 1).split(' ')[0].toUpperCase();
        if (status === 'OK') return events;
        throw new Error('IMAP ' + text.split(' ')[0] + ' failed: ' + ev.line);
      }
      return loop();
    });
    return loop();
  }

  async connect() {
    await this._open();
    await this._next(); // greeting
    await this._cmd('LOGIN ' + quote(this.o.user) + ' ' + quote(this.o.pass));
  }

  async select(mailbox) {
    await this._cmd('SELECT ' + quote(mailbox || 'INBOX'));
  }

  async searchUnseen() {
    const events = await this._cmd('UID SEARCH UNSEEN');
    const line = events.map((e) => e.line).find((l) => /^\* SEARCH/.test(l)) || '';
    return line.replace(/^\* SEARCH/, '').trim().split(/\s+/).filter(Boolean);
  }

  async fetchRaw(uid) {
    const events = await this._cmd('UID FETCH ' + uid + ' (BODY.PEEK[])');
    const hit = events.find((e) => e.literal);
    return hit ? hit.literal : null;
  }

  async markSeen(uid) {
    await this._cmd('UID STORE ' + uid + ' +FLAGS (\\Seen)');
  }

  close() {
    try { this.sock.write('a' + (++this.tagN) + ' LOGOUT\r\n'); } catch (e) { /* ignore */ }
    try { this.sock.end(); } catch (e) { /* ignore */ }
    this.connected = false;
  }
}

module.exports = { ImapClient };
