'use strict';

const STORE_KEY = 'tempmail.inboxes.v1';
const POLL_MS = 5000;

const el = (id) => document.getElementById(id);
const state = {
  boxes: [],
  current: null,     // {address, token}
  messages: [],
  openId: null,
  timer: null,
  lastCount: 0
};

function loadBoxes() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    state.boxes = Array.isArray(raw) ? raw.filter((b) => b && b.address && b.token) : [];
  } catch (e) {
    state.boxes = [];
  }
}

function saveBoxes() {
  localStorage.setItem(STORE_KEY, JSON.stringify(state.boxes.slice(0, 12)));
}

function toast(text) {
  let t = document.querySelector('.toast');
  if (!t) {
    t = document.createElement('div');
    t.className = 'toast';
    document.body.appendChild(t);
  }
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 1800);
}

function setStatus(text, live) {
  const s = el('status');
  s.textContent = text;
  s.classList.toggle('live', !!live);
}

async function api(path, opts) {
  const res = await fetch(path, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
  return data;
}

async function createInbox() {
  setStatus('جاري الإنشاء...');
  try {
    const pick = el('domainPick');
    const want = pick ? pick.value : '';
    const box = await api('/api/inbox', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ domain: want }) });
    state.boxes.unshift({ address: box.address, token: box.token, createdAt: Date.now() });
    state.boxes = state.boxes.slice(0, 12);
    saveBoxes();
    await selectBox(box.token);
    toast('تم إنشاء عنوان جديد');
  } catch (e) {
    setStatus('خطأ');
    toast(e.message);
  }
}

async function selectBox(token) {
  const box = state.boxes.find((b) => b.token === token);
  if (!box) return;
  state.current = box;
  state.openId = null;
  el('address').value = box.address;
  const hd = el('domain');
  if (hd) hd.textContent = String(box.address || '').split('@')[1] || hd.textContent;
  el('view').innerHTML = '<div class="view-empty muted">اختر رسالة لعرضها.</div>';
  renderChips();
  await refresh(true);
}

async function refresh(force) {
  if (!state.current) return;
  try {
    const data = await api('/api/inbox/' + encodeURIComponent(state.current.token));
    state.messages = data.messages || [];
    renderList();
    setStatus('محدَّث ' + new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }), true);
    if (state.messages.length > state.lastCount && !force) toast('وصلت رسالة جديدة');
    state.lastCount = state.messages.length;
  } catch (e) {
    setStatus('خطأ في الاتصال');
    if (/not found|expired/.test(e.message)) {
      state.boxes = state.boxes.filter((b) => b.token !== state.current.token);
      saveBoxes();
      if (state.boxes.length) await selectBox(state.boxes[0].token);
      else await createInbox();
    }
  }
}

function renderChips() {
  const wrap = el('chips');
  wrap.innerHTML = '';
  for (const box of state.boxes) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip' + (state.current && box.token === state.current.token ? ' active' : '');
    b.textContent = box.address;
    b.addEventListener('click', () => selectBox(box.token));
    wrap.appendChild(b);
  }
}

function fmtTime(ts) {
  const d = new Date(ts);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return sameDay
    ? d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('ar-EG', { day: '2-digit', month: '2-digit' });
}

function renderList() {
  const list = el('list');
  const empty = el('empty');
  list.innerHTML = '';
  el('count').textContent = String(state.messages.length);
  empty.style.display = state.messages.length ? 'none' : 'block';
  for (const m of state.messages) {
    const li = document.createElement('li');
    if (m.id === state.openId) li.className = 'active';
    li.innerHTML = '<div class="msg-from"><strong></strong><time></time></div>'
      + '<div class="msg-subject"></div><div class="msg-preview"></div>';
    li.querySelector('strong').textContent = m.from || m.fromAddress || 'غير معروف';
    li.querySelector('time').textContent = fmtTime(m.receivedAt);
    li.querySelector('.msg-subject').textContent = m.subject || '(بدون موضوع)';
    li.querySelector('.msg-preview').textContent = m.preview || '';
    li.addEventListener('click', () => openMessage(m.id));
    list.appendChild(li);
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function openMessage(id) {
  state.openId = id;
  renderList();
  const view = el('view');
  view.innerHTML = '<div class="view-empty muted">جاري التحميل...</div>';
  try {
    const m = await api('/api/message/' + encodeURIComponent(state.current.token) + '/' + encodeURIComponent(id));
    view.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'view-head';
    const h3 = document.createElement('h3');
    h3.textContent = m.subject || '(بدون موضوع)';
    const meta = document.createElement('div');
    meta.className = 'view-meta';
    const from = document.createElement('span');
    from.textContent = 'من: ' + (m.from || m.fromAddress || '');
    const to = document.createElement('span');
    to.textContent = 'إلى: ' + (m.address || '');
    const when = document.createElement('span');
    when.textContent = 'التاريخ: ' + new Date(m.receivedAt).toLocaleString('ar-EG');
    meta.append(from, to, when);
    head.append(h3, meta);

    const body = document.createElement('div');
    body.className = 'view-body';
    if (m.text) {
      const pre = document.createElement('pre');
      pre.className = 'plain';
      pre.textContent = m.text;
      body.appendChild(pre);
    }
    if (m.html) {
      const det = document.createElement('details');
      det.className = 'html-toggle';
      const sum = document.createElement('summary');
      sum.textContent = 'عرض الرسالة بتنسيقها';
      det.appendChild(sum);
      const frame = document.createElement('iframe');
      frame.setAttribute('sandbox', '');
      frame.srcdoc = m.html;
      det.appendChild(frame);
      body.appendChild(det);
    }
    if (!m.text && !m.html) {
      const pre = document.createElement('pre');
      pre.textContent = '(رسالة فارغة)';
      body.appendChild(pre);
    }

    if (m.attachments && m.attachments.length) {
      const att = document.createElement('div');
      att.className = 'attachments';
      for (const a of m.attachments) {
        const s = document.createElement('span');
        s.textContent = a.name || 'مرفق';
        att.appendChild(s);
      }
      body.appendChild(att);
    }

    view.append(head, body);
    try {
      const top = view.getBoundingClientRect().top + window.scrollY - 70;
      window.scrollTo({ top, behavior: 'smooth' });
    } catch (e) { /* ignore */ }
  } catch (e) {
    view.innerHTML = '<div class="view-empty muted">' + escapeHtml(e.message) + '</div>';
  }
}

async function copyAddress() {
  const value = el('address').value;
  if (!value) return;
  try {
    await navigator.clipboard.writeText(value);
    toast('تم نسخ العنوان');
  } catch (e) {
    const input = el('address');
    input.select();
    document.execCommand('copy');
    toast('تم نسخ العنوان');
  }
}

async function clearMessages() {
  if (!state.current) return;
  try {
    await api('/api/inbox/' + encodeURIComponent(state.current.token) + '/clear', { method: 'POST' });
    state.messages = [];
    state.openId = null;
    el('view').innerHTML = '<div class="view-empty muted">اختر رسالة لعرضها.</div>';
    renderList();
    toast('تم حذف الرسائل');
  } catch (e) {
    toast(e.message);
  }
}

async function dropInbox() {
  if (!state.current) return;
  const box = state.current;
  try {
    await api('/api/inbox/' + encodeURIComponent(box.token), { method: 'DELETE' });
  } catch (e) { /* ignore */ }
  state.boxes = state.boxes.filter((b) => b.token !== box.token);
  saveBoxes();
  toast('تم حذف العنوان');
  if (state.boxes.length) await selectBox(state.boxes[0].token);
  else await createInbox();
}

async function loadDomains() {
  const sel = el('domainPick');
  if (!sel) return;
  try {
    const d = await api('/api/domains');
    sel.innerHTML = '';
    for (const item of (d.domains || [])) {
      const o = document.createElement('option');
      o.value = item.domain || '';
      o.textContent = item.domain ? item.domain : (item.label || item.provider || 'auto');
      sel.appendChild(o);
    }
    if (d.default) sel.value = d.default;
    sel.addEventListener('change', () => createInbox());
  } catch (e) { /* ignore */ }
}

async function boot() {
  try {
    const health = await api('/api/health');
    el('domain').textContent = health.domain;
  } catch (e) { /* ignore */ }
  await loadDomains();
  loadBoxes();

  // #t=<token> opens a specific inbox (shareable link)
  const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  const shared = hash.get('t');
  if (shared && !state.boxes.some((b) => b.token === shared)) {
    try {
      const data = await api('/api/inbox/' + encodeURIComponent(shared));
      state.boxes.unshift({ address: data.address, token: shared, createdAt: data.createdAt });
      saveBoxes();
    } catch (e) { /* ignore bad link */ }
  }

  if (state.boxes.length) await selectBox(state.boxes[0].token);
  else await createInbox();

  el('copy').addEventListener('click', copyAddress);
  el('new').addEventListener('click', createInbox);
  el('refresh').addEventListener('click', () => refresh(true));
  el('clear').addEventListener('click', clearMessages);
  el('drop').addEventListener('click', dropInbox);

  clearInterval(state.timer);
  state.timer = setInterval(() => refresh(false), POLL_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(false); });
}

boot();
