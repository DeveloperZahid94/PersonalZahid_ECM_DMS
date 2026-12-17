#!/usr/bin/env bash
# Prepares an Ubuntu server for the shop. Run as root. Safe to run again: it keeps the database,
# passwords and pictures, and never changes another site on the same server.
#
#   setup.sh --domain shop.example.com --name crimson --shop "Crimson N Nuts" --key "ssh-ed25519 ..."
set -euo pipefail

NAME=crimson DOMAIN= SHOP= KEY= SSL=1
while [ $# -gt 0 ]; do
  case "$1" in
    --name) NAME=$2; shift 2 ;;
    --domain) DOMAIN=${2,,}; shift 2 ;;
    --shop) SHOP=$2; shift 2 ;;
    --key) KEY=$2; shift 2 ;;
    --no-ssl) SSL=0; shift ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done

say()  { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m    %s\033[0m\n' "$*"; }
die()  { printf '\n\033[1;31mStopped: %s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || die "run this as root (use sudo)."
[[ "$NAME" =~ ^[a-z][a-z0-9]{2,20}$ ]] || die "--name must be 3-21 small letters or digits."
[[ "$DOMAIN" =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$ ]] || die "--domain is missing or not a domain name."
[ -z "$KEY" ] || [[ "$KEY" =~ ^ssh-ed25519\ [A-Za-z0-9+/=]+(\ [A-Za-z0-9@._-]+)?$ ]] || die "--key is not an ssh-ed25519 public key."
command -v apt-get >/dev/null || die "this script is for Ubuntu or Debian."
HERE=$(cd "$(dirname "$0")" && pwd)
[ -f "$HERE/release.sh" ] || die "release.sh must be next to this script."

BASE=/var/www/$NAME
ENV=/etc/$NAME.env
SITE=/etc/nginx/sites-available/$NAME
DEPLOYER=$NAME-deploy

# Never take over something that belongs to another site.
if [ -e "$BASE" ] && [ ! -f "$ENV" ]; then die "$BASE already exists and was not made by this script. Choose another --name."; fi
if id "$NAME" >/dev/null 2>&1 && [ ! -f "$ENV" ]; then die "a user called $NAME already exists. Choose another --name."; fi
if [ -f "/etc/systemd/system/$NAME.service" ] && [ ! -f "$ENV" ]; then die "a service called $NAME already exists. Choose another --name."; fi
if command -v nginx >/dev/null; then
  # nginx -T prints every file it really uses, each under "# configuration file <path>:".
  taken=$(nginx -T 2>/dev/null | awk -v own="/etc/nginx/sites-enabled/$NAME:" '/^# configuration file /{skip=($4==own)} !skip{sub(/#.*/,""); print}' \
    | tr '\n\t' '  ' | grep -oE 'server_name [^;]*;' | tr -s ' ;' '\n' || true)
  if grep -xF "$DOMAIN" <<<"$taken" >/dev/null; then
    die "$DOMAIN is already used by another site on this server. Choose a different domain or subdomain."
  fi
fi

say "Installing what is missing"
need=()
command -v nginx   >/dev/null || need+=(nginx)
command -v curl    >/dev/null || need+=(curl)
command -v openssl >/dev/null || need+=(openssl)
command -v sudo    >/dev/null || need+=(sudo)
command -v pg_lsclusters >/dev/null || need+=(postgresql)
[ "$SSL" = 0 ] || command -v certbot >/dev/null || need+=(certbot python3-certbot-nginx)
if [ ${#need[@]} -gt 0 ] || ! ldconfig -p | grep libicuuc >/dev/null; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  ldconfig -p | grep libicuuc >/dev/null || need+=("$(apt-cache search --names-only '^libicu[0-9]+$' | sort -V | tail -1 | cut -d' ' -f1)")
  echo "    ${need[*]}"
  apt-get install -y -qq --no-install-recommends "${need[@]}" >/dev/null
fi

PGPORT=$(pg_lsclusters -h | awk '$4 ~ /^online/ {print $3; exit}')
[ -n "$PGPORT" ] || die "PostgreSQL is installed but not running. Start it and run this again."
export PGPORT
db() { runuser -u postgres -- psql -X -q -v ON_ERROR_STOP=1 -At "$@"; }

say "Accounts and folders"
id "$NAME" >/dev/null 2>&1 || useradd --system --home-dir "$BASE" --no-create-home --shell /usr/sbin/nologin "$NAME"
install -d -m 755 "$BASE" "$BASE/releases" "$BASE/shared"
install -d -m 755 -o "$NAME" -g "$NAME" "$BASE/shared/uploads"
install -d -m 750 -o "$NAME" -g "$NAME" "$BASE/shared/logs"
install -d -m 700 -o "$NAME" -g "$NAME" "$BASE/shared/keys"
install -d -m 700 "/var/backups/$NAME"

say "Settings"
setting() { [ -f "$ENV" ] && sed -n "s/^$1=//p" "$ENV" | head -1 || true; }
PORT=$(setting SHOP_PORT)
if [ -z "$PORT" ]; then
  for p in $(seq 5100 5199); do
    [ -n "$(ss -ltnH "sport = :$p")" ] || grep -rqs "127.0.0.1:$p\|localhost:$p" /etc/nginx /etc/systemd/system || { PORT=$p; break; }
  done
fi
DBPASS=$(setting SHOP_DB_PASSWORD);   DBPASS=${DBPASS:-$(openssl rand -hex 24)}
JWT=$(setting JwtSettings__SecretKey); JWT=${JWT:-$(openssl rand -hex 32)}
MAILKEY=$(setting EmailService__EncryptionKey); MAILKEY=${MAILKEY:-$(openssl rand -hex 16)}
umask 077
cat > "$ENV.new" <<CONF
# Private settings of the shop. Keep a copy somewhere safe: without EmailService__EncryptionKey
# and $BASE/shared/keys, the saved email and Razorpay keys have to be typed in again.
SHOP_PORT=$PORT
SHOP_DB_PASSWORD=$DBPASS
SHOP_DB_PORT=$PGPORT
ASPNETCORE_ENVIRONMENT=Production
ASPNETCORE_URLS=http://127.0.0.1:$PORT
ConnectionStrings__DefaultConnection=Host=127.0.0.1;Port=$PGPORT;Database=$NAME;Username=$NAME;Password=$DBPASS
JwtSettings__SecretKey=$JWT
EmailService__EncryptionKey=$MAILKEY
DataProtection__KeysPath=$BASE/shared/keys
PublicUrl=https://$DOMAIN
AllowedOrigins=https://$DOMAIN
CONF
mv "$ENV.new" "$ENV"
umask 022

say "Database"
if [ "$(db -c "SELECT count(*) FROM pg_roles WHERE rolname = '$NAME'")" = 0 ]; then
  db -c "CREATE ROLE \"$NAME\" LOGIN"
fi
echo "ALTER ROLE \"$NAME\" PASSWORD '$DBPASS'" | db
# The second one holds the sample shop of "demo mode".
for d in "$NAME" "${NAME}_DEMO"; do
  [ "$(db -c "SELECT count(*) FROM pg_database WHERE datname = '$d'")" = 1 ] || db -c "CREATE DATABASE \"$d\" OWNER \"$NAME\""
  db -c "REVOKE CONNECT ON DATABASE \"$d\" FROM PUBLIC"
done

say "Service"
cat > "/etc/systemd/system/$NAME.service" <<UNIT
[Unit]
Description=$NAME shop API
After=network.target postgresql.service

[Service]
User=$NAME
EnvironmentFile=$ENV
WorkingDirectory=$BASE/current/api
ExecStart=$BASE/current/api/ClothingBrand.API
Restart=always
RestartSec=5
# Enough for the shop, and never so much that another site on this server runs short.
MemoryMax=700M
TasksMax=300
NoNewPrivileges=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectHome=yes
ProtectSystem=strict
ReadWritePaths=$BASE/shared
UMask=0022

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload

say "Release script and daily backup"
sed "s/@NAME@/$NAME/g" "$HERE/release.sh" > "/usr/local/sbin/$NAME-release"
chmod 755 "/usr/local/sbin/$NAME-release"

cat > "/usr/local/sbin/$NAME-backup" <<BACKUP
#!/bin/sh
# Saves the database to /var/backups/$NAME and keeps the newest 14 copies.
set -e
umask 077
f=/var/backups/$NAME/\$(date +%Y%m%d-%H%M%S).dump
cd / && runuser -u postgres -- pg_dump -p $PGPORT -Fc $NAME > "\$f.part"
mv "\$f.part" "\$f"
ls -1t /var/backups/$NAME/*.dump | tail -n +15 | xargs -r rm -f
BACKUP
chmod 755 "/usr/local/sbin/$NAME-backup"
echo "30 2 * * * root /usr/local/sbin/$NAME-backup" > "/etc/cron.d/$NAME-backup"

cat > "/usr/local/sbin/$NAME-superadmin-password" <<PASSWORD
#!/bin/bash
# Sets a new random Super Admin password and shows it once.
set -euo pipefail
new=\${1:-\$(openssl rand -hex 8)}
cd / && runuser -u postgres -- psql -X -q -p $PGPORT -d $NAME -v ON_ERROR_STOP=1 -v new="\$new" <<'SQL'
UPDATE superadminconfig SET passwordhash = crypt(:'new', gen_salt('bf', 11)), passwordplain = NULL,
  failedattempts = 0, islocked = false, lockoutendtime = NULL;
SQL
echo "Super Admin password: \$new"
PASSWORD
chmod 700 "/usr/local/sbin/$NAME-superadmin-password"

# What the first release writes into the new, empty shop.
FIRST=
if [ ! -e "$BASE/current" ]; then
  FIRST=$(openssl rand -hex 8)
  install -d -m 700 "$BASE/first"
  printf '%s' "$SHOP" > "$BASE/first/shop-name"
  printf '%s' "$FIRST" > "$BASE/first/password"
fi

if [ -n "$KEY" ]; then
  say "Access for the pipeline"
  # This key cannot open a shell. All it can do is hand over a release.
  id "$DEPLOYER" >/dev/null 2>&1 || useradd --system --create-home --shell /bin/sh "$DEPLOYER"
  home=$(getent passwd "$DEPLOYER" | cut -d: -f6)
  install -d -m 700 -o "$DEPLOYER" -g "$DEPLOYER" "$home/.ssh"
  printf 'restrict,command="sudo -n /usr/local/sbin/%s-release" %s\n' "$NAME" "$KEY" > "$home/.ssh/authorized_keys"
  chown "$DEPLOYER:$DEPLOYER" "$home/.ssh/authorized_keys"; chmod 600 "$home/.ssh/authorized_keys"
  echo "$DEPLOYER ALL=(root) NOPASSWD: /usr/local/sbin/$NAME-release \"\"" > "/etc/sudoers.d/$DEPLOYER"
  chmod 440 "/etc/sudoers.d/$DEPLOYER"
  visudo -cqf "/etc/sudoers.d/$DEPLOYER" || { rm -f "/etc/sudoers.d/$DEPLOYER"; die "could not set up sudo for the pipeline."; }
  if sshd -T 2>/dev/null | grep -iE '^(allowusers|allowgroups) ' >/dev/null; then
    warn "This server only lets named users sign in by SSH. Add $DEPLOYER to AllowUsers in /etc/ssh/sshd_config."
  fi
fi

say "Web address"
[ -d /etc/nginx/sites-available ] || die "this nginx has no sites-available folder, so it was not installed the Ubuntu way."
V6=; [ -s /proc/net/if_inet6 ] && V6="listen [::]:80;"
PROXY="proxy_pass http://127.0.0.1:$PORT;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;"
[ -f "$SITE" ] && cp -p "$SITE" "$SITE.before"
cat > "$SITE" <<NGINX
server {
    listen 80;
    $V6
    server_name $DOMAIN;
    root $BASE/current/web;
    index index.html;
    client_max_body_size 12m;
    server_tokens off;

    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml;

    add_header X-Content-Type-Options nosniff always;
    add_header X-Frame-Options SAMEORIGIN always;
    add_header Referrer-Policy strict-origin-when-cross-origin always;

    location /api/ {
        $PROXY
        proxy_read_timeout 120s;
    }
    location /hubs/ {
        $PROXY
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 1h;
        access_log off; # Live chat sends its sign-in token in the address.
    }
    location /demo/ {
        $PROXY
    }
    location /uploads/ {
        alias $BASE/shared/uploads/;
        expires 30d;
    }
    # These names change whenever their contents change.
    location ~* "-[A-Z0-9]{8}\.(js|css|woff2?)\$" {
        expires 1y;
        try_files \$uri =404;
    }
    location / {
        expires -1;
        try_files \$uri /index.html;
    }
}
NGINX
ln -sfn "$SITE" "/etc/nginx/sites-enabled/$NAME"
if ! nginx -t 2>/tmp/nginx-check; then
  cat /tmp/nginx-check >&2
  if [ -f "$SITE.before" ]; then mv "$SITE.before" "$SITE"; else rm -f "/etc/nginx/sites-enabled/$NAME" "$SITE"; fi
  die "nginx did not accept the new site, so it was removed again. The other sites keep running."
fi
rm -f "$SITE.before"
systemctl is-active -q nginx && systemctl reload nginx || systemctl start nginx

HTTPS=0
if [ "$SSL" = 1 ]; then
  say "HTTPS certificate"
  account=(--register-unsafely-without-email)
  ls /etc/letsencrypt/accounts/*/directory/* >/dev/null 2>&1 && account=()
  if certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --redirect --keep-until-expiring "${account[@]}"; then
    HTTPS=1
  else
    warn "No certificate yet. This usually means $DOMAIN does not point to this server so far."
    warn "Add the DNS record, wait until it works, and run this again."
  fi
fi

# After a change of settings the running shop has to read them again.
if [ -e "$BASE/current" ]; then systemctl restart "$NAME"; fi

say "Ready"
echo "    Address:   $([ $HTTPS = 1 ] && echo https || echo http)://$DOMAIN"
echo "    Folder:    $BASE"
echo "    Service:   $NAME  (port $PORT, only reachable from inside the server)"
echo "    Database:  $NAME  (PostgreSQL port $PGPORT)"
if [ -n "$FIRST" ]; then
  echo
  echo "    Super Admin:  http$([ $HTTPS = 1 ] && echo s)://$DOMAIN/super-admin"
  echo "    Password:     $FIRST      <-- write this down, it is shown only here"
  echo "    The shop appears after the first release from GitHub."
fi
[ "$SSL" = 0 ] || [ $HTTPS = 1 ] || exit 3
