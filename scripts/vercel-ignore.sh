#!/usr/bin/env bash
# Vercel "Ignored Build Step" (vercel.json ignoreCommand). Exit 0 skips the build, 1 builds.
# Skips when nothing but scripts, tests or workflows changed since the last successful
# deployment: they never reach the site, so a redeploy would only cost ISR writes and reset every
# cached page. A Team Builder data refresh (public/data/team-builder) does deploy: the page reads
# the copy built into the site. (It used to read Supabase Storage and skip these deploys, until
# the Supabase project was restricted over its storage quota in 2026-11 and the page sat on a
# week-old copy.)

prev="$VERCEL_GIT_PREVIOUS_SHA"
# First deploy of a branch, or the last deployed commit isn't in Vercel's shallow clone: build.
if [ -z "$prev" ] || ! git cat-file -e "${prev}^{commit}" 2>/dev/null; then
  exit 1
fi

if git diff --quiet "$prev" HEAD -- . ':(exclude)scripts' ':(exclude)tests' ':(exclude).github'; then
  echo "Only scripts, tests or workflows changed since $prev; skipping the build."
  exit 0
fi
exit 1
