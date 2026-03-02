#!/bin/sh
# Railway (and other PaaS) set PORT at runtime. Snip reads server.address from config;
# koanf overrides with SERVER_ADDRESS env. Use PORT when set so the app binds correctly.
set -e
export SERVER_ADDRESS="${SERVER_ADDRESS:-0.0.0.0:${PORT:-8085}}"
exec ./snip.bin --config /etc/snip/config.toml
