# Running on Cloudflare Workers

`worker/` holds the same service as a single Worker: web UI, JSON API, KV storage and an inbound webhook. Use it when you have no server and no way to accept mail on port 25.

1. Create a KV namespace called `INBOX`.
2. Create a Worker from `worker/src/index.js` (paste it in the dashboard editor, or `npx wrangler deploy` with `worker/wrangler.toml`).
3. Bindings and variables:
   - KV binding `INBOX`
   - `MAIL_DOMAIN` = the subdomain that receives mail, e.g. `tempmail.example.org`
   - secret `INGEST_SECRET` = any long random string
4. Point the subdomain's MX at your inbound mail provider and set its webhook to:

```
POST https://<worker>.workers.dev/api/ingest
X-Ingest-Secret: <INGEST_SECRET>
```

The endpoint accepts `multipart/form-data` (Mailgun-style fields: `recipient`, `from`, `subject`, `body-plain`, `body-html`) or JSON `{recipient, from, subject, text, html}`.

If the domain is ever hosted as a zone on the same Cloudflare account, the Worker also has an `email()` handler, so Email Routing can deliver straight into it with no provider in between.
