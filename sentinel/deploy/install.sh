#!/bin/sh
# Install or upgrade Sentinel on a Linux server (RHEL/Rocky/Alma 8+, Ubuntu 20.04+, Debian 11+).
# Run as root from the unpacked bundle:   sudo sh deploy/install.sh
# Safe to re-run for upgrades: existing configuration, users, certificates and data are never overwritten.
set -eu

DEST=${DEST:-}                      # install root (for testing only; normally empty = /)
NO_SYSTEMD=${NO_SYSTEMD:-0}         # 1 = copy files only, do not touch services
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/.." && pwd)

say()  { printf '\033[1;32m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33mWARNING:\033[0m %s\n' "$*" >&2; }
die()  { printf '\033[1;31mERROR:\033[0m %s\n' "$*" >&2; exit 1; }

[ -f "$ROOT/www/index.html" ] && [ -f "$ROOT/bin/check.py" ] || die "run this from an unpacked Sentinel bundle (www/ and bin/ not found next to deploy/)"
[ -n "$DEST" ] || [ "$(id -u)" = 0 ] || die "run as root (sudo sh deploy/install.sh)"

command -v python3 >/dev/null 2>&1 || die "python3 is required (3.8 or newer)"
python3 -c 'import sys; sys.exit(sys.version_info < (3, 8))' || die "python3 3.8 or newer is required"
HAVE_NGINX=1; command -v nginx >/dev/null 2>&1 || { HAVE_NGINX=0; warn "nginx not found — install it (dnf install nginx / apt install nginx) and re-run, or use the Docker option"; }
[ -f "$ROOT/SHA256SUMS" ] && command -v sha256sum >/dev/null 2>&1 && (cd "$ROOT" && sha256sum --quiet -c SHA256SUMS) && say "bundle checksums verified"

# nginx worker group differs by distribution
NGINX_GROUP=root
for g in nginx www-data; do if getent group "$g" >/dev/null 2>&1; then NGINX_GROUP=$g; break; fi; done

say "creating service account 'sentinel'"
if [ -z "$DEST" ] && ! id sentinel >/dev/null 2>&1; then
  NOLOGIN=$(command -v nologin || echo /sbin/nologin)
  useradd --system --no-create-home --home-dir /var/lib/sentinel --shell "$NOLOGIN" sentinel
fi

say "installing application to /opt/sentinel"
install -d -m 755 "$DEST/opt/sentinel" "$DEST/opt/sentinel/bin" "$DEST/etc/sentinel" "$DEST/etc/sentinel/tls"
rm -rf "$DEST/opt/sentinel/www.new"
cp -R "$ROOT/www" "$DEST/opt/sentinel/www.new"
rm -f "$DEST/opt/sentinel/www.new/config.json"   # served from /etc/sentinel/config.json instead
find "$DEST/opt/sentinel/www.new" -type d -exec chmod 755 {} + ; find "$DEST/opt/sentinel/www.new" -type f -exec chmod 644 {} +
rm -rf "$DEST/opt/sentinel/www.old"
[ -d "$DEST/opt/sentinel/www" ] && mv "$DEST/opt/sentinel/www" "$DEST/opt/sentinel/www.old"
mv "$DEST/opt/sentinel/www.new" "$DEST/opt/sentinel/www"
rm -rf "$DEST/opt/sentinel/www.old"
install -m 755 "$ROOT/bin/check.py" "$DEST/opt/sentinel/bin/check.py"
install -m 644 "$ROOT/DEPLOY.md" "$DEST/opt/sentinel/DEPLOY.md" 2>/dev/null || true
install -m 644 "$ROOT/VERSION" "$DEST/opt/sentinel/VERSION" 2>/dev/null || true
install -m 755 "$HERE/add-user.sh" "$DEST/opt/sentinel/bin/sentinel-add-user"
install -m 755 "$HERE/make-selfsigned-cert.sh" "$DEST/opt/sentinel/bin/sentinel-selfsigned-cert"
install -m 755 "$HERE/test-email.sh" "$DEST/opt/sentinel/bin/sentinel-test-email"

say "configuration in /etc/sentinel (existing files are kept)"
keep() { # keep <src> <dst> <mode>
  if [ -e "$2" ]; then echo "    kept     $2"; else install -m "$3" "$1" "$2"; echo "    created  $2"; fi
}
keep "$HERE/config.json"            "$DEST/etc/sentinel/config.json"   644
keep "$HERE/monitors.example.json"  "$DEST/etc/sentinel/monitors.json" 644
keep "$HERE/sentinel.env.example"   "$DEST/etc/sentinel/sentinel.env"  600
[ -e "$DEST/etc/sentinel/htpasswd" ] || { install -m 640 /dev/null "$DEST/etc/sentinel/htpasswd"; echo "    created  $DEST/etc/sentinel/htpasswd (empty — add users!)"; }
[ -z "$DEST" ] && chgrp "$NGINX_GROUP" /etc/sentinel/htpasswd && chmod 640 /etc/sentinel/htpasswd
chmod 700 "$DEST/etc/sentinel/tls"

if [ "$HAVE_NGINX" = 1 ] || [ -n "$DEST" ]; then
  say "nginx site"
  install -d "$DEST/etc/nginx/conf.d"
  install -m 644 "$HERE/nginx/sentinel-headers.conf" "$DEST/etc/nginx/sentinel-headers.conf"
  if [ -e "$DEST/etc/nginx/conf.d/sentinel.conf" ] && ! cmp -s "$HERE/nginx/sentinel.conf" "$DEST/etc/nginx/conf.d/sentinel.conf"; then
    install -m 644 "$HERE/nginx/sentinel.conf" "$DEST/etc/nginx/conf.d/sentinel.conf.new"
    echo "    kept your /etc/nginx/conf.d/sentinel.conf; the new version is sentinel.conf.new"
  else
    install -m 644 "$HERE/nginx/sentinel.conf" "$DEST/etc/nginx/conf.d/sentinel.conf"
  fi
  if [ -z "$DEST" ] && [ -L /etc/nginx/sites-enabled/default ]; then
    warn "Debian/Ubuntu default site is enabled and also listens on port 80; disable it with: rm /etc/nginx/sites-enabled/default"
  fi
fi

# SELinux (RHEL family): allow nginx to read the app, config and status file
if [ -z "$DEST" ] && command -v selinuxenabled >/dev/null 2>&1 && selinuxenabled; then
  say "SELinux labels"
  if command -v semanage >/dev/null 2>&1; then
    semanage fcontext -a -t httpd_sys_content_t '/opt/sentinel/www(/.*)?' 2>/dev/null || semanage fcontext -m -t httpd_sys_content_t '/opt/sentinel/www(/.*)?'
    semanage fcontext -a -t httpd_sys_content_t '/var/lib/sentinel(/.*)?' 2>/dev/null || semanage fcontext -m -t httpd_sys_content_t '/var/lib/sentinel(/.*)?'
    semanage fcontext -a -t httpd_config_t '/etc/sentinel(/.*)?' 2>/dev/null || semanage fcontext -m -t httpd_config_t '/etc/sentinel(/.*)?'
    restorecon -R /opt/sentinel/www /etc/sentinel; [ -d /var/lib/sentinel ] && restorecon -R /var/lib/sentinel
  else
    warn "semanage not found (install policycoreutils-python-utils); applying temporary labels with chcon"
    chcon -R -t httpd_sys_content_t /opt/sentinel/www; chcon -R -t httpd_config_t /etc/sentinel
  fi
fi

[ "$NO_SYSTEMD" = 1 ] || [ -n "$DEST" ] && { say "files installed (services not touched)"; exit 0; }
command -v systemctl >/dev/null 2>&1 || die "systemd not found — use the Docker option instead"

say "monitor service"
install -m 644 "$HERE/systemd/sentinel-monitor.service" /etc/systemd/system/sentinel-monitor.service
systemctl daemon-reload
systemctl enable sentinel-monitor >/dev/null 2>&1
systemctl restart sentinel-monitor
if [ -d /var/lib/sentinel ] && command -v selinuxenabled >/dev/null 2>&1 && selinuxenabled; then restorecon -R /var/lib/sentinel 2>/dev/null || true; fi

if [ "$HAVE_NGINX" = 1 ]; then
  if [ -s /etc/sentinel/tls/sentinel.crt ] && [ -s /etc/sentinel/tls/sentinel.key ]; then
    nginx -t && { systemctl enable nginx >/dev/null 2>&1; systemctl reload nginx 2>/dev/null || systemctl restart nginx; say "nginx reloaded"; }
  else
    warn "no TLS certificate yet. Put your internal-CA certificate and key in /etc/sentinel/tls/sentinel.crt and sentinel.key"
    warn "(or for a quick PoC only: /opt/sentinel/bin/sentinel-selfsigned-cert <server-dns-name>), then: nginx -t && systemctl reload nginx"
  fi
fi
[ -s /etc/sentinel/htpasswd ] || warn "no users yet — add one with: /opt/sentinel/bin/sentinel-add-user <username>"

cat <<MSG

Sentinel $(cat "$ROOT/VERSION" 2>/dev/null || true) installed.
  Next:  1. edit /etc/sentinel/monitors.json   (targets to watch)
         2. edit /etc/sentinel/sentinel.env    (mail relay + recipients), then: systemctl restart sentinel-monitor
         3. test email:  /opt/sentinel/bin/sentinel-test-email
         4. open https://<server-name>/
  Status: systemctl status sentinel-monitor ; journalctl -u sentinel-monitor -f
MSG
