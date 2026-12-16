#!/bin/sh
# Which browser suites a change needs (.github/workflows/ci.yml). Reads changed paths on stdin, one per line;
# prints `client=true|false` and `server=true|false` for $GITHUB_OUTPUT. No paths (or unknown) runs both.
# Keep in step with what each suite loads: client-e2e builds and serves the game (index.html, src/ outside sim and
# net, assets, shared, the Vite build); server-e2e runs the Worker (server, shared, src/sim, src/net, dev pages) and,
# since the Worker serves the game build, the game against it (tests/game-e2e), so game files need it too.
client=false
server=false
seen=false
while IFS= read -r f; do
  [ -z "$f" ] && continue
  seen=true
  case "$f" in
    .github/*|package.json|package-lock.json|tsconfig.json) client=true; server=true ;;
    shared/*) client=true; server=true ;;
    src/sim/*|src/net/*|server/*|dev/*|wrangler.toml|playwright.server.config.mjs|tests/net-e2e/*|playwright.game.config.mjs|tests/game-e2e/*) server=true ;;
    index.html|src/*|assets/*|public/*|vite.config.ts) client=true; server=true ;;
    playwright.config.mjs|tests/e2e/*|tools/server.mjs|tools/build-assets.sh|tools/assets/*) client=true ;;
  esac
done
if [ "$seen" = false ]; then client=true; server=true; fi
echo "client=$client"
echo "server=$server"
