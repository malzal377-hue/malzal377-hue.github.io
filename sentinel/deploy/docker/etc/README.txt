Put the deployment configuration here (this folder is mounted read-only as /etc/sentinel):
  config.json      copy of ../../config.json
  monitors.json    copy of ../../monitors.example.json, edited
  sentinel.env     copy of ../../sentinel.env.example, edited (set ALERT_SYSLOG=0 in Docker)
  htpasswd         users:  HTPASSWD=./htpasswd ../../add-user.sh <username>
  tls/sentinel.crt + tls/sentinel.key   from your internal CA
  soc.env          copy of ../../soc.env.example, with SOC_PROXY_SECRET and SOC_INGEST_TOKENS filled in
  roles.json       copy of ../../roles.example.json, edited (who is viewer / analyst / supervisor / admin)
  devices.json     copy of ../../devices.example.json, with the addresses of your encryptors (optional)
  profiles.json    your tuned device profiles (optional; same format as ../../../bin/profiles.default.json)
  sentinel-soc-proxy.conf   one line:  proxy_set_header X-Proxy-Secret "<same value as SOC_PROXY_SECRET>";
