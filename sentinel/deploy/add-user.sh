#!/bin/sh
# Add or change a Sentinel login:  sentinel-add-user <username>      (remove: sentinel-add-user -d <username>)
set -eu
FILE=${HTPASSWD:-/etc/sentinel/htpasswd}
if [ "${1:-}" = "-d" ]; then
  [ -n "${2:-}" ] || { echo "usage: $0 -d <username>" >&2; exit 2; }
  tmp=$(mktemp); grep -v "^$2:" "$FILE" > "$tmp" || true; cat "$tmp" > "$FILE"; rm -f "$tmp"
  echo "Removed $2"; exit 0
fi
USERNAME=${1:-}
case "$USERNAME" in ''|*:*|*' '*) echo "usage: $0 <username>   (no spaces or colons)" >&2; exit 2;; esac
command -v openssl >/dev/null 2>&1 || { echo "openssl is required" >&2; exit 1; }
stty -echo 2>/dev/null || true
printf 'Password for %s (min. 12 characters): ' "$USERNAME"; read -r P1; echo
printf 'Repeat: '; read -r P2; echo
stty echo 2>/dev/null || true
[ "$P1" = "$P2" ] || { echo "Passwords do not match" >&2; exit 1; }
[ ${#P1} -ge 12 ] || { echo "Password must be at least 12 characters" >&2; exit 1; }
HASH=$(printf '%s\n' "$P1" | openssl passwd -6 -stdin)   # SHA-512 crypt
touch "$FILE"
tmp=$(mktemp); grep -v "^$USERNAME:" "$FILE" > "$tmp" || true
printf '%s:%s\n' "$USERNAME" "$HASH" >> "$tmp"; cat "$tmp" > "$FILE"; rm -f "$tmp"
echo "Saved login for $USERNAME in $FILE"
