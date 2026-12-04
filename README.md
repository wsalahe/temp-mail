# Temp Mail — بريد مؤقت

A small, self-hosted disposable email service: give out a throwaway address, use it to sign up anywhere, and read whatever arrives in a web inbox. Your domain, your server, no third-party mailbox service and no API keys.

Written from scratch in Node.js. No dependencies, no build step, no tracker, no ads.

## What it does

- **Create an address** on your own domain with one click; copy it and paste it into any signup form.
- **Inbox per address.** Every address has its own list of messages with sender, subject, time and preview. Switch between addresses from the chips at the top.
- **Auto refresh** every 5 seconds, plus a manual refresh button.
- **Message viewer** shows the HTML part in a sandboxed frame (no scripts) or the plain text, and lists attachment names.
- **Two ways to receive mail:**
  - `smtp` — the app listens on port 25 itself. Best on a VPS with root.
  - `imap` — the app polls a catch-all mailbox (IMAP) and splits messages by recipient address. Best on shared hosting where port 25 is closed.
- **Retention**: messages older than `RETENTION_HOURS` are deleted automatically, and empty inboxes expire with them.

## Quick start

```bash
cp .env.example .env
# edit .env: set MAIL_DOMAIN, and either SMTP_PORT or the IMAP_* values
set -a && . ./.env && set +a
npm start
```

Open `http://localhost:8787`.

Run the smoke test (boots the service on random ports and sends itself a real SMTP message):

```bash
node test/smoke.js
```

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `MAIL_DOMAIN` | `mail.example.com` | Domain that receives the mail. Must match the MX record. |
| `PORT` | `8787` | Web UI and API port. |
| `HOST` | `0.0.0.0` | Bind address. |
| `DATA_DIR` | `./data` | Where inboxes are stored (`state.json`). |
| `RETENTION_HOURS` | `24` | Message and inbox lifetime. |
| `MAX_MESSAGES` | `50` | Messages kept per address. |
| `MAIL_SOURCE` | `smtp` | `smtp` or `imap`. |
| `SMTP_PORT` | `25` | Listening port in smtp mode (25 needs root or `CAP_NET_BIND_SERVICE`). |
| `IMAP_HOST` / `IMAP_PORT` | – / `993` | Mailbox server in imap mode. |
| `IMAP_USER` / `IMAP_PASS` | – | Mailbox login. |
| `IMAP_MAILBOX` | `INBOX` | Mailbox to poll. |
| `IMAP_POLL_SECONDS` | `20` | Poll interval. |
| `IMAP_TLS` | `1` | `0` disables TLS (plain IMAP, port 143). |
| `INGEST_SECRET` | – | If set, enables `POST /api/ingest` for an external mail provider to push raw messages. |

## HTTP API

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/inbox` | Create an inbox. Optional body `{"address":"myname"}`. Returns `{address, token}`. |
| `GET` | `/api/inbox/:token` | Address plus message summaries. |
| `GET` | `/api/message/:token/:id` | One full message. |
| `POST` | `/api/inbox/:token/clear` | Delete the messages, keep the address. |
| `DELETE` | `/api/inbox/:token` | Delete the address and its messages. |
| `GET` | `/api/health` | `{ok, mode, domain, inboxes, uptime}`. |

The token is the only key to an inbox; it is generated on creation and stored in the browser's `localStorage`.

## DNS

Point the MX record of `MAIL_DOMAIN` at the machine that runs the app (smtp mode), for example:

```
mail.example.com.  MX  10  mail.example.com.
mail.example.com.  A       203.0.113.10
```

In imap mode the MX points at your mail host instead, and that host needs a catch-all alias so every `*@MAIL_DOMAIN` lands in the polled mailbox.

## Deploy

- **VPS with root** — `deploy/temp-mail.service` (systemd) or `deploy/Dockerfile`. Port 25 inbound must be open; some providers block it.
- **Shared hosting (serv00 and similar)** — `deploy/serv00.md`. Run in `imap` mode against a catch-all mailbox.

## Notes

- Only text and HTML bodies are kept; attachments are listed by name, not stored.
- HTML mail is rendered in an iframe with `sandbox=""`, so scripts inside a message cannot run.
- The service only receives. It has no sending code.
- Inbox creation is rate limited per IP (20 per hour).
- Use it for signups and one-off verification, not for accounts you need to keep.

## License

MIT
