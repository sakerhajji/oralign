#!/usr/bin/env bash
# Makes the PDF of the developer manual:
#   docs/manual/pdf/out/Oralign-manuel-developpeur.pdf
# Run from Git Bash (Windows) or any shell, anywhere in the repository:
#   bash docs/manual/pdf/build.sh
# Needs Docker and the backend image (the local stack must have been built
# once: docker compose up -d --build). The first run downloads the
# libraries (marked, mermaid, fonts) into docs/manual/pdf/.deps, so it
# needs internet; later runs work offline. Takes about one minute.
# Another image with Chromium + puppeteer-core + sharp in /app:
#   IMAGE=<image> bash docs/manual/pdf/build.sh
set -euo pipefail
export MSYS_NO_PATHCONV=1
ROOT="$(git rev-parse --show-toplevel)"
HERE="$ROOT/docs/manual/pdf"

IMAGE="${IMAGE:-$(docker inspect -f '{{.Image}}' oralign-backend 2>/dev/null || true)}"
if [ -z "$IMAGE" ]; then
  echo "Backend image not found: start the local stack once (docker compose up -d --build) or set IMAGE=..." >&2
  exit 1
fi

if [ ! -f "$HERE/.deps/node_modules/marked/lib/marked.esm.js" ]; then
  echo "Installing marked, mermaid and the fonts into docs/manual/pdf/.deps (once)..."
  mkdir -p "$HERE/.deps"
  docker run --rm -v "$HERE/.deps:/deps" -w /deps node:22-alpine sh -c \
    'npm init -y >/dev/null && npm install --no-audit --no-fund --ignore-scripts marked@15.0.12 mermaid@11.4.1 @fontsource/dm-sans@5.1.0 @fontsource/jost@5.1.0 >/dev/null'
fi

mkdir -p "$HERE/out"
docker run --rm --user root \
  -e DOC_DATE="$(git -C "$ROOT" log -1 --format=%cs)" \
  -e DOC_COMMIT="$(git -C "$ROOT" rev-parse --short HEAD)" \
  -v "$ROOT:/repo:ro" -v "$HERE/.deps:/deps:ro" -v "$HERE/out:/out" \
  --entrypoint node "$IMAGE" /repo/docs/manual/pdf/build.mjs
rm -rf "$HERE/out/img" "$HERE/out/manual.html"
echo "Done: docs/manual/pdf/out/Oralign-manuel-developpeur.pdf"
