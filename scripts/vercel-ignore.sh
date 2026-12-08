#!/usr/bin/env bash
# Vercel "Ignored Build Step" (vercel.json ignoreCommand). Exit 0 skips the build, 1 builds.
# Skips when nothing but scripts, tests, workflows or the Team Builder data changed since the last
# successful deployment. A redeploy costs ISR writes and throws away every cached page, so it's
# worth avoiding for changes that don't need one:
# - scripts, tests and workflows never reach the site;
# - the Team Builder page reads its data from GitHub (lib/team-builder/data.ts), so a daily data
#   refresh (public/data/team-builder) is live without a deploy. The copy built into the site is
#   only the fallback, and catches up on the next deploy for any other change.

prev="$VERCEL_GIT_PREVIOUS_SHA"
# First deploy of a branch, or the last deployed commit isn't in Vercel's shallow clone: build.
if [ -z "$prev" ] || ! git cat-file -e "${prev}^{commit}" 2>/dev/null; then
  exit 1
fi

# "Redeploy" in the dashboard rebuilds the commit that's already live (prev = HEAD): always build, since that's
# how a changed environment variable reaches the site.
if [ "$(git rev-parse "$prev")" = "$(git rev-parse HEAD)" ]; then
  echo "Redeploy of $prev; building."
  exit 1
fi

if git diff --quiet "$prev" HEAD -- . ':(exclude)scripts' ':(exclude)tests' ':(exclude).github' \
    ':(exclude)public/data/team-builder'; then
  echo "Only scripts, tests, workflows or Team Builder data changed since $prev; skipping the build."
  exit 0
fi
exit 1
