#!/usr/bin/env bash
# Vercel's "Ignored Build Step". Exit 0 skips the build, exit 1 builds.
# The free plan allows 100 deployments a day, so only the production branch builds, and only when
# something the website uses has changed. Docs, tests and the voice agent do not rebuild the site.
set -u
if [ "${VERCEL_GIT_COMMIT_REF:-}" != "week1-tenant-api" ]; then
  echo "Skipping: only week1-tenant-api is built."
  exit 0
fi
# Run from apps/dashboard. Without a parent commit (first build, shallow clone), build.
if ! git rev-parse --verify --quiet HEAD^ >/dev/null; then
  exit 1
fi
if git diff --quiet HEAD^ HEAD -- . ../../package.json ../../package-lock.json; then
  echo "Skipping: nothing under apps/dashboard changed."
  exit 0
fi
exit 1
