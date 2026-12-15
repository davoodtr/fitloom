#!/usr/bin/env bash
# One-time setup of the agent server (Ubuntu 24.04). Runs as root over SSH:
#   ssh root@<server> 'bash -s' < deploy/setup-server.sh
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

# 1 GB of memory: add 1 GB of swap so large try-on photos never run it out.
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# A new server runs its first-boot updates; wait until they release the package lock.
cloud-init status --wait >/dev/null 2>&1 || true
for _ in $(seq 1 120); do
  fuser /var/lib/dpkg/lock-frontend /var/lib/dpkg/lock /var/lib/apt/lists/lock >/dev/null 2>&1 || break
  sleep 3
done
apt-get -o DPkg::Lock::Timeout=300 update -y -q >/dev/null
apt-get -o DPkg::Lock::Timeout=300 install -y -q curl ufw xz-utils rsync sqlite3 caddy libatomic1 >/dev/null

# Node.js, the same version as on the Mac, checked against the official checksums.
NODE_VERSION=v26.15.0
if [ "$(node --version 2>/dev/null || true)" != "$NODE_VERSION" ]; then
  cd /tmp
  curl -fsSLO "https://nodejs.org/dist/$NODE_VERSION/node-$NODE_VERSION-linux-x64.tar.xz"
  curl -fsSLO "https://nodejs.org/dist/$NODE_VERSION/SHASUMS256.txt"
  grep " node-$NODE_VERSION-linux-x64.tar.xz\$" SHASUMS256.txt | sha256sum -c - >/dev/null
  tar -xJf "node-$NODE_VERSION-linux-x64.tar.xz" -C /usr/local --strip-components=1
  rm -f "node-$NODE_VERSION-linux-x64.tar.xz" SHASUMS256.txt
fi

# The app runs as its own user, never as root.
id agent >/dev/null 2>&1 || useradd --system --home-dir /opt/siena-agent --create-home --shell /usr/sbin/nologin agent
mkdir -p /opt/siena-agent/app/server/data

# Only SSH, HTTP and HTTPS reach the server. The app's own port stays private.
ufw allow OpenSSH >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null

echo "node $(node --version) | caddy $(caddy version | cut -d' ' -f1) | firewall: $(ufw status | head -1)"
free -m | awk 'NR==3 {print "swap MB:", $2}'
