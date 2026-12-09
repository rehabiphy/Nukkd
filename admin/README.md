# Nukkd Admin

Web panel for the Nukkd team, served at `https://nukkd.rehabiphy.com/admin/`.
For now it does one job: **shop verification**. New shops show "Verification
pending" in the app until an admin verifies them, or rejects them with a reason
the owner sees on My shop. The owner gets a notification either way, and a
rejected shop goes back into the queue when the owner edits it.

React + Vite, no other runtime dependencies. It talks to the API at
`/api/admin` (see `backend/README.md`, "Admin panel").

## First admin account

Admins are separate from app users. On the server, in `backend/`:

```bash
npm run create-admin -- you@example.com "Your Name"
```

Run it again with the same email to reset the password.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173/admin/, with /api sent to localhost:5000
API_TARGET=https://nukkd.rehabiphy.com npm run dev   # against the live API
npm test
```

## Deploy (same EC2 instance as the API)

```bash
cd ~/Nukkd/admin
npm ci
npm run build                                   # writes dist/
sudo mkdir -p /var/www/nukkd-admin
sudo rsync -a --delete dist/ /var/www/nukkd-admin/
```

`/var/www` because nginx cannot read inside `/home/ubuntu` on Ubuntu. Then, once,
add this to the `nukkd.rehabiphy.com` server block next to the existing `/api/`
location, and run `sudo nginx -t && sudo systemctl reload nginx`:

```nginx
location = /admin {
    return 301 /admin/;
}
location /admin/ {
    alias /var/www/nukkd-admin/;
    try_files $uri $uri/ /admin/index.html;
    add_header X-Robots-Tag "noindex, nofollow" always;
}
```

Later updates: `git pull`, `npm ci`, `npm run build` and the `rsync` line. The
API needs a restart (`pm2 restart nukkd-api`) whenever `backend/` changes.
