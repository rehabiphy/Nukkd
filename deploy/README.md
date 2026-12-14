# Deploying Nukkd

Everything runs on one EC2 instance (`nukkd`, ap-south-1). nginx serves three
addresses from it, set up in [nginx.conf](nginx.conf):

| Address | What | From |
| --- | --- | --- |
| `https://api.nukkd.rehabiphy.com/api` | API | PM2 process `nukkd-api`, port 5000 |
| `https://admin.nukkd.rehabiphy.com/` | Admin panel | `/var/www/nukkd-admin` |
| `https://nukkd.rehabiphy.com/` | Website | `/var/www/nukkd-web` |

`nukkd.rehabiphy.com/api/` keeps working for app builds released before the
API moved to its own address.

## DNS (Hostinger, zone `rehabiphy.com`)

Three A records, all pointing to the instance's public IP:

| Type | Name | Points to |
| --- | --- | --- |
| A | `nukkd` | EC2 public IP |
| A | `api.nukkd` | EC2 public IP |
| A | `admin.nukkd` | EC2 public IP |

The `api` record (without `.nukkd`) is `api.rehabiphy.com`, which is a different
server. Leave it alone.

The instance has no Elastic IP, so its public IP changes if it is stopped and
started. If that happens, update all three records.

## Moving to the three addresses (once)

Do this after the DNS records resolve (`nslookup api.nukkd.rehabiphy.com`).
Before the move, `/etc/nginx/sites-available/default` served only
`nukkd.rehabiphy.com` and its `/api/`, with HTTPS added by certbot.

```bash
# 1. Code, admin build and website
cd ~/NUKKD && git pull
cd admin && npm ci && npm run build && cd ..
sudo mkdir -p /var/www/nukkd-admin /var/www/nukkd-web /var/www/letsencrypt
sudo rsync -a --delete admin/dist/ /var/www/nukkd-admin/
sudo rsync -a --delete web/ /var/www/nukkd-web/ --exclude README.md

# 2. Keep a copy of the old config
sudo cp /etc/nginx/sites-available/default ~/nginx-default-backup

# 3. Put the contents of deploy/nginx.conf into the new site file
sudo nano /etc/nginx/sites-available/nukkd

# 4. Switch from the old site file to the new one
sudo ln -s /etc/nginx/sites-available/nukkd /etc/nginx/sites-enabled/nukkd
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# 5. Add the two new addresses to the certificate. Answer "U" (Update).
sudo certbot certonly --webroot -w /var/www/letsencrypt \
  --cert-name nukkd.rehabiphy.com \
  -d nukkd.rehabiphy.com -d api.nukkd.rehabiphy.com -d admin.nukkd.rehabiphy.com \
  --deploy-hook "systemctl reload nginx"

# 6. Make sure renewal works the new way
sudo certbot renew --dry-run
```

Step 4 uses the existing certificate, so `nukkd.rehabiphy.com` keeps working
throughout. Until step 5 finishes, the two new addresses show a certificate
warning. Step 4's `rm` only removes the link: the old file stays in
`sites-available`.

If `nginx -t` fails in step 4, put the old config back:

```bash
sudo rm /etc/nginx/sites-enabled/nukkd
sudo ln -s /etc/nginx/sites-available/default /etc/nginx/sites-enabled/default
sudo systemctl reload nginx
```

Check:

```bash
curl -s https://api.nukkd.rehabiphy.com/                # Nukkd API is running...
curl -s -o /dev/null -w "%{http_code}\n" https://nukkd.rehabiphy.com/api/localities   # 200: old app builds
curl -s -o /dev/null -w "%{http_code}\n" https://admin.nukkd.rehabiphy.com/           # 200
curl -s -o /dev/null -w "%{http_code}\n" https://nukkd.rehabiphy.com/                 # 200: the website
```

## Later updates

```bash
cd ~/NUKKD && git pull
pm2 restart nukkd-api                                        # if backend/ changed
cd admin && npm ci && npm run build && sudo rsync -a --delete dist/ /var/www/nukkd-admin/ && cd ..   # if admin/ changed
sudo rsync -a --delete web/ /var/www/nukkd-web/ --exclude README.md                                  # if web/ changed
```

If `deploy/nginx.conf` changes, copy it to `/etc/nginx/sites-available/nukkd`
and run `sudo nginx -t && sudo systemctl reload nginx`. certbot never edits that
file, so nothing is lost.
