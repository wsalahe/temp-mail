# Running on serv00 (free shared hosting)

serv00 gives you SSH, Node.js, and a mail service with catch-all aliases, but it does not let you listen on port 25. Run the app in `imap` mode instead: serv00 receives the mail, the app polls the mailbox and splits it by recipient.

1. In the serv00 panel (**E-mail**), add a mailbox for your domain, e.g. `inbox@yourdomain`.
2. Add a **catch-all** alias: `E-mail` -> `Details` -> `Add new alias` -> leave the address field empty -> point it at that mailbox.
3. Point your domain's MX at `mailX.serv00.com` (X is your server number) and add the SPF TXT record serv00 shows.
4. Copy the app to your home directory and start it:

```bash
cd ~/domains/yourdomain
git clone https://github.com/wsalahe/temp-mail.git
cd temp-mail
MAIL_DOMAIN=yourdomain MAIL_SOURCE=imap \
IMAP_HOST=mailX.serv00.com IMAP_USER=inbox@yourdomain IMAP_PASS=... \
PORT=3000 node src/server.js
```

5. Expose port 3000 with the panel: `devil www add yourdomain nodejs /home/user/domains/yourdomain/temp-mail/src/server.js` (or a reverse proxy entry), or run it behind the site's Node.js handler.

Keep the process alive with `pm2` if your account allows background processes, or start it from `~/.bashrc` guarded by a `pgrep` check.
