#!/bin/bash
# Serve the blog at http://localhost:4000 with live reload. Needs Docker, not a local Ruby.
# Usage: ./scripts/dev.sh        (PORT=4001 ./scripts/dev.sh for another port)

set -e
cd "$(dirname "$0")/.."

PORT="${PORT:-4000}"
TTY_FLAG=""
if [ -t 0 ]; then TTY_FLAG="-t"; fi

# The Gemfile is copied so that Bundler can't rewrite the repo's lockfile for Linux.
# Gems are kept in a Docker volume, so only the first run is slow.
exec docker run --rm -i $TTY_FLAG --init --name andrewm4894-blog-dev \
  -p "127.0.0.1:$PORT:4000" -p 127.0.0.1:35729:35729 \
  -v "$PWD":/src -v andrewm4894-blog-gems:/gems \
  -e BUNDLE_PATH=/gems -e BUNDLE_GEMFILE=/bundle/Gemfile \
  -w /src ruby:3.2 sh -c '
    mkdir -p /bundle && cp Gemfile Gemfile.lock /bundle/ &&
    bundle install --jobs 4 --quiet &&
    exec bundle exec jekyll serve --host 0.0.0.0 --livereload --force_polling -d /tmp/site'
