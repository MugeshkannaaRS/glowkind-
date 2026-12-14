#!/bin/sh
set -eu
mkdir -p .sites-runtime
node_modules/wrangler/node_modules/.bin/esbuild tests/desk.test.ts --bundle --platform=node --format=esm --outfile=.sites-runtime/desk.test.mjs
node --test .sites-runtime/desk.test.mjs
