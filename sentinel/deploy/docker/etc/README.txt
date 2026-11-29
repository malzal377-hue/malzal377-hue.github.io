Put the deployment configuration here (this folder is mounted read-only as /etc/sentinel):
  config.json      copy of ../../config.json
  monitors.json    copy of ../../monitors.example.json, edited
  sentinel.env     copy of ../../sentinel.env.example, edited (set ALERT_SYSLOG=0 in Docker)
  htpasswd         users:  HTPASSWD=./htpasswd ../../add-user.sh <username>
  tls/sentinel.crt + tls/sentinel.key   from your internal CA
