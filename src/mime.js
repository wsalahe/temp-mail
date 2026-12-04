'use strict';

// Minimal MIME parser: headers, RFC 2047 encoded words, multipart bodies,
// base64 and quoted-printable transfer encodings. No dependencies.

const CHARSETS = {
  'utf-8': 'utf8', utf8: 'utf8', 'us-ascii': 'latin1', ascii: 'latin1',
  'iso-8859-1': 'latin1', latin1: 'latin1', 'windows-1252': 'latin1',
  'iso-8859-15': 'latin1', 'koi8-r': 'latin1', 'gb2312': 'latin1', 'big5': 'latin1'
};

function headerEnd(buf) {
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] !== 0x0a) continue;
    if (buf[i + 1] === 0x0a) return { headEnd: i, bodyStart: i + 2 };
    if (buf[i + 1] === 0x0d && buf[i + 2] === 0x0a) return { headEnd: i, bodyStart: i + 3 };
  }
  return { headEnd: buf.length, bodyStart: buf.length };
}

function parseHeaders(text) {
  const out = {};
  const unfolded = text.replace(/\r?\n[ \t]+/g, ' ');
  for (const line of unfolded.split(/\r?\n/)) {
    if (!line) continue;
    const c = line.indexOf(':');
    if (c <= 0) continue;
    const k = line.slice(0, c).trim().toLowerCase();
    const v = line.slice(c + 1).trim();
    out[k] = out[k] ? out[k] + ', ' + v : v;
  }
  return out;
}

function decodeCharset(buf, cs) {
  const enc = CHARSETS[String(cs || '').trim().toLowerCase()] || 'utf8';
  return buf.toString(enc);
}

function qpToBuf(str) {
  return Buffer.from(
    str.replace(/=\r?\n/g, '').replace(/=([0-9A-Fa-f]{2})/g, (m, h) => String.fromCharCode(parseInt(h, 16))),
    'latin1'
  );
}

function decodeWords(s) {
  if (!s) return '';
  return s.replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (m, cs, enc, data) => {
    try {
      const buf = enc.toUpperCase() === 'B' ? Buffer.from(data, 'base64') : qpToBuf(data.replace(/_/g, ' '));
      return decodeCharset(buf, cs);
    } catch (e) {
      return m;
    }
  });
}

function parseParams(value) {
  const parts = String(value || '').split(';');
  const type = parts.shift().trim().toLowerCase();
  const params = {};
  for (const p of parts) {
    const eq = p.indexOf('=');
    if (eq < 0) continue;
    const k = p.slice(0, eq).trim().toLowerCase();
    let v = p.slice(eq + 1).trim();
    if (v.startsWith('"') && v.endsWith('"') && v.length > 1) v = v.slice(1, -1).replace(/\\(.)/g, '$1');
    params[k] = v;
  }
  return { type, params };
}

function decodeTransfer(buf, cte) {
  const enc = String(cte || '').toLowerCase().trim();
  if (enc === 'base64') {
    const clean = buf.toString('latin1').replace(/[^A-Za-z0-9+/=]/g, '');
    return Buffer.from(clean, 'base64');
  }
  if (enc === 'quoted-printable') return qpToBuf(buf.toString('latin1'));
  return buf;
}

function splitMultipart(body, boundary) {
  const delim = Buffer.from('--' + boundary);
  const out = [];
  let idx = body.indexOf(delim);
  while (idx >= 0) {
    let start = idx + delim.length;
    if (body.slice(start, start + 2).toString('latin1') === '--') break;
    const nl = body.indexOf(0x0a, start);
    if (nl < 0) break;
    start = nl + 1;
    const next = body.indexOf(delim, start);
    const end = next < 0 ? body.length : next;
    let slice = body.slice(start, end);
    if (slice.length >= 2 && slice[slice.length - 2] === 0x0d && slice[slice.length - 1] === 0x0a) slice = slice.slice(0, -2);
    else if (slice.length >= 1 && slice[slice.length - 1] === 0x0a) slice = slice.slice(0, -1);
    out.push(slice);
    idx = next;
  }
  return out;
}

function parsePart(buf) {
  const { headEnd, bodyStart } = headerEnd(buf);
  const headers = parseHeaders(buf.slice(0, headEnd).toString('latin1'));
  const body = buf.slice(bodyStart);
  const ct = parseParams(headers['content-type'] || 'text/plain; charset=utf-8');
  if (ct.type.startsWith('multipart/')) {
    const boundary = ct.params.boundary;
    if (!boundary) return [];
    return splitMultipart(body, boundary).flatMap(parsePart);
  }
  const text = decodeCharset(decodeTransfer(body, headers['content-transfer-encoding']), ct.params.charset);
  return [{
    type: ct.type,
    headers,
    text,
    disposition: headers['content-disposition'] || '',
    filename: parseParams(headers['content-disposition']).params.filename || ct.params.name || ''
  }];
}

function stripHtml(html) {
  return String(html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function firstAddress(value) {
  const m = /<([^>]+)>/.exec(value || '');
  if (m) return m[1].trim().toLowerCase();
  const plain = String(value || '').split(',')[0].trim().replace(/^["']|["']$/g, '');
  return /@/.test(plain) ? plain.toLowerCase() : '';
}

function addressesIn(value) {
  const out = [];
  const re = /[^\s,;"'<>]+@[^\s,;"'<>]+/g;
  const s = decodeWords(value || '');
  let m;
  while ((m = re.exec(s))) out.push(m[0].toLowerCase().replace(/[.,;]+$/, ''));
  return out;
}

function parseMessage(raw) {
  const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
  const { headEnd, bodyStart } = headerEnd(buf);
  const headers = parseHeaders(buf.slice(0, headEnd).toString('latin1'));
  const body = buf.slice(bodyStart);
  const ct = parseParams(headers['content-type'] || 'text/plain; charset=utf-8');

  let leaves;
  if (ct.type.startsWith('multipart/') && ct.params.boundary) {
    leaves = splitMultipart(body, ct.params.boundary).flatMap(parsePart);
  } else {
    leaves = parsePart(buf);
  }

  const inline = leaves.filter((l) => !/^\s*attachment/i.test(l.disposition || ''));
  const textPart = inline.find((l) => l.type === 'text/plain');
  const htmlPart = inline.find((l) => l.type === 'text/html');
  const attachments = leaves.filter((l) => /^\s*attachment/i.test(l.disposition || '') || (l.filename && l.type !== 'text/plain' && l.type !== 'text/html'));

  const from = decodeWords(headers['from'] || '');
  const nameMatch = /^\s*"?([^"<]*?)"?\s*</.exec(from);

  const recipients = [];
  for (const key of ['to', 'cc', 'delivered-to', 'x-original-to']) {
    for (const a of addressesIn(headers[key])) if (!recipients.includes(a)) recipients.push(a);
  }

  return {
    from,
    fromAddress: firstAddress(from),
    fromName: nameMatch ? nameMatch[1].trim() : '',
    to: decodeWords(headers['to'] || ''),
    cc: decodeWords(headers['cc'] || ''),
    recipients,
    subject: decodeWords(headers['subject'] || '').trim() || '(no subject)',
    date: headers['date'] || '',
    messageId: headers['message-id'] || '',
    text: textPart ? textPart.text : (htmlPart ? stripHtml(htmlPart.text) : ''),
    html: htmlPart ? htmlPart.text : '',
    attachments: attachments.map((a) => ({ name: a.filename || 'attachment', type: a.type, size: Buffer.byteLength(a.text || '', 'utf8') })),
    headers
  };
}

module.exports = { parseMessage, decodeWords, addressesIn, stripHtml, parseParams };
