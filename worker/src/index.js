// Temp Mail on Cloudflare Workers: web UI + JSON API + KV storage + inbound webhook.
// Deploy with a KV binding named INBOX and the secret INGEST_SECRET.

const ASSETS = {
  "/": { type: 'text/html; charset=utf-8', body: "<!doctype html>\n<html lang=\"ar\" dir=\"rtl\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>\u0628\u0631\u064a\u062f \u0645\u0624\u0642\u062a - Temp Mail</title>\n<meta name=\"description\" content=\"\u0628\u0631\u064a\u062f \u0645\u0624\u0642\u062a \u0639\u0644\u0649 \u0633\u064a\u0631\u0641\u0631\u0643 \u0627\u0644\u062e\u0627\u0635: \u0639\u0646\u0627\u0648\u064a\u0646 \u0644\u0645\u0631\u0629 \u0648\u0627\u062d\u062f\u0629 \u0648\u0635\u0646\u062f\u0648\u0642 \u0648\u0627\u0631\u062f \u0644\u0643\u0644 \u0639\u0646\u0648\u0627\u0646.\">\n<link rel=\"icon\" href=\"/favicon.svg\" type=\"image/svg+xml\">\n<link rel=\"stylesheet\" href=\"/style.css?v=3\">\n</head>\n<body>\n<header class=\"top\">\n  <div class=\"brand\">\n    <svg class=\"logo\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M3 6.5A2.5 2.5 0 0 1 5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-11Zm2.2.5 6.8 5.2L18.8 7H5.2Z\"/></svg>\n    <div>\n      <h1>\u0628\u0631\u064a\u062f \u0645\u0624\u0642\u062a</h1>\n      <p class=\"sub\">Temp Mail \u00b7 <span id=\"domain\">...</span></p>\n    </div>\n  </div>\n  <div class=\"top-actions\">\n    <span id=\"status\" class=\"status\" title=\"\u062d\u0627\u0644\u0629 \u0627\u0644\u062a\u062d\u062f\u064a\u062b\">\u062c\u0627\u0647\u0632</span>\n    <button id=\"refresh\" class=\"btn ghost\" type=\"button\">\u062a\u062d\u062f\u064a\u062b</button>\n    <button id=\"new\" class=\"btn\" type=\"button\">\u0639\u0646\u0648\u0627\u0646 \u062c\u062f\u064a\u062f</button>\n  </div>\n</header>\n\n<main class=\"wrap\">\n  <section class=\"address-card\">\n    <div class=\"address-row\">\n      <input id=\"address\" class=\"address\" readonly value=\"\" dir=\"ltr\" aria-label=\"\u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u062d\u0627\u0644\u064a\">\n      <button id=\"copy\" class=\"btn copy\" type=\"button\">\u0646\u0633\u062e</button>\n    </div>\n    <div class=\"address-meta\">\n      <label class=\"domain-pick\" for=\"domainPick\">\u0627\u0644\u0646\u0637\u0627\u0642\n        <select id=\"domainPick\" aria-label=\"\u0627\u062e\u062a\u0631 \u0627\u0644\u0646\u0637\u0627\u0642\"></select>\n      </label>\n      <span id=\"expiry\">\u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0635\u0627\u0644\u062d \u0662\u0664 \u0633\u0627\u0639\u0629</span>\n      <button id=\"clear\" class=\"link-btn\" type=\"button\">\u062d\u0630\u0641 \u0627\u0644\u0631\u0633\u0627\u0626\u0644</button>\n      <button id=\"drop\" class=\"link-btn danger\" type=\"button\">\u062d\u0630\u0641 \u0627\u0644\u0639\u0646\u0648\u0627\u0646</button>\n    </div>\n  </section>\n\n  <section class=\"chips\" id=\"chips\" aria-label=\"\u0639\u0646\u0627\u0648\u064a\u0646\u064a\"></section>\n\n  <section class=\"layout\">\n    <div class=\"list-pane\">\n      <div class=\"pane-head\">\n        <h2>\u0635\u0646\u062f\u0648\u0642 \u0627\u0644\u0648\u0627\u0631\u062f</h2>\n        <span id=\"count\" class=\"badge\">0</span>\n      </div>\n      <ul id=\"list\" class=\"msg-list\"></ul>\n      <div id=\"empty\" class=\"empty\">\n        <p>\u0644\u0627 \u062a\u0648\u062c\u062f \u0631\u0633\u0627\u0626\u0644 \u0628\u0639\u062f.</p>\n        <p class=\"muted\">\u0627\u0633\u062a\u062e\u062f\u0645 \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0623\u0639\u0644\u0627\u0647 \u0644\u0644\u062a\u0633\u062c\u064a\u0644 \u0641\u064a \u0623\u064a \u0645\u0648\u0642\u0639\u060c \u0648\u0633\u062a\u0638\u0647\u0631 \u0631\u0633\u0627\u0644\u062a\u0647 \u0647\u0646\u0627 \u062a\u0644\u0642\u0627\u0626\u064a\u0627\u064b.</p>\n      </div>\n    </div>\n    <div class=\"view-pane\" id=\"view\">\n      <div class=\"view-empty muted\">\u0627\u062e\u062a\u0631 \u0631\u0633\u0627\u0644\u0629 \u0644\u0639\u0631\u0636\u0647\u0627.</div>\n    </div>\n  </section>\n</main>\n\n<footer class=\"foot\">\n  <span>\u0627\u0644\u0631\u0633\u0627\u0626\u0644 \u062a\u064f\u062d\u0630\u0641 \u062a\u0644\u0642\u0627\u0626\u064a\u0627\u064b \u0628\u0639\u062f \u0627\u0646\u062a\u0647\u0627\u0621 \u0627\u0644\u0645\u062f\u0629. \u0644\u0627 \u062a\u0633\u062a\u062e\u062f\u0645 \u0647\u0630\u0627 \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0644\u062d\u0633\u0627\u0628\u0627\u062a \u0645\u0647\u0645\u0629 \u0623\u0648 \u0628\u0646\u0643\u064a\u0629. \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u064a\u0638\u0647\u0631 \u0628\u0646\u0637\u0627\u0642\u0647 \u0627\u0644\u0643\u0627\u0645\u0644 \u0623\u0639\u0644\u0649 \u0627\u0644\u0635\u0641\u062d\u0629\u061b \u0648\u0647\u0648 \u0646\u0637\u0627\u0642 \u062e\u062f\u0645\u0629 \u0628\u0631\u064a\u062f \u0645\u0624\u0642\u062a \u062e\u0627\u0631\u062c\u064a\u0629\u060c \u0648\u0644\u064a\u0633 \u0646\u0637\u0627\u0642\u0643 \u0627\u0644\u062e\u0627\u0635.</span>\n</footer>\n\n<script src=\"/app.js?v=3\"></script>\n</body>\n</html>\n" },
  "/index.html": { type: 'text/html; charset=utf-8', body: "<!doctype html>\n<html lang=\"ar\" dir=\"rtl\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>\u0628\u0631\u064a\u062f \u0645\u0624\u0642\u062a - Temp Mail</title>\n<meta name=\"description\" content=\"\u0628\u0631\u064a\u062f \u0645\u0624\u0642\u062a \u0639\u0644\u0649 \u0633\u064a\u0631\u0641\u0631\u0643 \u0627\u0644\u062e\u0627\u0635: \u0639\u0646\u0627\u0648\u064a\u0646 \u0644\u0645\u0631\u0629 \u0648\u0627\u062d\u062f\u0629 \u0648\u0635\u0646\u062f\u0648\u0642 \u0648\u0627\u0631\u062f \u0644\u0643\u0644 \u0639\u0646\u0648\u0627\u0646.\">\n<link rel=\"icon\" href=\"/favicon.svg\" type=\"image/svg+xml\">\n<link rel=\"stylesheet\" href=\"/style.css?v=3\">\n</head>\n<body>\n<header class=\"top\">\n  <div class=\"brand\">\n    <svg class=\"logo\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M3 6.5A2.5 2.5 0 0 1 5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-11Zm2.2.5 6.8 5.2L18.8 7H5.2Z\"/></svg>\n    <div>\n      <h1>\u0628\u0631\u064a\u062f \u0645\u0624\u0642\u062a</h1>\n      <p class=\"sub\">Temp Mail \u00b7 <span id=\"domain\">...</span></p>\n    </div>\n  </div>\n  <div class=\"top-actions\">\n    <span id=\"status\" class=\"status\" title=\"\u062d\u0627\u0644\u0629 \u0627\u0644\u062a\u062d\u062f\u064a\u062b\">\u062c\u0627\u0647\u0632</span>\n    <button id=\"refresh\" class=\"btn ghost\" type=\"button\">\u062a\u062d\u062f\u064a\u062b</button>\n    <button id=\"new\" class=\"btn\" type=\"button\">\u0639\u0646\u0648\u0627\u0646 \u062c\u062f\u064a\u062f</button>\n  </div>\n</header>\n\n<main class=\"wrap\">\n  <section class=\"address-card\">\n    <div class=\"address-row\">\n      <input id=\"address\" class=\"address\" readonly value=\"\" dir=\"ltr\" aria-label=\"\u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u062d\u0627\u0644\u064a\">\n      <button id=\"copy\" class=\"btn copy\" type=\"button\">\u0646\u0633\u062e</button>\n    </div>\n    <div class=\"address-meta\">\n      <label class=\"domain-pick\" for=\"domainPick\">\u0627\u0644\u0646\u0637\u0627\u0642\n        <select id=\"domainPick\" aria-label=\"\u0627\u062e\u062a\u0631 \u0627\u0644\u0646\u0637\u0627\u0642\"></select>\n      </label>\n      <span id=\"expiry\">\u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0635\u0627\u0644\u062d \u0662\u0664 \u0633\u0627\u0639\u0629</span>\n      <button id=\"clear\" class=\"link-btn\" type=\"button\">\u062d\u0630\u0641 \u0627\u0644\u0631\u0633\u0627\u0626\u0644</button>\n      <button id=\"drop\" class=\"link-btn danger\" type=\"button\">\u062d\u0630\u0641 \u0627\u0644\u0639\u0646\u0648\u0627\u0646</button>\n    </div>\n  </section>\n\n  <section class=\"chips\" id=\"chips\" aria-label=\"\u0639\u0646\u0627\u0648\u064a\u0646\u064a\"></section>\n\n  <section class=\"layout\">\n    <div class=\"list-pane\">\n      <div class=\"pane-head\">\n        <h2>\u0635\u0646\u062f\u0648\u0642 \u0627\u0644\u0648\u0627\u0631\u062f</h2>\n        <span id=\"count\" class=\"badge\">0</span>\n      </div>\n      <ul id=\"list\" class=\"msg-list\"></ul>\n      <div id=\"empty\" class=\"empty\">\n        <p>\u0644\u0627 \u062a\u0648\u062c\u062f \u0631\u0633\u0627\u0626\u0644 \u0628\u0639\u062f.</p>\n        <p class=\"muted\">\u0627\u0633\u062a\u062e\u062f\u0645 \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0623\u0639\u0644\u0627\u0647 \u0644\u0644\u062a\u0633\u062c\u064a\u0644 \u0641\u064a \u0623\u064a \u0645\u0648\u0642\u0639\u060c \u0648\u0633\u062a\u0638\u0647\u0631 \u0631\u0633\u0627\u0644\u062a\u0647 \u0647\u0646\u0627 \u062a\u0644\u0642\u0627\u0626\u064a\u0627\u064b.</p>\n      </div>\n    </div>\n    <div class=\"view-pane\" id=\"view\">\n      <div class=\"view-empty muted\">\u0627\u062e\u062a\u0631 \u0631\u0633\u0627\u0644\u0629 \u0644\u0639\u0631\u0636\u0647\u0627.</div>\n    </div>\n  </section>\n</main>\n\n<footer class=\"foot\">\n  <span>\u0627\u0644\u0631\u0633\u0627\u0626\u0644 \u062a\u064f\u062d\u0630\u0641 \u062a\u0644\u0642\u0627\u0626\u064a\u0627\u064b \u0628\u0639\u062f \u0627\u0646\u062a\u0647\u0627\u0621 \u0627\u0644\u0645\u062f\u0629. \u0644\u0627 \u062a\u0633\u062a\u062e\u062f\u0645 \u0647\u0630\u0627 \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u0644\u062d\u0633\u0627\u0628\u0627\u062a \u0645\u0647\u0645\u0629 \u0623\u0648 \u0628\u0646\u0643\u064a\u0629. \u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u064a\u0638\u0647\u0631 \u0628\u0646\u0637\u0627\u0642\u0647 \u0627\u0644\u0643\u0627\u0645\u0644 \u0623\u0639\u0644\u0649 \u0627\u0644\u0635\u0641\u062d\u0629\u061b \u0648\u0647\u0648 \u0646\u0637\u0627\u0642 \u062e\u062f\u0645\u0629 \u0628\u0631\u064a\u062f \u0645\u0624\u0642\u062a \u062e\u0627\u0631\u062c\u064a\u0629\u060c \u0648\u0644\u064a\u0633 \u0646\u0637\u0627\u0642\u0643 \u0627\u0644\u062e\u0627\u0635.</span>\n</footer>\n\n<script src=\"/app.js?v=3\"></script>\n</body>\n</html>\n" },
  "/style.css": { type: 'text/css; charset=utf-8', body: ":root {\n  --bg: #0d1117;\n  --panel: #161b22;\n  --panel-2: #1c2129;\n  --line: #263041;\n  --text: #e6edf3;\n  --muted: #8b949e;\n  --accent: #2f81f7;\n  --accent-2: #1f6feb;\n  --danger: #f85149;\n  --ok: #3fb950;\n}\n\n* { box-sizing: border-box; }\n\nbody {\n  margin: 0;\n  background: var(--bg);\n  color: var(--text);\n  font-family: \"Segoe UI\", Tahoma, \"Noto Naskh Arabic\", system-ui, sans-serif;\n  font-size: 15px;\n  line-height: 1.55;\n}\n\n.top {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  padding: 14px 18px;\n  background: var(--panel);\n  border-bottom: 1px solid var(--line);\n  position: sticky;\n  top: 0;\n  z-index: 5;\n  flex-wrap: wrap;\n}\n\n.brand { display: flex; align-items: center; gap: 10px; }\n.logo { width: 30px; height: 30px; fill: var(--accent); }\n.brand h1 { font-size: 18px; margin: 0; font-weight: 700; }\n.sub { margin: 0; font-size: 12px; color: var(--muted); }\n.sub span { color: var(--accent); }\n\n.top-actions { display: flex; align-items: center; gap: 8px; }\n\n.status { font-size: 12px; color: var(--muted); min-width: 64px; text-align: center; }\n.status.live { color: var(--ok); }\n\n.btn {\n  border: 1px solid var(--accent-2);\n  background: var(--accent-2);\n  color: #fff;\n  padding: 8px 14px;\n  border-radius: 8px;\n  font-size: 14px;\n  cursor: pointer;\n  font-family: inherit;\n}\n.btn:hover { background: var(--accent); }\n.btn.ghost { background: transparent; color: var(--text); border-color: var(--line); }\n.btn.ghost:hover { border-color: var(--accent); }\n.btn.copy { min-width: 74px; }\n\n.wrap { max-width: 1100px; margin: 18px auto; padding: 0 16px; }\n\n.address-card {\n  background: var(--panel);\n  border: 1px solid var(--line);\n  border-radius: 14px;\n  padding: 14px;\n}\n\n.address-row { display: flex; gap: 8px; }\n.address {\n  flex: 1;\n  background: var(--bg);\n  border: 1px solid var(--line);\n  border-radius: 10px;\n  color: var(--text);\n  padding: 12px 14px;\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n  font-size: 17px;\n  text-align: center;\n  letter-spacing: 0.3px;\n}\n\n.address-meta {\n  display: flex;\n  gap: 14px;\n  align-items: center;\n  margin-top: 10px;\n  font-size: 12px;\n  color: var(--muted);\n  flex-wrap: wrap;\n}\n\n.link-btn {\n  background: none;\n  border: 0;\n  color: var(--muted);\n  cursor: pointer;\n  font-size: 12px;\n  font-family: inherit;\n  padding: 0;\n  text-decoration: underline;\n}\n.link-btn.danger { color: var(--danger); }\n\n.chips { display: flex; gap: 8px; flex-wrap: wrap; margin: 14px 0; }\n.chip {\n  border: 1px solid var(--line);\n  background: var(--panel);\n  color: var(--text);\n  border-radius: 999px;\n  padding: 6px 12px;\n  font-size: 12.5px;\n  cursor: pointer;\n  font-family: ui-monospace, Menlo, Consolas, monospace;\n  direction: ltr;\n}\n.chip.active { border-color: var(--accent); background: #12233d; }\n.chip .dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--accent); margin-inline-start: 6px; }\n\n.layout { display: grid; grid-template-columns: 380px 1fr; gap: 14px; align-items: start; }\n\n.list-pane, .view-pane {\n  background: var(--panel);\n  border: 1px solid var(--line);\n  border-radius: 14px;\n  min-height: 380px;\n  overflow: hidden;\n}\n\n.pane-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  padding: 12px 14px;\n  border-bottom: 1px solid var(--line);\n}\n.pane-head h2 { font-size: 15px; margin: 0; }\n.badge {\n  background: var(--panel-2);\n  border: 1px solid var(--line);\n  border-radius: 999px;\n  padding: 1px 9px;\n  font-size: 12px;\n  color: var(--muted);\n}\n\n.msg-list { list-style: none; margin: 0; padding: 0; max-height: 560px; overflow-y: auto; }\n.msg-list li {\n  padding: 11px 14px;\n  border-bottom: 1px solid var(--line);\n  cursor: pointer;\n}\n.msg-list li:hover { background: var(--panel-2); }\n.msg-list li.active { background: #12233d; }\n.msg-from { display: flex; justify-content: space-between; gap: 8px; font-size: 13.5px; }\n.msg-from strong { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.msg-from time { color: var(--muted); font-size: 11.5px; white-space: nowrap; }\n.msg-subject { font-size: 13.5px; margin-top: 2px; }\n.msg-preview { font-size: 12px; color: var(--muted); margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n\n.empty { padding: 28px 18px; text-align: center; }\n.empty p { margin: 6px 0; }\n.muted { color: var(--muted); font-size: 13px; }\n\n.view-pane { padding: 0; }\n.view-empty { padding: 40px 18px; text-align: center; }\n.view-head { padding: 14px; border-bottom: 1px solid var(--line); }\n.view-head h3 { margin: 0 0 6px; font-size: 16px; }\n.view-meta { font-size: 12px; color: var(--muted); display: flex; flex-direction: column; gap: 2px; }\n.view-body { padding: 14px; }\n.view-body pre {\n  white-space: pre-wrap;\n  word-break: break-word;\n  font-family: inherit;\n  margin: 0;\n  font-size: 14px;\n}\n.view-body iframe {\n  width: 100%;\n  min-height: 420px;\n  border: 1px solid var(--line);\n  border-radius: 10px;\n  background: #fff;\n}\n.attachments { margin-top: 12px; font-size: 12px; color: var(--muted); }\n.attachments span { display: inline-block; border: 1px solid var(--line); border-radius: 8px; padding: 3px 8px; margin: 0 0 4px 4px; }\n\n.foot { text-align: center; color: var(--muted); font-size: 12px; padding: 18px; }\n\n.toast {\n  position: fixed;\n  inset-inline: 0;\n  bottom: 18px;\n  margin: auto;\n  width: max-content;\n  max-width: 90%;\n  background: #12351f;\n  border: 1px solid #1f6b3a;\n  color: #d7ffe4;\n  padding: 8px 16px;\n  border-radius: 999px;\n  font-size: 13px;\n  opacity: 0;\n  transform: translateY(8px);\n  transition: opacity .18s ease, transform .18s ease;\n  pointer-events: none;\n}\n.toast.show { opacity: 1; transform: translateY(0); }\n\n@media (max-width: 820px) {\n  .layout { grid-template-columns: 1fr; }\n  .address { font-size: 15px; }\n  .msg-list { max-height: 340px; }\n}\n\n.domain-pick { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); }\n.domain-pick select {\n  background: var(--bg); color: var(--text); border: 1px solid var(--line);\n  border-radius: 8px; padding: 5px 8px; font-family: ui-monospace, Menlo, Consolas, monospace;\n  font-size: 12px; direction: ltr; max-width: 62vw;\n}\n.view-body pre.plain { margin-bottom: 4px; }\n.view-body details.html-toggle { margin-top: 12px; }\n.view-body details.html-toggle summary { cursor: pointer; font-size: 12px; color: var(--muted); margin-bottom: 8px; }\n.view-body details.html-toggle iframe { min-height: 360px; }\n" },
  "/app.js": { type: 'application/javascript; charset=utf-8', body: "'use strict';\n\nconst STORE_KEY = 'tempmail.inboxes.v1';\nconst POLL_MS = 5000;\n\nconst el = (id) => document.getElementById(id);\nconst state = {\n  boxes: [],\n  current: null,     // {address, token}\n  messages: [],\n  openId: null,\n  timer: null,\n  lastCount: 0\n};\n\nfunction loadBoxes() {\n  try {\n    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');\n    state.boxes = Array.isArray(raw) ? raw.filter((b) => b && b.address && b.token) : [];\n  } catch (e) {\n    state.boxes = [];\n  }\n}\n\nfunction saveBoxes() {\n  localStorage.setItem(STORE_KEY, JSON.stringify(state.boxes.slice(0, 12)));\n}\n\nfunction toast(text) {\n  let t = document.querySelector('.toast');\n  if (!t) {\n    t = document.createElement('div');\n    t.className = 'toast';\n    document.body.appendChild(t);\n  }\n  t.textContent = text;\n  t.classList.add('show');\n  clearTimeout(t._h);\n  t._h = setTimeout(() => t.classList.remove('show'), 1800);\n}\n\nfunction setStatus(text, live) {\n  const s = el('status');\n  s.textContent = text;\n  s.classList.toggle('live', !!live);\n}\n\nasync function api(path, opts) {\n  const res = await fetch(path, opts);\n  const data = await res.json().catch(() => ({}));\n  if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));\n  return data;\n}\n\nasync function createInbox() {\n  setStatus('\u062c\u0627\u0631\u064a \u0627\u0644\u0625\u0646\u0634\u0627\u0621...');\n  try {\n    const pick = el('domainPick');\n    const want = pick ? pick.value : '';\n    const box = await api('/api/inbox', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ domain: want }) });\n    state.boxes.unshift({ address: box.address, token: box.token, createdAt: Date.now() });\n    state.boxes = state.boxes.slice(0, 12);\n    saveBoxes();\n    await selectBox(box.token);\n    toast('\u062a\u0645 \u0625\u0646\u0634\u0627\u0621 \u0639\u0646\u0648\u0627\u0646 \u062c\u062f\u064a\u062f');\n  } catch (e) {\n    setStatus('\u062e\u0637\u0623');\n    toast(e.message);\n  }\n}\n\nasync function selectBox(token) {\n  const box = state.boxes.find((b) => b.token === token);\n  if (!box) return;\n  state.current = box;\n  state.openId = null;\n  el('address').value = box.address;\n  const hd = el('domain');\n  if (hd) hd.textContent = String(box.address || '').split('@')[1] || hd.textContent;\n  el('view').innerHTML = '<div class=\"view-empty muted\">\u0627\u062e\u062a\u0631 \u0631\u0633\u0627\u0644\u0629 \u0644\u0639\u0631\u0636\u0647\u0627.</div>';\n  renderChips();\n  await refresh(true);\n}\n\nasync function refresh(force) {\n  if (!state.current) return;\n  try {\n    const data = await api('/api/inbox/' + encodeURIComponent(state.current.token));\n    state.messages = data.messages || [];\n    renderList();\n    setStatus('\u0645\u062d\u062f\u064e\u0651\u062b ' + new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }), true);\n    if (state.messages.length > state.lastCount && !force) toast('\u0648\u0635\u0644\u062a \u0631\u0633\u0627\u0644\u0629 \u062c\u062f\u064a\u062f\u0629');\n    state.lastCount = state.messages.length;\n  } catch (e) {\n    setStatus('\u062e\u0637\u0623 \u0641\u064a \u0627\u0644\u0627\u062a\u0635\u0627\u0644');\n    if (/not found|expired/.test(e.message)) {\n      state.boxes = state.boxes.filter((b) => b.token !== state.current.token);\n      saveBoxes();\n      if (state.boxes.length) await selectBox(state.boxes[0].token);\n      else await createInbox();\n    }\n  }\n}\n\nfunction renderChips() {\n  const wrap = el('chips');\n  wrap.innerHTML = '';\n  for (const box of state.boxes) {\n    const b = document.createElement('button');\n    b.type = 'button';\n    b.className = 'chip' + (state.current && box.token === state.current.token ? ' active' : '');\n    b.textContent = box.address;\n    b.addEventListener('click', () => selectBox(box.token));\n    wrap.appendChild(b);\n  }\n}\n\nfunction fmtTime(ts) {\n  const d = new Date(ts);\n  const today = new Date();\n  const sameDay = d.toDateString() === today.toDateString();\n  return sameDay\n    ? d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })\n    : d.toLocaleDateString('ar-EG', { day: '2-digit', month: '2-digit' });\n}\n\nfunction renderList() {\n  const list = el('list');\n  const empty = el('empty');\n  list.innerHTML = '';\n  el('count').textContent = String(state.messages.length);\n  empty.style.display = state.messages.length ? 'none' : 'block';\n  for (const m of state.messages) {\n    const li = document.createElement('li');\n    if (m.id === state.openId) li.className = 'active';\n    li.innerHTML = '<div class=\"msg-from\"><strong></strong><time></time></div>'\n      + '<div class=\"msg-subject\"></div><div class=\"msg-preview\"></div>';\n    li.querySelector('strong').textContent = m.from || m.fromAddress || '\u063a\u064a\u0631 \u0645\u0639\u0631\u0648\u0641';\n    li.querySelector('time').textContent = fmtTime(m.receivedAt);\n    li.querySelector('.msg-subject').textContent = m.subject || '(\u0628\u062f\u0648\u0646 \u0645\u0648\u0636\u0648\u0639)';\n    li.querySelector('.msg-preview').textContent = m.preview || '';\n    li.addEventListener('click', () => openMessage(m.id));\n    list.appendChild(li);\n  }\n}\n\nfunction escapeHtml(s) {\n  return String(s).replace(/[&<>\"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', \"'\": '&#39;' }[c]));\n}\n\nasync function openMessage(id) {\n  state.openId = id;\n  renderList();\n  const view = el('view');\n  view.innerHTML = '<div class=\"view-empty muted\">\u062c\u0627\u0631\u064a \u0627\u0644\u062a\u062d\u0645\u064a\u0644...</div>';\n  try {\n    const m = await api('/api/message/' + encodeURIComponent(state.current.token) + '/' + encodeURIComponent(id));\n    view.innerHTML = '';\n    const head = document.createElement('div');\n    head.className = 'view-head';\n    const h3 = document.createElement('h3');\n    h3.textContent = m.subject || '(\u0628\u062f\u0648\u0646 \u0645\u0648\u0636\u0648\u0639)';\n    const meta = document.createElement('div');\n    meta.className = 'view-meta';\n    const from = document.createElement('span');\n    from.textContent = '\u0645\u0646: ' + (m.from || m.fromAddress || '');\n    const to = document.createElement('span');\n    to.textContent = '\u0625\u0644\u0649: ' + (m.address || '');\n    const when = document.createElement('span');\n    when.textContent = '\u0627\u0644\u062a\u0627\u0631\u064a\u062e: ' + new Date(m.receivedAt).toLocaleString('ar-EG');\n    meta.append(from, to, when);\n    head.append(h3, meta);\n\n    const body = document.createElement('div');\n    body.className = 'view-body';\n    if (m.text) {\n      const pre = document.createElement('pre');\n      pre.className = 'plain';\n      pre.textContent = m.text;\n      body.appendChild(pre);\n    }\n    if (m.html) {\n      const det = document.createElement('details');\n      det.className = 'html-toggle';\n      const sum = document.createElement('summary');\n      sum.textContent = '\u0639\u0631\u0636 \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u0628\u062a\u0646\u0633\u064a\u0642\u0647\u0627';\n      det.appendChild(sum);\n      const frame = document.createElement('iframe');\n      frame.setAttribute('sandbox', '');\n      frame.srcdoc = m.html;\n      det.appendChild(frame);\n      body.appendChild(det);\n    }\n    if (!m.text && !m.html) {\n      const pre = document.createElement('pre');\n      pre.textContent = '(\u0631\u0633\u0627\u0644\u0629 \u0641\u0627\u0631\u063a\u0629)';\n      body.appendChild(pre);\n    }\n\n    if (m.attachments && m.attachments.length) {\n      const att = document.createElement('div');\n      att.className = 'attachments';\n      for (const a of m.attachments) {\n        const s = document.createElement('span');\n        s.textContent = a.name || '\u0645\u0631\u0641\u0642';\n        att.appendChild(s);\n      }\n      body.appendChild(att);\n    }\n\n    view.append(head, body);\n    try {\n      const top = view.getBoundingClientRect().top + window.scrollY - 70;\n      window.scrollTo({ top, behavior: 'smooth' });\n    } catch (e) { /* ignore */ }\n  } catch (e) {\n    view.innerHTML = '<div class=\"view-empty muted\">' + escapeHtml(e.message) + '</div>';\n  }\n}\n\nasync function copyAddress() {\n  const value = el('address').value;\n  if (!value) return;\n  try {\n    await navigator.clipboard.writeText(value);\n    toast('\u062a\u0645 \u0646\u0633\u062e \u0627\u0644\u0639\u0646\u0648\u0627\u0646');\n  } catch (e) {\n    const input = el('address');\n    input.select();\n    document.execCommand('copy');\n    toast('\u062a\u0645 \u0646\u0633\u062e \u0627\u0644\u0639\u0646\u0648\u0627\u0646');\n  }\n}\n\nasync function clearMessages() {\n  if (!state.current) return;\n  try {\n    await api('/api/inbox/' + encodeURIComponent(state.current.token) + '/clear', { method: 'POST' });\n    state.messages = [];\n    state.openId = null;\n    el('view').innerHTML = '<div class=\"view-empty muted\">\u0627\u062e\u062a\u0631 \u0631\u0633\u0627\u0644\u0629 \u0644\u0639\u0631\u0636\u0647\u0627.</div>';\n    renderList();\n    toast('\u062a\u0645 \u062d\u0630\u0641 \u0627\u0644\u0631\u0633\u0627\u0626\u0644');\n  } catch (e) {\n    toast(e.message);\n  }\n}\n\nasync function dropInbox() {\n  if (!state.current) return;\n  const box = state.current;\n  try {\n    await api('/api/inbox/' + encodeURIComponent(box.token), { method: 'DELETE' });\n  } catch (e) { /* ignore */ }\n  state.boxes = state.boxes.filter((b) => b.token !== box.token);\n  saveBoxes();\n  toast('\u062a\u0645 \u062d\u0630\u0641 \u0627\u0644\u0639\u0646\u0648\u0627\u0646');\n  if (state.boxes.length) await selectBox(state.boxes[0].token);\n  else await createInbox();\n}\n\nasync function loadDomains() {\n  const sel = el('domainPick');\n  if (!sel) return;\n  try {\n    const d = await api('/api/domains');\n    sel.innerHTML = '';\n    for (const item of (d.domains || [])) {\n      const o = document.createElement('option');\n      o.value = item.domain || '';\n      o.textContent = item.domain ? item.domain : (item.label || item.provider || 'auto');\n      sel.appendChild(o);\n    }\n    if (d.default) sel.value = d.default;\n    sel.addEventListener('change', () => createInbox());\n  } catch (e) { /* ignore */ }\n}\n\nasync function boot() {\n  try {\n    const health = await api('/api/health');\n    el('domain').textContent = health.domain;\n  } catch (e) { /* ignore */ }\n  await loadDomains();\n  loadBoxes();\n\n  // #t=<token> opens a specific inbox (shareable link)\n  const hash = new URLSearchParams(location.hash.replace(/^#/, ''));\n  const shared = hash.get('t');\n  if (shared && !state.boxes.some((b) => b.token === shared)) {\n    try {\n      const data = await api('/api/inbox/' + encodeURIComponent(shared));\n      state.boxes.unshift({ address: data.address, token: shared, createdAt: data.createdAt });\n      saveBoxes();\n    } catch (e) { /* ignore bad link */ }\n  }\n\n  if (state.boxes.length) await selectBox(state.boxes[0].token);\n  else await createInbox();\n\n  el('copy').addEventListener('click', copyAddress);\n  el('new').addEventListener('click', createInbox);\n  el('refresh').addEventListener('click', () => refresh(true));\n  el('clear').addEventListener('click', clearMessages);\n  el('drop').addEventListener('click', dropInbox);\n\n  clearInterval(state.timer);\n  state.timer = setInterval(() => refresh(false), POLL_MS);\n  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(false); });\n}\n\nboot();\n" },
  "/favicon.svg": { type: 'image/svg+xml', body: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><rect width=\"24\" height=\"24\" rx=\"6\" fill=\"#1f6feb\"/><path d=\"M4 8.2A2.2 2.2 0 0 1 6.2 6h11.6A2.2 2.2 0 0 1 20 8.2v7.6A2.2 2.2 0 0 1 17.8 18H6.2A2.2 2.2 0 0 1 4 15.8V8.2Zm2 .3 6 4.6 6-4.6H6Z\" fill=\"#fff\"/></svg>\n" },
};

const MAX_MESSAGES = 50;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

function randomLocal(len = 9) {
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  let out = '';
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const key = {
  inbox: (token) => 'inbox:' + token,
  addr: (address) => 'addr:' + address
};

async function readInbox(env, token) {
  const raw = await env.INBOX.get(key.inbox(token));
  return raw ? JSON.parse(raw) : null;
}

async function writeInbox(env, inbox) {
  await env.INBOX.put(key.inbox(inbox.token), JSON.stringify(inbox), { expirationTtl: 86400 });
}

async function findByAddress(env, address) {
  const token = await env.INBOX.get(key.addr(address));
  if (!token) return null;
  const inbox = await readInbox(env, token);
  return inbox ? { inbox, token } : null;
}

function summary(inbox) {
  return {
    address: inbox.address,
    domain: inbox.address.split('@')[1],
    createdAt: inbox.createdAt,
    expiresAt: inbox.createdAt + 86400000,
    messages: inbox.messages.map((m) => ({
      id: m.id,
      from: m.from,
      fromAddress: m.fromAddress,
      subject: m.subject,
      receivedAt: m.receivedAt,
      preview: (m.text || '').replace(/\s+/g, ' ').trim().slice(0, 160),
      hasHtml: !!m.html,
      attachments: (m.attachments || []).length
    }))
  };
}

async function createInbox(env, domain, wanted) {
  const local = /^[a-z0-9._-]{3,32}$/.test(wanted || '') ? wanted : randomLocal();
  const address = local + '@' + domain;
  const existing = await findByAddress(env, address);
  if (existing) return existing.inbox;
  const inbox = { address, token: randomToken(), createdAt: Date.now(), messages: [] };
  await writeInbox(env, inbox);
  await env.INBOX.put(key.addr(address), inbox.token, { expirationTtl: 86400 });
  return inbox;
}

function decodeEntities(s) {
  return s.replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'");
}

function stripHtml(html) {
  return decodeEntities(String(html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function storeMessage(env, domain, fields) {
  const address = String(fields.recipient || fields.to || '').toLowerCase().trim();
  if (!address.endsWith('@' + domain)) return null;
  const found = await findByAddress(env, address);
  if (!found) return null;
  const inbox = found.inbox;
  const html = fields.html || '';
  const text = fields.text || (html ? stripHtml(html) : '');
  const message = {
    id: crypto.randomUUID(),
    receivedAt: Date.now(),
    from: fields.from || fields.fromAddress || '',
    fromName: fields.fromName || '',
    fromAddress: fields.fromAddress || '',
    to: address,
    subject: fields.subject || '(no subject)',
    text,
    html,
    attachments: fields.attachments || []
  };
  inbox.messages.unshift(message);
  if (inbox.messages.length > MAX_MESSAGES) inbox.messages.length = MAX_MESSAGES;
  await writeInbox(env, inbox);
  return message;
}

function parseFrom(value) {
  const m = /<([^>]+)>/.exec(value || '');
  const addr = m ? m[1].trim() : String(value || '').trim();
  const name = (/^\s*"?([^"<]*?)"?\s*</.exec(value || '') || [null, ''])[1].trim();
  return { fromAddress: addr.toLowerCase(), fromName: name };
}

function mailparserAddr(value) {
  if (value && typeof value === 'object') {
    const first = Array.isArray(value.value) ? value.value[0] : null;
    if (first && first.address) {
      return { fromAddress: String(first.address).toLowerCase(), fromName: first.name || '' };
    }
    if (value.text) return parseFrom(value.text);
  }
  return parseFrom(String(value || ''));
}

function normalizeForwardEmail(body) {
  const from = mailparserAddr(body.from);
  let recipient = '';
  if (body.session && body.session.recipient) recipient = String(body.session.recipient);
  if (!recipient && Array.isArray(body.recipients) && body.recipients.length) recipient = String(body.recipients[0]);
  if (!recipient && body.to) recipient = typeof body.to === 'string' ? body.to : (body.to.text || '');
  const attachments = Array.isArray(body.attachments)
    ? body.attachments.map((a) => ({ name: a.filename || 'attachment', size: a.size || 0, type: a.contentType || '' }))
    : [];
  return {
    recipient,
    subject: body.subject || '(no subject)',
    text: body.text || '',
    html: body.html || '',
    fromAddress: from.fromAddress,
    fromName: from.fromName,
    from: from.fromAddress ? (from.fromName ? from.fromName + ' <' + from.fromAddress + '>' : from.fromAddress) : String(body.from || ''),
    attachments
  };
}

async function handleIngest(request, env) {
  if (!env.INGEST_SECRET) return json({ error: 'not found' }, 404);
  const url = new URL(request.url);
  const provided = request.headers.get('x-ingest-secret') || url.searchParams.get('s') || '';
  if (provided !== env.INGEST_SECRET) return json({ error: 'unauthorized' }, 401);
  const domain = env.MAIL_DOMAIN;

  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) {
    const body = await request.json();
    const isForwardEmail = !!(body.session || Array.isArray(body.recipients) || (body.headers && typeof body.headers === 'string'));
    const fields = isForwardEmail
      ? normalizeForwardEmail(body)
      : Object.assign({}, body, parseFrom(body.from), { recipient: body.recipient || body.to });
    const saved = await storeMessage(env, domain, fields);
    return json({ stored: saved ? 1 : 0 });
  }

  if (type.includes('multipart/form-data') || type.includes('application/x-www-form-urlencoded')) {
    const form = await request.formData();
    const get = (k) => (form.get(k) || '').toString();
    const from = parseFrom(get('from') || get('sender'));
    const saved = await storeMessage(env, domain, {
      recipient: get('recipient') || get('To') || get('to'),
      subject: get('subject'),
      text: get('body-plain') || get('text'),
      html: get('body-html') || get('html'),
      fromAddress: from.fromAddress,
      fromName: from.fromName,
      from: get('from') || get('sender')
    });
    return json({ stored: saved ? 1 : 0 });
  }

  return json({ error: 'unsupported content type' }, 415);
}


// ---------- multi provider mode (MAIL_MODE=multi) ----------
const TMIO = 'https://api.internal.temp-mail.io/api/v3';
const TMIO_FALLBACK = ['ooynib.com', 'bwmyga.com', 'ruutukf.com', 'gmeenramy.com', 'olipii.com', 'tanpony.com', 'ripelane.com'];

async function tmioDomains(env) {
  try {
    const cached = await env.INBOX.get('tmio:domains');
    if (cached) {
      const list = JSON.parse(cached);
      if (Array.isArray(list) && list.length) return list;
    }
  } catch (e) { /* ignore */ }
  try {
    const res = await fetch(TMIO + '/domains', { headers: { accept: 'application/json', 'user-agent': 'temp-mail/1.0' } });
    if (!res.ok) throw new Error('domains ' + res.status);
    const data = await res.json();
    const names = (data.domains || []).filter((d) => d.type === 'public').map((d) => d.name).filter(Boolean);
    if (names.length) {
      await env.INBOX.put('tmio:domains', JSON.stringify(names), { expirationTtl: 3600 });
      return names;
    }
  } catch (e) { /* fall through */ }
  return TMIO_FALLBACK;
}

async function tmioCreate(domain) {
  const res = await fetch(TMIO + '/email/new', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json', 'user-agent': 'temp-mail/1.0' },
    body: JSON.stringify(domain ? { domain } : {})
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error(res.status + ' ' + text.slice(0, 120));
  }
  const address = String(data.email || '').toLowerCase();
  if (!address) throw new Error('temp-mail.io returned no address');
  return { address, apiToken: data.token || '' };
}

async function tmioList(address) {
  const res = await fetch(TMIO + '/email/' + address.replace('@', '%40').replace('%40', '@') + '/messages', {
    headers: { accept: 'application/json', 'user-agent': 'temp-mail/1.0' }
  });
  if (!res.ok) throw new Error('messages ' + res.status);
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

function tmioItem(m) {
  const text = String(m.body_text || '');
  return {
    id: String(m.id),
    from: m.from || '',
    fromAddress: m.from || '',
    subject: m.subject || '(no subject)',
    receivedAt: Date.parse(m.created_at || '') || Date.now(),
    preview: text.replace(/\s+/g, ' ').trim().slice(0, 160),
    hasHtml: !!m.body_html,
    attachments: 0
  };
}

async function multiFetch(request, env, url) {
  const path = url.pathname;

  if (request.method === 'GET' && ASSETS[path]) {
    return new Response(ASSETS[path].body, {
      headers: { 'content-type': ASSETS[path].type, 'cache-control': path === '/' ? 'no-store' : 'public, max-age=300' }
    });
  }

  if (path === '/api/health') {
    const domains = await tmioDomains(env);
    return json({ ok: true, mode: 'multi', domain: domains[0] || 'ooynib.com' });
  }

  if (path === '/api/domains') {
    const domains = await tmioDomains(env);
    const ordered = domains.includes('ooynib.com')
      ? ['ooynib.com'].concat(domains.filter((d) => d !== 'ooynib.com'))
      : domains.slice();
    const list = ordered.map((d) => ({ domain: d, provider: 'temp-mail.io' }));
    list.push({ domain: '', provider: 'inboxes.com', label: 'auto (random domain)' });
    return json({ default: ordered[0] || '', domains: list });
  }

  if (path === '/api/inbox' && request.method === 'POST') {
    let wanted = '';
    try {
      const body = await request.json();
      wanted = String(body.domain || '').toLowerCase().trim();
    } catch (e) { /* no body */ }
    const domains = await tmioDomains(env);
    if (wanted && domains.includes(wanted)) {
      const created = await tmioCreate(wanted);
      const inbox = {
        address: created.address, token: randomToken(), createdAt: Date.now(), messages: [],
        mode: 'tmio', apiToken: created.apiToken, provider: 'temp-mail.io'
      };
      await writeInbox(env, inbox);
      await env.INBOX.put(key.addr(inbox.address), inbox.token, { expirationTtl: 86400 });
      return json({ address: inbox.address, token: inbox.token, domain: wanted, provider: 'temp-mail.io' });
    }
    const { res, data } = await ibFetch('/inbox', null, { method: 'POST' });
    const address = String(data.inbox || data.address || '').toLowerCase();
    if (!address) return json({ error: 'could not create a mailbox right now' }, 502);
    const raw = res.headers.get('set-cookie') || '';
    const m = /user_id=([a-f0-9]+)/.exec(raw);
    const inbox = {
      address, token: randomToken(), createdAt: Date.now(), messages: [],
      cookie: m ? m[1] : '', clearBefore: 0, mode: 'inboxes', provider: 'inboxes.com'
    };
    await writeInbox(env, inbox);
    await env.INBOX.put(key.addr(address), inbox.token, { expirationTtl: 86400 });
    return json({ address, token: inbox.token, domain: address.split('@')[1], provider: 'inboxes.com' });
  }

  if (path.startsWith('/api/inbox/')) {
    const rest = path.slice('/api/inbox/'.length);
    if (rest.endsWith('/clear') && request.method === 'POST') {
      const token = decodeURIComponent(rest.slice(0, -'/clear'.length));
      const inbox = await readInbox(env, token);
      if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
      inbox.clearBefore = Date.now();
      inbox.messages = [];
      await writeInbox(env, inbox);
      return json({ cleared: true });
    }
    const token = decodeURIComponent(rest);
    if (request.method === 'DELETE') {
      const inbox = await readInbox(env, token);
      if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
      await env.INBOX.delete(key.inbox(token));
      await env.INBOX.delete(key.addr(inbox.address));
      return json({ deleted: true });
    }
    if (request.method === 'GET') {
      const inbox = await readInbox(env, token);
      if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
      const since = inbox.clearBefore || 0;
      let items = [];
      if (inbox.mode === 'tmio') {
        items = (await tmioList(inbox.address)).map(tmioItem).filter((m) => m.receivedAt >= since);
      } else {
        const { data } = await ibFetch('/inbox/' + encodeURIComponent(inbox.address), inbox.cookie);
        items = ibMsgs(data)
          .filter((m) => Number(m.r || 0) * 1000 >= since)
          .map((m) => ({
            id: String(m.uid),
            from: m.f || '',
            fromAddress: m.f || '',
            subject: m.s || '(no subject)',
            receivedAt: Number(m.r || 0) * 1000 || Date.now(),
            preview: m.ph || '',
            hasHtml: false,
            attachments: Array.isArray(m.at) ? m.at.length : 0
          }));
      }
      items.sort((a, b) => b.receivedAt - a.receivedAt);
      return json({
        address: inbox.address,
        domain: inbox.address.split('@')[1],
        provider: inbox.provider || 'inboxes.com',
        createdAt: inbox.createdAt,
        expiresAt: inbox.createdAt + 86400000,
        messages: items
      });
    }
  }

  if (path.startsWith('/api/message/') && request.method === 'GET') {
    const [token, id] = path.slice('/api/message/'.length).split('/').map(decodeURIComponent);
    const inbox = await readInbox(env, token || '');
    if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
    if (inbox.mode === 'tmio') {
      const list = await tmioList(inbox.address);
      const m = list.find((x) => String(x.id) === String(id));
      if (!m) return json({ error: 'message not found' }, 404);
      return json({
        address: inbox.address,
        id: String(m.id),
        subject: m.subject || '(no subject)',
        from: m.from || '',
        fromAddress: m.from || '',
        receivedAt: Date.parse(m.created_at || '') || Date.now(),
        text: m.body_text || '',
        html: m.body_html || '',
        attachments: []
      });
    }
    const { data } = await ibFetch('/message/' + encodeURIComponent(id || ''), inbox.cookie);
    if (!data || !data.uid) return json({ error: 'message not found' }, 404);
    return json({
      address: inbox.address,
      id: String(data.uid),
      subject: data.s || '(no subject)',
      from: data.f || '',
      fromAddress: data.f || '',
      receivedAt: Number(data.r || 0) * 1000 || Date.now(),
      text: data.text || '',
      html: data.html || data.short_html || '',
      attachments: []
    });
  }

  return json({ error: 'not found' }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const domain = env.MAIL_DOMAIN;

    if ((env.MAIL_MODE || 'webhook') === 'inboxes') {
      try {
        return await inboxesFetch(request, env, url);
      } catch (e) {
        return json({ error: 'inboxes: ' + ((e && e.message) ? e.message : String(e)) }, 500);
      }
    }
    if ((env.MAIL_MODE || 'webhook') === 'multi') {
      try {
        return await multiFetch(request, env, url);
      } catch (e) {
        return json({ error: 'multi: ' + ((e && e.message) ? e.message : String(e)) }, 500);
      }
    }
    if ((env.MAIL_MODE || 'webhook') === 'guerrilla') {
      try {
        return await guerrillaFetch(request, env, url);
      } catch (e) {
        return json({ error: 'guerrilla: ' + ((e && e.message) ? e.message : String(e)) }, 500);
      }
    }
    if ((env.MAIL_MODE || 'webhook') === 'mailtm') {
      try {
        return await mailtmFetch(request, env, url);
      } catch (e) {
        return json({ error: 'mailtm: ' + ((e && e.message) ? e.message : String(e)) }, 500);
      }
    }

    if (request.method === 'GET' && ASSETS[path]) {
      return new Response(ASSETS[path].body, {
        headers: { 'content-type': ASSETS[path].type, 'cache-control': path === '/' ? 'no-store' : 'public, max-age=300' }
      });
    }

    if (path === '/api/health') {
      return json({ ok: true, mode: 'worker', domain });
    }

    if (path === '/api/ingest' && request.method === 'POST') {
      return handleIngest(request, env);
    }

    if (path === '/api/inbox' && request.method === 'POST') {
      let wanted = '';
      try {
        const body = await request.json();
        wanted = String(body.address || '').toLowerCase();
      } catch (e) { /* no body */ }
      const inbox = await createInbox(env, domain, wanted);
      return json({ address: inbox.address, token: inbox.token, domain });
    }

    if (path.startsWith('/api/inbox/')) {
      const rest = path.slice('/api/inbox/'.length);
      if (rest.endsWith('/clear') && request.method === 'POST') {
        const token = decodeURIComponent(rest.slice(0, -'/clear'.length));
        const inbox = await readInbox(env, token);
        if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
        inbox.messages = [];
        await writeInbox(env, inbox);
        return json({ cleared: true });
      }
      const token = decodeURIComponent(rest);
      if (request.method === 'DELETE') {
        const inbox = await readInbox(env, token);
        if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
        await env.INBOX.delete(key.inbox(token));
        await env.INBOX.delete(key.addr(inbox.address));
        return json({ deleted: true });
      }
      if (request.method === 'GET') {
        const inbox = await readInbox(env, token);
        if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
        return json(summary(inbox));
      }
    }

    if (path.startsWith('/api/message/') && request.method === 'GET') {
      const [token, id] = path.slice('/api/message/'.length).split('/').map(decodeURIComponent);
      const inbox = await readInbox(env, token || '');
      if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
      const msg = inbox.messages.find((m) => m.id === id);
      if (!msg) return json({ error: 'message not found' }, 404);
      return json(Object.assign({ address: inbox.address }, msg));
    }

    return json({ error: 'not found' }, 404);
  },

  // Cloudflare Email Routing (only usable when a zone is attached to this Worker)
  async email(message, env) {
    const from = parseFrom(message.from);
    await storeMessage(env, env.MAIL_DOMAIN, {
      recipient: message.to,
      subject: message.headers.get('subject') || '',
      text: '',
      html: '',
      fromAddress: from.fromAddress,
      fromName: from.fromName,
      from: message.from
    });
  }
};

// ---------- mail.tm backed mode (MAIL_MODE=mailtm) ----------
let MAILTM = 'https://api.mail.tm';

async function tmDomain(env) {
  if (env.MAILTM_DOMAIN) return env.MAILTM_DOMAIN;
  const cached = await env.INBOX.get('mailtm:domain');
  if (cached) return cached;
  const res = await fetch(MAILTM + '/domains?page=1', { headers: { accept: 'application/json', 'user-agent': 'temp-mail/1.0' } });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error('domains ' + res.status + ' ' + text.slice(0, 160));
  }
  const list = Array.isArray(data) ? data : (data['hydra:member'] || data.items || []);
  const active = list.find((d) => d.isActive !== false) || list[0];
  const domain = active ? active.domain : '';
  if (domain) await env.INBOX.put('mailtm:domain', domain, { expirationTtl: 3600 });
  return domain;
}

async function tmToken(env, inbox) {
  const res = await fetch(MAILTM + '/token', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ address: inbox.address, password: inbox.password })
  });
  if (!res.ok) return null;
  const data = await res.json();
  inbox.tmToken = data.token;
  inbox.tmId = data.id;
  await writeInbox(env, inbox);
  return data.token;
}

async function tmApi(env, inbox, path, opts) {
  let token = inbox.tmToken || (await tmToken(env, inbox));
  if (!token) return null;
  const call = (t) => fetch(MAILTM + path, Object.assign({}, opts || {}, {
    headers: Object.assign({ accept: 'application/json', 'content-type': 'application/json' }, (opts && opts.headers) || {}, { authorization: 'Bearer ' + t })
  }));
  let res = await call(token);
  if (res.status === 401) {
    token = await tmToken(env, inbox);
    if (!token) return null;
    res = await call(token);
  }
  return res;
}

function tmSummary(item) {
  const from = item.from || {};
  return {
    id: item.id,
    from: from.name ? from.name + ' <' + from.address + '>' : (from.address || ''),
    fromAddress: from.address || '',
    subject: item.subject || '(no subject)',
    receivedAt: new Date(item.createdAt || Date.now()).getTime(),
    preview: item.intro || '',
    hasHtml: Array.isArray(item.html) && item.html.length > 0,
    attachments: Array.isArray(item.attachments) ? item.attachments.length : 0
  };
}

async function mailtmFetch(request, env, url) {
  const path = url.pathname;
  MAILTM = env.MAILTM_BASE || 'https://api.mail.tm';

  if (request.method === 'GET' && ASSETS[path]) {
    return new Response(ASSETS[path].body, {
      headers: { 'content-type': ASSETS[path].type, 'cache-control': path === '/' ? 'no-store' : 'public, max-age=300' }
    });
  }

  if (path === '/api/health') {
    const domain = await tmDomain(env);
    return json({ ok: true, mode: 'mailtm', domain });
  }

  if (path === '/api/inbox' && request.method === 'POST') {
    let wanted = '';
    try {
      const body = await request.json();
      wanted = String(body.address || '').toLowerCase();
    } catch (e) { /* no body */ }
    const domain = await tmDomain(env);
    if (!domain) return json({ error: 'no mailbox domain available' }, 502);
    for (let attempt = 0; attempt < 3; attempt++) {
      const local = attempt === 0 && /^[a-z0-9._-]{3,24}$/.test(wanted) ? wanted : randomLocal(10);
      const candidate = local + '@' + domain;
      const password = randomToken().slice(0, 22) + 'Aa1';
      const res = await fetch(MAILTM + '/accounts', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ address: candidate, password })
      });
      if (res.ok) {
        const acct = await res.json();
        const inbox = { address: candidate, token: randomToken(), createdAt: Date.now(), messages: [], password, tmId: acct.id, mode: 'mailtm' };
        await writeInbox(env, inbox);
        await env.INBOX.put(key.addr(candidate), inbox.token, { expirationTtl: 86400 });
        await tmToken(env, inbox);
        return json({ address: candidate, token: inbox.token, domain });
      }
    }
    return json({ error: 'could not create a mailbox right now' }, 502);
  }

  if (path.startsWith('/api/inbox/')) {
    const rest = path.slice('/api/inbox/'.length);
    if (rest.endsWith('/clear') && request.method === 'POST') {
      const token = decodeURIComponent(rest.slice(0, -'/clear'.length));
      const inbox = await readInbox(env, token);
      if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
      const res = await tmApi(env, inbox, '/messages?page=1');
      if (res && res.ok) {
        const data = await res.json();
        const items = Array.isArray(data) ? data : (data['hydra:member'] || data.items || []);
        for (const item of items) {
          await tmApi(env, inbox, '/messages/' + encodeURIComponent(item.id), { method: 'DELETE' });
        }
      }
      inbox.messages = [];
      await writeInbox(env, inbox);
      return json({ cleared: true });
    }
    const token = decodeURIComponent(rest);
    if (request.method === 'DELETE') {
      const inbox = await readInbox(env, token);
      if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
      if (inbox.tmId) await tmApi(env, inbox, '/accounts/' + encodeURIComponent(inbox.tmId), { method: 'DELETE' });
      await env.INBOX.delete(key.inbox(token));
      await env.INBOX.delete(key.addr(inbox.address));
      return json({ deleted: true });
    }
    if (request.method === 'GET') {
      const inbox = await readInbox(env, token);
      if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
      const res = await tmApi(env, inbox, '/messages?page=1');
      let items = [];
      if (res && res.ok) {
        const data = await res.json();
        items = Array.isArray(data) ? data : (data['hydra:member'] || data.items || []);
      }
      return json({
        address: inbox.address,
        domain: inbox.address.split('@')[1],
        createdAt: inbox.createdAt,
        expiresAt: inbox.createdAt + 86400000,
        messages: items.map(tmSummary)
      });
    }
  }

  if (path.startsWith('/api/message/') && request.method === 'GET') {
    const [token, id] = path.slice('/api/message/'.length).split('/').map(decodeURIComponent);
    const inbox = await readInbox(env, token || '');
    if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
    const res = await tmApi(env, inbox, '/messages/' + encodeURIComponent(id || ''));
    if (!res || !res.ok) return json({ error: 'message not found' }, 404);
    const m = await res.json();
    let html = '';
    if (Array.isArray(m.html) && m.html.length) {
      const h = await fetch(m.html[0], { headers: { authorization: 'Bearer ' + inbox.tmToken } });
      if (h.ok) html = await h.text();
    }
    const from = m.from || {};
    return json({
      address: inbox.address,
      id: m.id,
      subject: m.subject || '(no subject)',
      from: from.name ? from.name + ' <' + from.address + '>' : (from.address || ''),
      fromAddress: from.address || '',
      receivedAt: new Date(m.createdAt || Date.now()).getTime(),
      text: m.text || '',
      html,
      attachments: (m.attachments || []).map((a) => ({ name: a.filename || 'attachment', size: a.size || 0, type: a.contentType || '' }))
    });
  }

  return json({ error: 'not found' }, 404);
}

// ---------- Guerrilla Mail backed mode (MAIL_MODE=guerrilla) ----------
const GUERRILLA = 'https://api.guerrillamail.com/ajax.php';

async function gFetch(params) {
  const qs = new URLSearchParams(Object.assign({ lang: 'en', agent: 'temp-mail' }, params));
  const res = await fetch(GUERRILLA + '?' + qs.toString(), { headers: { accept: 'application/json', 'user-agent': 'temp-mail/1.0' } });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(res.status + ' ' + text.slice(0, 140));
  }
}

async function guerrillaFetch(request, env, url) {
  const path = url.pathname;

  if (request.method === 'GET' && ASSETS[path]) {
    return new Response(ASSETS[path].body, {
      headers: { 'content-type': ASSETS[path].type, 'cache-control': path === '/' ? 'no-store' : 'public, max-age=300' }
    });
  }

  if (path === '/api/health') {
    const cached = await env.INBOX.get('guerrilla:domain');
    return json({ ok: true, mode: 'guerrilla', domain: cached || 'guerrillamail.com' });
  }

  if (path === '/api/inbox' && request.method === 'POST') {
    const data = await gFetch({ f: 'get_email_address' });
    const address = String(data.email_addr || '').toLowerCase();
    if (!address) return json({ error: 'could not create a mailbox right now' }, 502);
    const inbox = { address, token: randomToken(), createdAt: Date.now(), messages: [], sid: data.sid_token, clearBefore: 0, mode: 'guerrilla' };
    await writeInbox(env, inbox);
    await env.INBOX.put(key.addr(address), inbox.token, { expirationTtl: 86400 });
    const domain = address.split('@')[1];
    await env.INBOX.put('guerrilla:domain', domain, { expirationTtl: 86400 });
    return json({ address, token: inbox.token, domain });
  }

  if (path.startsWith('/api/inbox/')) {
    const rest = path.slice('/api/inbox/'.length);
    if (rest.endsWith('/clear') && request.method === 'POST') {
      const token = decodeURIComponent(rest.slice(0, -'/clear'.length));
      const inbox = await readInbox(env, token);
      if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
      inbox.clearBefore = Math.floor(Date.now() / 1000);
      inbox.messages = [];
      await writeInbox(env, inbox);
      return json({ cleared: true });
    }
    const token = decodeURIComponent(rest);
    if (request.method === 'DELETE') {
      const inbox = await readInbox(env, token);
      if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
      if (inbox.sid) await gFetch({ f: 'forget_me', sid_token: inbox.sid });
      await env.INBOX.delete(key.inbox(token));
      await env.INBOX.delete(key.addr(inbox.address));
      return json({ deleted: true });
    }
    if (request.method === 'GET') {
      const inbox = await readInbox(env, token);
      if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
      const data = await gFetch({ f: 'get_email_list', offset: '0', sid_token: inbox.sid });
      const items = (data.list || []).filter((m) => Number(m.mail_timestamp || 0) > (inbox.clearBefore || 0));
      return json({
        address: inbox.address,
        domain: inbox.address.split('@')[1],
        createdAt: inbox.createdAt,
        expiresAt: inbox.createdAt + 86400000,
        messages: items.map((m) => ({
          id: String(m.mail_id),
          from: m.mail_from || '',
          fromAddress: m.mail_from || '',
          subject: m.mail_subject || '(no subject)',
          receivedAt: Number(m.mail_timestamp || 0) * 1000,
          preview: m.mail_excerpt || '',
          hasHtml: true,
          attachments: 0
        }))
      });
    }
  }

  if (path.startsWith('/api/message/') && request.method === 'GET') {
    const [token, id] = path.slice('/api/message/'.length).split('/').map(decodeURIComponent);
    const inbox = await readInbox(env, token || '');
    if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
    const m = await gFetch({ f: 'fetch_email', email_id: id || '', sid_token: inbox.sid });
    if (!m || !m.mail_subject && !m.mail_body) return json({ error: 'message not found' }, 404);
    let body = String(m.mail_body || '');
    if (body.replace(/<[^>]*>/g, '').trim() === '') {
      const listData = await gFetch({ f: 'get_email_list', offset: '0', sid_token: inbox.sid });
      const match = (listData.list || []).find((x) => String(x.mail_id) === String(id));
      const excerpt = match ? String(match.mail_excerpt || '') : '';
      if (excerpt) body = '<pre>' + excerpt.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</pre>';
    }
    return json({
      address: inbox.address,
      id: String(id),
      subject: m.mail_subject || '(no subject)',
      from: m.mail_from || '',
      fromAddress: m.mail_from || '',
      receivedAt: Number(m.mail_timestamp || 0) * 1000 || Date.now(),
      text: '',
      html: body,
      attachments: []
    });
  }

  return json({ error: 'not found' }, 404);
}

// ---------- inboxes.com backed mode (MAIL_MODE=inboxes) ----------
const INBOXES = 'https://inboxes.com/api/v2';

async function ibFetch(path, cookie, opts) {
  const res = await fetch(INBOXES + path, Object.assign({}, opts || {}, {
    headers: Object.assign({ accept: 'application/json', 'user-agent': 'temp-mail/1.0' }, (opts && opts.headers) || {}, cookie ? { cookie: 'user_id=' + cookie } : {})
  }));
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error(res.status + ' ' + text.slice(0, 140));
  }
  return { res, data };
}

function ibMsgs(data) {
  const list = Array.isArray(data) ? data : (data.msgs || data.messages || []);
  return list;
}

async function inboxesFetch(request, env, url) {
  const path = url.pathname;

  if (request.method === 'GET' && ASSETS[path]) {
    return new Response(ASSETS[path].body, {
      headers: { 'content-type': ASSETS[path].type, 'cache-control': path === '/' ? 'no-store' : 'public, max-age=300' }
    });
  }

  if (path === '/api/health') {
    const cached = await env.INBOX.get('inboxes:domain');
    return json({ ok: true, mode: 'inboxes', domain: cached || 'inboxes.com' });
  }

  if (path === '/api/inbox' && request.method === 'POST') {
    const { res, data } = await ibFetch('/inbox', null, { method: 'POST' });
    const address = String(data.inbox || data.address || '').toLowerCase();
    if (!address) return json({ error: 'could not create a mailbox right now' }, 502);
    const raw = res.headers.get('set-cookie') || '';
    const m = /user_id=([a-f0-9]+)/.exec(raw);
    const inbox = { address, token: randomToken(), createdAt: Date.now(), messages: [], cookie: m ? m[1] : '', clearBefore: 0, mode: 'inboxes' };
    await writeInbox(env, inbox);
    await env.INBOX.put(key.addr(address), inbox.token, { expirationTtl: 86400 });
    await env.INBOX.put('inboxes:domain', address.split('@')[1], { expirationTtl: 86400 });
    return json({ address, token: inbox.token, domain: address.split('@')[1] });
  }

  if (path.startsWith('/api/inbox/')) {
    const rest = path.slice('/api/inbox/'.length);
    if (rest.endsWith('/clear') && request.method === 'POST') {
      const token = decodeURIComponent(rest.slice(0, -'/clear'.length));
      const inbox = await readInbox(env, token);
      if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
      inbox.clearBefore = Date.now();
      inbox.messages = [];
      await writeInbox(env, inbox);
      return json({ cleared: true });
    }
    const token = decodeURIComponent(rest);
    if (request.method === 'DELETE') {
      const inbox = await readInbox(env, token);
      if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
      await env.INBOX.delete(key.inbox(token));
      await env.INBOX.delete(key.addr(inbox.address));
      return json({ deleted: true });
    }
    if (request.method === 'GET') {
      const inbox = await readInbox(env, token);
      if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
      const { data } = await ibFetch('/inbox/' + encodeURIComponent(inbox.address), inbox.cookie);
      const items = ibMsgs(data).filter((m) => Number(m.r || 0) * 1000 >= (inbox.clearBefore || 0));
      return json({
        address: inbox.address,
        domain: inbox.address.split('@')[1],
        createdAt: inbox.createdAt,
        expiresAt: inbox.createdAt + 86400000,
        messages: items.map((m) => ({
          id: String(m.uid),
          from: m.f || '',
          fromAddress: m.f || '',
          subject: m.s || '(no subject)',
          receivedAt: Number(m.r || 0) * 1000 || Date.now(),
          preview: m.ph || '',
          hasHtml: false,
          attachments: Array.isArray(m.at) ? m.at.length : 0
        }))
      });
    }
  }

  if (path.startsWith('/api/message/') && request.method === 'GET') {
    const [token, id] = path.slice('/api/message/'.length).split('/').map(decodeURIComponent);
    const inbox = await readInbox(env, token || '');
    if (!inbox) return json({ error: 'inbox not found or expired' }, 404);
    const { data } = await ibFetch('/message/' + encodeURIComponent(id || ''), inbox.cookie);
    if (!data || !data.uid) return json({ error: 'message not found' }, 404);
    const m = data;
    return json({
      address: inbox.address,
      id: String(m.uid),
      subject: m.s || '(no subject)',
      from: m.f || '',
      fromAddress: m.f || '',
      receivedAt: Number(m.r || 0) * 1000 || Date.now(),
      text: m.text || '',
      html: m.html || m.short_html || '',
      attachments: []
    });
  }

  return json({ error: 'not found' }, 404);
}
