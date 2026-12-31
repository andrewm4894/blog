#!/bin/bash
# Publish to the gh-pages branch, which GitHub Pages serves.
#
#   publish.sh main <built-site>            replace the live site, keep previews
#   publish.sh preview <name> <built-site>  replace one preview
#   publish.sh prune                        delete previews of deleted branches and closed PRs
#
# Run from a checkout whose "origin" remote can be pushed to. "prune" also needs the gh CLI.

set -euo pipefail

mode="$1"
shift

work="$(mktemp -d)"
out="$work/gh-pages"
trap 'git worktree remove --force "$out" 2>/dev/null || true; rm -rf "$work"' EXIT

check_name() {
  if [[ ! "$1" =~ ^[a-z0-9-]+$ ]]; then
    echo "Invalid preview name: $1" >&2
    exit 1
  fi
}

check_site() {
  if [ ! -f "$1/index.html" ]; then
    echo "No built site in $1" >&2
    exit 1
  fi
}

# Preview names that are still in use. Preview names are branch names with
# everything except letters, digits and dashes replaced, in lower case.
active_previews() {
  git ls-remote --heads origin | cut -f2 | sed -e 's#^refs/heads/##' -e 's/[^a-zA-Z0-9-]/-/g' | tr '[:upper:]' '[:lower:]' || return 1
  gh pr list --state open --limit 200 --json number --jq '.[] | "pr-\(.number)"'
}

apply_change() {
  case "$mode" in
    main)
      check_site "$1"
      rsync -a --delete --exclude=/.git --exclude=/.nojekyll --exclude=/preview --exclude=/feed "$1/" "$out/"
      # The WordPress feed lived at /feed/. Pages has no redirects, so serve a copy there.
      mkdir -p "$out/feed"
      cp "$out/feed.xml" "$out/feed/index.html"
      ;;
    preview)
      check_name "$1"
      check_site "$2"
      mkdir -p "$out/preview/$1"
      rsync -a --delete --exclude=/CNAME "$2/" "$out/preview/$1/"
      ;;
    prune)
      # Look this up after fetching gh-pages, so that a preview published in the
      # meantime is either in this list or not in our copy.
      if ! active="$(active_previews)" || [ -z "$active" ]; then
        echo "Could not list branches and PRs, so not deleting anything" >&2
        exit 1
      fi
      for dir in "$out"/preview/*/; do
        [ -d "$dir" ] || continue
        name="$(basename "$dir")"
        if ! grep -qxF -- "$name" <<< "$active"; then
          echo "Removing preview $name"
          rm -rf "$dir"
        fi
      done
      ;;
    *)
      echo "Unknown mode: $mode" >&2
      exit 1
      ;;
  esac
}

write_preview_index() {
  mkdir -p "$out/preview"
  {
    echo '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">'
    echo '<meta name="viewport" content="width=device-width, initial-scale=1">'
    echo '<meta name="robots" content="noindex"><title>Previews</title>'
    echo '<style>body{font:17px/1.7 sans-serif;max-width:40rem;margin:3rem auto;padding:0 1rem}</style>'
    echo '</head><body><h1>Previews</h1><ul>'
    for dir in "$out"/preview/*/; do
      [ -d "$dir" ] || continue
      name="$(basename "$dir")"
      echo "<li><a href=\"/preview/$name/\">$name</a></li>"
    done
    echo '</ul><p><a href="/">Back to the site</a></p></body></html>'
  } > "$out/preview/index.html"
}

# Another deploy can push first, so start again from the new gh-pages if that happens.
for attempt in 1 2 3 4 5; do
  git worktree remove --force "$out" 2>/dev/null || true
  git fetch -q --depth=1 origin +gh-pages:refs/remotes/origin/gh-pages
  git worktree add -q --detach "$out" origin/gh-pages
  apply_change "$@"
  write_preview_index
  touch "$out/.nojekyll"
  git -C "$out" add -A
  if git -C "$out" diff --cached --quiet; then
    echo "Nothing to publish"
    exit 0
  fi
  git -C "$out" -c user.name='github-actions[bot]' \
    -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
    commit -q -m "publish $mode: ${GITHUB_SHA:-local}"
  if git -C "$out" push -q origin HEAD:gh-pages; then
    exit 0
  fi
  echo "Push failed (attempt $attempt), retrying"
  sleep $((attempt * 2))
done
exit 1
