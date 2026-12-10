# Nukkd website

The public site at `https://nukkd.rehabiphy.com/`: landing page plus the pages
Google Play needs. Plain HTML and CSS, no build step. Its colours, radii and type
follow the app theme (`app/src/core/theme`).

| Page | Path | Use it for |
| --- | --- | --- |
| Home | `/` | Landing page |
| Privacy Policy | `/privacy.html` | Play Console → App content → Privacy policy |
| Terms & Conditions | `/terms.html` | Store listing, in-app links |
| Child Safety Standards | `/child-safety.html` | Play Console → App content → Child safety standards |
| Delete your account | `/delete-account.html` | Play Console → Data safety → Delete account URL |
| Contact | `/contact.html` | Store listing website, support |

Icons in `assets/icons.svg` are the Lucide icons the app uses. `assets/logo.png`
is the app logo with transparent corners (the app's own file has black ones).

## Preview locally

Links are root-relative (`/css/site.css`), so open the site through a server,
not by double-clicking a file:

```bash
cd web
python -m http.server 8080        # then open http://localhost:8080
```

## Deploy (same EC2 instance as the API and admin)

```bash
cd ~/NUKKD
git pull
sudo mkdir -p /var/www/nukkd-web
sudo rsync -a --delete web/ /var/www/nukkd-web/ --exclude README.md
```

Then, once, add this to the `nukkd.rehabiphy.com` server block, after the
existing `/api/` and `/admin/` locations, and run
`sudo nginx -t && sudo systemctl reload nginx`:

```nginx
location / {
    root /var/www/nukkd-web;
    # /privacy also serves privacy.html.
    try_files $uri $uri.html $uri/ =404;
    error_page 404 /404.html;
}
location /assets/ {
    root /var/www/nukkd-web;
    expires 7d;
}
```

Later updates: `git pull` and the `rsync` line. Nothing to restart.

## Before Play Store submission

- Create the `support@rehabiphy.com` mailbox: every page points to it.
- When the app is live, replace the "Coming soon on Google Play" badge in
  `index.html` with a link to the store listing.
- If the policies change, update the "Last updated" date at the top of the page
  and the `lastmod` dates in `sitemap.xml`.
