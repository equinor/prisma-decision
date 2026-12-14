#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -gt 1 ] || [ "${1:-}" = "--help" ]; then
  echo "Usage: bash .github/scripts/check-base-image-local.sh [node|python|dotnet-sdk|dotnet-aspnet]"
  [ "$#" -le 1 ]
  exit
fi

IMAGE="${1:-node}"
case "$IMAGE" in
  node) context=prisma-ui ;;
  python) context=prisma-api/solver ;;
  dotnet-sdk|dotnet-aspnet) context=prisma-api/dotnet ;;
  *) echo "Unsupported image: $IMAGE (use node, python, dotnet-sdk, or dotnet-aspnet)." >&2; exit 1 ;;
esac

cd "$(dirname "${BASH_SOURCE[0]}")/../.."
work_dir=$(mktemp -d "${TMPDIR:-/tmp}/base-image-local.XXXXXX")
cleanup() {
  rm -f "$work_dir/output" "$work_dir/summary" "$work_dir/baseline-trivy.json" \
    "$work_dir/tag-candidates.tsv" "$work_dir/candidates-unsorted.tsv" "$work_dir/candidates-top.tsv" \
    "$work_dir/Dockerfile.candidate" "$work_dir/Dockerfile.best" "$work_dir/proposed.Dockerfile"
  rmdir "$work_dir"
}
trap cleanup EXIT

export IMAGE CONTEXT="$context" RUNNER_TEMP="$work_dir"
export GITHUB_OUTPUT="$work_dir/output" GITHUB_STEP_SUMMARY="$work_dir/summary"
export CANDIDATE_DOCKERFILE="$work_dir/proposed.Dockerfile"
export CANDIDATE_IMAGE=""
export TRIVY_PLATFORM="${TRIVY_PLATFORM:-linux/amd64}" DOCKER_DEFAULT_PLATFORM="${TRIVY_PLATFORM:-linux/amd64}"
status=0
bash .github/scripts/check-base-image.sh || status=$?
if [ -s "$GITHUB_STEP_SUMMARY" ]; then
  printf '\n'
  cat "$GITHUB_STEP_SUMMARY"
fi
if [ "$status" -ne 0 ]; then
  exit "$status"
fi
if grep -qx 'build_status=failed' "$GITHUB_OUTPUT"; then
  echo "All eligible candidate builds failed; see the build errors above." >&2
  exit 1
fi
echo "Local check complete; no Dockerfile was changed."
