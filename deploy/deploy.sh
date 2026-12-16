#!/usr/bin/env bash
# Copies the agent to the server, then (re)starts it behind Caddy, which gets the https certificate.
# Usage: deploy/deploy.sh               code only
#        deploy/deploy.sh --with-env    also copy .env (keys) and set PUBLIC_URL
#        deploy/deploy.sh --with-data   also copy the local database (events, sample data, settings)
# The server keeps its own .env and data unless a flag says to copy them.
set -euo pipefail
HOST="${DEPLOY_HOST:-188.166.168.136}"
DOMAIN="${DEPLOY_DOMAIN:-www.fitloom.live}"
# Extra addresses that serve the same agent: the bare domain and the server's free sslip.io name.
ALT_DOMAINS="${DEPLOY_ALT_DOMAINS:-fitloom.live 188-166-168-136.sslip.io}"
KEY="${DEPLOY_KEY:-$HOME/.config/siena-agent/id_ed25519}"
KNOWN="$HOME/.config/siena-agent/known_hosts"
SSH_OPTS=(-i "$KEY" -o IdentitiesOnly=yes -o UserKnownHostsFile="$KNOWN" -o BatchMode=yes)
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP=/opt/siena-agent/app
remote() { ssh "${SSH_OPTS[@]}" "root@$HOST" "$@"; }

echo "Copying code to $HOST ..."
rsync -az --delete \
  --exclude .git --exclude test --exclude node_modules --exclude 'server/data' --exclude .env --exclude .local --exclude .DS_Store \
  -e "ssh ${SSH_OPTS[*]}" "$ROOT/" "root@$HOST:$APP/"

if [[ " $* " == *" --with-env "* ]]; then
  echo "Copying .env (values are never printed) ..."
  scp -q "${SSH_OPTS[@]}" "$ROOT/.env" "root@$HOST:$APP/.env.new"
  remote "grep -v '^PUBLIC_URL=' $APP/.env.new > $APP/.env && echo 'PUBLIC_URL=https://$DOMAIN' >> $APP/.env && rm $APP/.env.new"
fi

if [[ " $* " == *" --with-data "* ]]; then
  echo "Copying the database ..."
  TMP="$(mktemp -d)"
  sqlite3 "$ROOT/server/data/agent.db" ".backup '$TMP/agent.db'"
  [ -f "$ROOT/server/data/calls.jsonl" ] && cp "$ROOT/server/data/calls.jsonl" "$TMP/calls.jsonl"
  remote "systemctl stop siena-agent 2>/dev/null || true"
  scp -q "${SSH_OPTS[@]}" "$TMP"/* "root@$HOST:$APP/server/data/"
  rm -rf "$TMP"
fi

echo "Starting the service and https ..."
remote "DOMAIN='$DOMAIN' ALT_DOMAINS='$ALT_DOMAINS' APP='$APP' bash -s" <<'REMOTE'
set -euo pipefail
chown -R agent:agent "$APP"
chmod 600 "$APP/.env" 2>/dev/null || true
cat > /etc/systemd/system/siena-agent.service <<UNIT
[Unit]
Description=Siena fit agent
After=network-online.target
Wants=network-online.target

[Service]
User=agent
Group=agent
WorkingDirectory=$APP
Environment=PORT=8787
ExecStart=/usr/local/bin/node server/index.ts
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=$APP/server/data

[Install]
WantedBy=multi-user.target
UNIT
# The main address and its fallbacks serve the agent; www redirects to the main address.
SITES="$DOMAIN"
for alt in $ALT_DOMAINS; do SITES="$SITES, $alt"; done
cat > /etc/caddy/Caddyfile <<CADDY
$SITES {
	encode gzip
	reverse_proxy 127.0.0.1:8787
}
CADDY
case "$DOMAIN $ALT_DOMAINS" in
  *.*.*" "*|*"www.$DOMAIN"*) ;;
  *) printf 'www.%s {\n\tredir https://%s{uri} permanent\n}\n' "$DOMAIN" "$DOMAIN" >> /etc/caddy/Caddyfile ;;
esac
systemctl daemon-reload
systemctl enable --now siena-agent >/dev/null 2>&1
systemctl restart siena-agent
systemctl reload caddy || systemctl restart caddy
sleep 2
(systemctl is-active siena-agent caddy || true) | paste -sd ' ' - | sed 's/^/agent and caddy: /'
REMOTE

# Any of the addresses counts: a company network can block a new domain on this machine.
for i in $(seq 1 20); do
  for name in $DOMAIN $ALT_DOMAINS; do
    if curl -fsS -m 8 "https://$name/health" >/dev/null 2>&1; then
      echo "Live: https://$name"
      exit 0
    fi
  done
  sleep 3
done
echo "Not answering on https yet. Check: ssh root@$HOST 'journalctl -u siena-agent -u caddy -n 40'"
exit 1
