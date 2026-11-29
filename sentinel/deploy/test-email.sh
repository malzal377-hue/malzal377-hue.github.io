#!/bin/sh
# Send a test alert email using the settings in /etc/sentinel/sentinel.env:   sudo sentinel-test-email
set -eu
ENV=${SENTINEL_ENV:-/etc/sentinel/sentinel.env}
[ -r "$ENV" ] || { echo "cannot read $ENV (run with sudo)" >&2; exit 1; }
set -a; . "$ENV"; set +a
OUT=$(mktemp -d)
trap 'rm -rf "$OUT"' EXIT
python3 /opt/sentinel/bin/check.py --config /etc/sentinel/monitors.json --out "$OUT/status.json" --test-email
