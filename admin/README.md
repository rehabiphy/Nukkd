# Nukkd Admin

Web panel for the Nukkd team, served at `https://admin.nukkd.rehabiphy.com/`.

- **Shop verification.** New shops show "Verification pending" in the app until
  an admin verifies them, or rejects them with a reason the owner sees on My
  shop. The owner gets a notification either way, and a rejected shop goes back
  into the queue when the owner edits it.
- **Moderation.** Every post, comment, listing, shop, activity, group and user,
  with filters; a queue of reports from users; removing content, suspending or
  deleting users; and a log of every admin action.
- **Referral review.** Refer & Grow referrals held as suspicious (the two
  signed in on the same phone, or too many in a day) wait here to be approved
  (it counts towards badges and the leaderboard) or rejected with a reason.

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
npm run dev        # http://localhost:5173/, with /api sent to localhost:5000
API_TARGET=https://api.nukkd.rehabiphy.com npm run dev   # against the live API
npm test
```

## Deploy

Same EC2 instance as the API. See [deploy/README.md](../deploy/README.md) for
the server setup. To update the panel:

```bash
cd ~/NUKKD && git pull
cd admin && npm ci && npm run build
sudo rsync -a --delete dist/ /var/www/nukkd-admin/
```

`/var/www` because nginx cannot read inside `/home/ubuntu` on Ubuntu. The API
needs a restart (`pm2 restart nukkd-api`) whenever `backend/` changes.
