#!/bin/sh
# Build the offline deployment bundle:  sh sentinel/deploy/make-bundle.sh [output-dir]
# Produces sentinel-<version>.tar.gz and sentinel-<version>.tar.gz.sha256 for transfer to the server.
set -eu
SRC=$(cd "$(dirname "$0")/.." && pwd)          # .../sentinel
OUT=${1:-$SRC/dist}
VER=$(date -u +%Y.%m.%d)-$(git -C "$SRC" rev-parse --short HEAD 2>/dev/null || echo local)
NAME=sentinel-$VER
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
B=$TMP/$NAME
mkdir -p "$B/www/icons" "$B/bin" "$B/deploy"
for f in index.html app.js crypto.js map.js geo-land.js demo.js app.css sw.js manifest.webmanifest; do cp "$SRC/$f" "$B/www/"; done
cp "$SRC"/icons/* "$B/www/icons/"
mkdir -p "$B/www/fonts" && cp "$SRC"/fonts/* "$B/www/fonts/"
cp "$SRC/cloud/check.py" "$B/bin/check.py"
cp "$SRC/server/socd.py" "$SRC/server/rules.default.json" "$SRC/server/profiles.default.json" "$B/bin/"
(cd "$SRC/deploy" && cp -R config.json monitors.example.json sentinel.env.example soc.env.example roles.example.json devices.example.json install.sh add-user.sh \
  make-selfsigned-cert.sh test-email.sh nginx systemd docker "$B/deploy/")
rm -rf "$B/deploy/docker/etc/tls"/* 2>/dev/null || true
cp "$SRC/deploy/DEPLOY.md" "$B/DEPLOY.md"
echo "$VER" > "$B/VERSION"
find "$B" -name '__pycache__' -prune -exec rm -rf {} +
(cd "$B" && find . -type f ! -name SHA256SUMS | sed 's|^\./||' | LC_ALL=C sort | xargs sha256sum > SHA256SUMS)
mkdir -p "$OUT"
tar -C "$TMP" --owner=0 --group=0 --numeric-owner -czf "$OUT/$NAME.tar.gz" "$NAME"
(cd "$OUT" && sha256sum "$NAME.tar.gz" > "$NAME.tar.gz.sha256")
echo "Bundle:   $OUT/$NAME.tar.gz"
echo "SHA-256:  $(cut -d' ' -f1 "$OUT/$NAME.tar.gz.sha256")"
