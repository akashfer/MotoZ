#!/bin/sh
# Build step for Cloudflare Pages (motoz.zentalogic.com). Copies the public
# site into dist/ so api/, functions/ and repo files aren't served as pages.
# Vercel (motoz.store) does not use this script.
set -e
cd "$(dirname "$0")/.."
rm -rf dist
mkdir dist
cp -r index.html product.html cart.html robots.txt favicon.png apple-touch-icon.png logo.png css js images dist/
