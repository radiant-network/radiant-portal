#!/usr/bin/env bash
# Runs every Vitest project with Chromium from the official Playwright image; Vitest stays on the host.
# Arguments go to Vitest: --update, --project browser, a file name part.
set -euo pipefail

cd "$(dirname "$0")/.."

PW_VERSION=$(node -p "require('playwright/package.json').version")
PW_PORT=${PW_PORT:-4000}
CONTAINER=radiant-vitest-playwright

docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
docker run -d --rm --name "$CONTAINER" --init --ipc=host -p "127.0.0.1:${PW_PORT}:${PW_PORT}" \
  "mcr.microsoft.com/playwright:v${PW_VERSION}-noble" \
  npx -y "playwright@${PW_VERSION}" run-server --port "$PW_PORT" --host 0.0.0.0 >/dev/null
trap 'docker rm -f "$CONTAINER" >/dev/null 2>&1 || true' EXIT

for _ in $(seq 1 60); do
  docker logs "$CONTAINER" 2>&1 | grep -q "Listening on" && break
  sleep 1
done
docker logs "$CONTAINER" 2>&1 | grep -q "Listening on" || { echo "Playwright server did not start:" >&2; docker logs "$CONTAINER" >&2; exit 1; }

PW_WS_ENDPOINT="ws://127.0.0.1:${PW_PORT}/" THEME=radiant npx vitest run \
  --reporter=default --reporter=junit --outputFile.junit=../test-results/vitest/junit.xml \
  --silent=passed-only "$@"
