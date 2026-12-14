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

## Android App Links

`.well-known/assetlinks.json` tells Android that the Nukkd app
(`com.rehabiphy.nukkd`) may open links to `https://nukkd.rehabiphy.com/`, such
as invite links (`/?ref=CODE`). It lists the SHA-256 fingerprints of the keys
the app is signed with:

| Key | SHA-256 |
| --- | --- |
| Play app signing key (in use; Play Console → App integrity → App signing, classical key) | `75:19:A6:57:7B:07:8C:38:29:C3:52:B4:90:BA:A3:4A:87:24:90:CF:F4:6B:EC:71:58:D2:2C:17:DC:54:CC:B6` |
| Upload key (`app/android/app/release-key.jks`, alias `nukkd`) | `DF:B5:83:5A:4D:D7:F4:03:DA:A9:8C:8D:95:D2:EB:2A:93:B6:8E:6C:36:7F:75:B4:11:AD:AA:03:36:7F:D4:A0` |

To read a key's fingerprint:

```bash
keytool -list -v -keystore app/android/app/release-key.jks -alias nukkd
```

Play re-signs the app with its own app signing key, so phones that install
from Play see that key, not the upload key; the upload key stays for APKs
installed directly. Use the **classical** key's SHA-256 (not SHA-1, and not the
post-quantum key, which Android does not check for App Links). If Play's
signing key is upgraded again, add the new key's SHA-256 and keep the old one
while phones still have builds signed with it.

nginx serves the file as `application/json` (see `deploy/nginx.conf`). Check
it after deploying:

```bash
curl -i https://nukkd.rehabiphy.com/.well-known/assetlinks.json
```

and with Google's checker:
`https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://nukkd.rehabiphy.com&relation=delegate_permission/common.handle_all_urls`

Icons in `assets/icons.svg` are the Lucide icons the app uses. `assets/logo.png`
is the app logo with transparent corners (the app's own file has black ones).

## Preview locally

Links are root-relative (`/css/site.css`), so open the site through a server,
not by double-clicking a file:

```bash
cd web
python -m http.server 8080        # then open http://localhost:8080
```

## Deploy

Same EC2 instance as the API and admin. See
[deploy/README.md](../deploy/README.md) for the server setup. To update the
site:

```bash
cd ~/NUKKD && git pull
sudo rsync -a --delete web/ /var/www/nukkd-web/ --exclude README.md
```

Nothing to restart.

## Before Play Store submission

- Create the `support@rehabiphy.com` mailbox: every page points to it.
- When the app is live, replace the "Coming soon on Google Play" badge in
  `index.html` with a link to the store listing.
- If the policies change, update the "Last updated" date at the top of the page
  and the `lastmod` dates in `sitemap.xml`.
