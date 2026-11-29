#!/bin/sh
# PoC ONLY: create a self-signed TLS certificate for Sentinel. Browsers will show a warning and the app
# cannot be installed / work offline until you use a certificate from your internal CA instead.
#   sentinel-selfsigned-cert sentinel.example.internal [10.0.0.50]
set -eu
NAME=${1:?usage: $0 <dns-name> [ip-address]}
SAN="DNS:$NAME"; [ -n "${2:-}" ] && SAN="$SAN,IP:$2"
DIR=${TLS_DIR:-/etc/sentinel/tls}
install -d -m 700 "$DIR"
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-384 -sha384 -nodes -days 365 \
  -subj "/CN=$NAME/O=Sentinel PoC" -addext "subjectAltName=$SAN" \
  -keyout "$DIR/sentinel.key" -out "$DIR/sentinel.crt"
chmod 600 "$DIR/sentinel.key"; chmod 644 "$DIR/sentinel.crt"
echo "Created $DIR/sentinel.crt (self-signed, 365 days). Fingerprint:"
openssl x509 -in "$DIR/sentinel.crt" -noout -fingerprint -sha256
