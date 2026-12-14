#!/usr/bin/env bash
set -euo pipefail

: "${IMAGE:?IMAGE is required}" "${CONTEXT:?CONTEXT is required}"
: "${RUNNER_TEMP:?RUNNER_TEMP is required}" "${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"
: "${GITHUB_STEP_SUMMARY:?GITHUB_STEP_SUMMARY is required}"

scan_image() {
  trivy image --image-src remote --scanners vuln --quiet --format json "$1" |
    tee "${2:-/dev/null}" | jq -er '
      if .SchemaVersion != 2 or (.ArtifactName | type) != "string" or
         .ArtifactType != "container_image" or
         ((.Results != null) and ((.Results | type) != "array")) or
         any(.Results[]?;
           type != "object" or
           ((.Vulnerabilities != null) and ((.Vulnerabilities | type) != "array")) or
           any(.Vulnerabilities[]?; type != "object" or
             (.Severity != "UNKNOWN" and .Severity != "LOW" and .Severity != "MEDIUM" and .Severity != "HIGH" and .Severity != "CRITICAL")))
      then error("Invalid Trivy image report") else . end |
      [ .Results[]?.Vulnerabilities[]? ] as $v |
      [ ($v | map(select(.Severity == "CRITICAL")) | length),
        ($v | map(select(.Severity == "HIGH")) | length),
        ($v | map(select(.Severity == "MEDIUM")) | length),
        ($v | map(select(.Severity == "LOW")) | length) ] | @tsv
    '
}

find_candidates() {
  local pattern alpine slim tags_json tags tag digest selected page cutoff api_url
  if [ "$IMAGE" = node ]; then
    pattern="${version}\.[0-9]+\.[0-9]+"
  else
    pattern="${version//./\\.}\.[0-9]+"
  fi
  alpine="^${pattern}-alpine[0-9.]*$"
  slim="^${pattern}-([a-z0-9]+-)?slim$"

  if [[ "$IMAGE" == dotnet-* ]]; then
    echo ".NET tags are not filtered by age: Microsoft Container Registry does not expose tag last-updated times here." >&2
    tags_json=$(curl -fsSL "https://mcr.microsoft.com/v2/dotnet/${IMAGE#dotnet-}/tags/list")
    tags=$(printf '%s' "$tags_json" | jq -er \
      --arg alpine "$alpine" --arg other "^${pattern}(-(noble|bookworm|trixie))?$" '
        if (.tags | type) != "array" or any(.tags[]; type != "string") then error("Invalid Microsoft registry tags response") else . end |
        [.tags[] | select(test($alpine) or test($other))] |
        sort_by(split("-")[0] | split(".") | map(tonumber)) | reverse |
        ([.[] | select(test($alpine))][:3] + [.[] | select(test($other))][:3]) | .[]
      ')
    while IFS= read -r tag; do
      [ -n "$tag" ] || continue
      digest=$(docker buildx imagetools inspect "$repository:$tag" --format '{{json .Manifest}}' | jq -er '.digest')
      printf '%s\t%s\n' "$tag" "$digest"
    done <<< "$tags"
    return
  fi

  api_url="https://hub.docker.com/v2/repositories/library/${IMAGE}/tags?page_size=100&ordering=last_updated&name=${version}."
  cutoff=$(jq -n 'now - 604800')
  selected='{"alpine":[],"slim":[]}'
  page=1
  while :; do
    tags_json=$(curl -fsSL "${api_url}&page=${page}")
    if ! printf '%s' "$tags_json" | jq -e '(.results | type == "array") and (.next == null or (.next | type == "string"))' >/dev/null; then
      echo "Invalid Docker Hub tags response." >&2
      return 1
    fi
    selected=$(printf '%s' "$tags_json" | jq -c --argjson old "$selected" --argjson cutoff "$cutoff" \
      --arg alpine "$alpine" --arg slim "$slim" '
        def timestamp:
          if type != "string" then error("Missing Docker Hub tag last_updated")
          elif (test("^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\\.[0-9]+)?Z$") | not)
          then error("Invalid Docker Hub tag last_updated")
          else capture("^(?<whole>[^.Z]+)(\\.(?<fraction>[0-9]+))?Z$") |
            (.whole + "Z" | fromdateiso8601) + (("0." + (.fraction // "0")) | tonumber)
          end;
        def matches($pattern):
          .results[] | select((.name | type) == "string") |
          select((.name | test("-bullseye(-slim)?$")) | not) | select(.name | test($pattern)) |
          select((.last_updated | timestamp) < $cutoff) | {name, digest};
        {alpine: ($old.alpine + [matches($alpine)])[:3],
         slim: ($old.slim + [matches($slim)])[:3]}
      ')
    if printf '%s' "$selected" | jq -e 'all(.[]; length == 3)' >/dev/null ||
       [ "$(printf '%s' "$tags_json" | jq -r '.next // empty')" = "" ]; then
      break
    fi
    page=$((page + 1))
  done
  printf '%s' "$selected" | jq -r '
    reduce (.alpine + .slim)[] as $candidate ([];
      if any(.[]; .name == $candidate.name) then . else . + [$candidate] end
    ) | .[] | [.name, .digest] | @tsv
  '
}

resolve_base() {
  local bases base resolved python_version reference tag version_pattern digest
  dockerfile="$CONTEXT/Dockerfile"
  case "$IMAGE" in
    node|python) repository="$IMAGE" ;;
    dotnet-sdk|dotnet-aspnet) repository="mcr.microsoft.com/dotnet/${IMAGE#dotnet-}" ;;
    *) echo "Unsupported image: $IMAGE" >&2; exit 1 ;;
  esac

  bases=$(awk -v prefix="$repository:" 'toupper($1) == "FROM" {
    field = ($2 ~ /^--platform=/ ? 3 : 2)
    if (index($field, prefix) == 1) print $field
  }' "$dockerfile")
  if [ -z "$bases" ]; then
    echo "No $repository base image found in $dockerfile" >&2
    exit 1
  fi
  original=""
  while IFS= read -r base; do
    if [ -n "$original" ] && [ "$original" != "$base" ]; then
      echo "Multiple different $repository base images require separate updates." >&2
      exit 1
    fi
    original="$base"
  done <<< "$bases"

  resolved="$original"
  if [[ "$resolved" == *'${PYTHON_VERSION}'* ]]; then
    python_version=$(awk '
      toupper($1) == "FROM" { exit }
      $1 == "ARG" && $2 ~ /^PYTHON_VERSION=/ {
        sub(/^PYTHON_VERSION=/, "", $2)
        print $2
      }' "$dockerfile")
    if [[ ! "$python_version" =~ ^[1-9][0-9]*\.[0-9]+$ ]]; then
      echo "Unsupported PYTHON_VERSION in $dockerfile" >&2
      exit 1
    fi
    resolved="${resolved//'${PYTHON_VERSION}'/$python_version}"
  fi
  if [[ ! "$resolved" =~ ^[a-z0-9./-]+:[a-zA-Z0-9._-]+(@sha256:[a-f0-9]{64})?$ ]]; then
    echo "Unsupported base image: $original" >&2
    exit 1
  fi
  reference="${resolved%@*}"
  tag="${reference#"$repository:"}"
  case "$IMAGE" in
    node) version_pattern='^([1-9][0-9]*)(\.[0-9]+){0,2}(-[a-zA-Z0-9._-]+)?$' ;;
    *) version_pattern='^([1-9][0-9]*\.[0-9]+)(\.[0-9]+)?(-[a-zA-Z0-9._-]+)?$' ;;
  esac
  if [[ ! "$tag" =~ $version_pattern ]]; then
    echo "Unsupported $IMAGE tag: $tag" >&2
    exit 1
  fi
  version="${BASH_REMATCH[1]}"

  if [[ "$resolved" == *@* ]]; then
    baseline="$resolved"
  else
    digest=$(docker buildx imagetools inspect "$reference" --format '{{json .Manifest}}' | jq -er '.digest')
    if [[ ! "$digest" =~ ^sha256:[a-f0-9]{64}$ ]]; then
      echo "Invalid baseline image digest for $reference" >&2
      exit 1
    fi
    baseline="$reference@$digest"
  fi
}

scan_candidates() {
  local candidate digest counts
  echo "Scanning current base $baseline" >&2
  baseline_counts=$(scan_image "$baseline" "$RUNNER_TEMP/baseline-trivy.json")
  find_candidates > "$RUNNER_TEMP/tag-candidates.tsv"
  if [ ! -s "$RUNNER_TEMP/tag-candidates.tsv" ]; then
    echo "No eligible $IMAGE $version tags found." >&2
    exit 1
  fi
  while IFS=$'\t' read -r candidate digest; do
    if [[ ! "$digest" =~ ^sha256:[a-f0-9]{64}$ ]]; then
      echo "Missing or invalid digest for $repository:$candidate" >&2
      exit 1
    fi
    echo "Scanning $repository:$candidate@$digest" >&2
    counts=$(scan_image "$repository:$candidate@$digest")
    printf '%s\t%s\t%s\n' "$counts" "$candidate" "$digest"
  done < "$RUNNER_TEMP/tag-candidates.tsv" > "$RUNNER_TEMP/candidates-unsorted.tsv"
  LC_ALL=C sort -t $'\t' -k1,1n -k2,2n -k3,3n -k4,4n -k5,5 "$RUNNER_TEMP/candidates-unsorted.tsv" |
    awk -F '\t' -v repo="$repository" 'BEGIN { OFS="\t" } !seen[$6]++ && count++ < 3 {
      print repo ":" $5, $6, $1, $2, $3, $4
    }' > "$RUNNER_TEMP/candidates-top.tsv"
}

write_comparison() {
  local comparison age_policy
  comparison=$(
    echo "| Image | Critical | High | Medium | Low |"
    echo "| --- | ---: | ---: | ---: | ---: |"
    printf '%s\t%s\n' "$baseline" "$baseline_counts" | awk -F '\t' '{printf "| %s (current) | %s | %s | %s | %s |\n", $1, $2, $3, $4, $5}'
    awk -F '\t' '{printf "| %s@%s | %s | %s | %s | %s |\n", $1, $2, $3, $4, $5, $6}' "$RUNNER_TEMP/candidates-top.tsv"
  )
  age_policy="Docker Hub candidate tags were last updated more than seven days ago."
  if [[ "$IMAGE" == dotnet-* ]]; then
    age_policy=".NET candidate tags are not filtered by age."
  fi
  {
    echo "### $IMAGE base-image comparison"
    if [[ "$IMAGE" == dotnet-* ]]; then
      echo "$age_policy"
    fi
    printf '%s\n' "$comparison"
  } >> "$GITHUB_STEP_SUMMARY"
  printf 'comparison<<SCAN_COMPARISON\n%s\nSCAN_COMPARISON\nage_policy=%s\n' \
    "$comparison" "$age_policy" >> "$GITHUB_OUTPUT"
}

try_candidates() {
  local attempts candidate digest critical high medium low better index full_candidate
  local best_candidate build_details build_exit
  local -a baseline_severities candidate_severities build_options
  IFS=$'\t' read -r -a baseline_severities <<< "$baseline_counts"
  attempts=0
  best_candidate=""
  build_details=""
  while IFS=$'\t' read -r candidate digest critical high medium low; do
    candidate_severities=("$critical" "$high" "$medium" "$low")
    better=false
    for index in 0 1 2 3; do
      if [ "${candidate_severities[$index]}" -lt "${baseline_severities[$index]}" ]; then better=true; break; fi
      if [ "${candidate_severities[$index]}" -gt "${baseline_severities[$index]}" ]; then break; fi
    done
    [ "$better" = true ] || continue
    [ "$attempts" -lt 3 ] || break
    attempts=$((attempts + 1))
    full_candidate="$candidate@$digest"
    awk -v original="$original" -v candidate="$full_candidate" '{
      if (toupper($1) == "FROM") {
        field = ($2 ~ /^--platform=/ ? 3 : 2)
        if ($field == original) {
          pos = index($0, $field)
          $0 = substr($0, 1, pos - 1) candidate substr($0, pos + length($field))
        }
      }
      print
    }' "$dockerfile" > "$RUNNER_TEMP/Dockerfile.candidate"
    if [ "$attempts" -eq 1 ]; then
      best_candidate="$full_candidate"
      cp "$RUNNER_TEMP/Dockerfile.candidate" "$RUNNER_TEMP/Dockerfile.best"
    fi
    echo "Building $full_candidate"
    build_options=(--pull --build-arg TARGET_ENVIRONMENTS=prod -f "$RUNNER_TEMP/Dockerfile.candidate")
    if [ -n "${CANDIDATE_IMAGE-scan-image:candidate}" ]; then
      build_options+=(-t "${CANDIDATE_IMAGE-scan-image:candidate}")
    fi
    if docker build "${build_options[@]}" "$CONTEXT"; then
      build_details="${build_details}- ${full_candidate}: build succeeded."$'\n'
      cp "$RUNNER_TEMP/Dockerfile.candidate" "${CANDIDATE_DOCKERFILE:-$dockerfile}"
      echo "updated=true" >> "$GITHUB_OUTPUT"
      echo "candidate=$full_candidate" >> "$GITHUB_OUTPUT"
      echo "baseline=$baseline" >> "$GITHUB_OUTPUT"
      echo "build_status=success" >> "$GITHUB_OUTPUT"
      echo "build_message=The selected candidate built successfully." >> "$GITHUB_OUTPUT"
      printf 'build_details<<BUILD_DETAILS\n%sBUILD_DETAILS\n' "$build_details" >> "$GITHUB_OUTPUT"
      echo "Built successfully with \`$full_candidate\`." >> "$GITHUB_STEP_SUMMARY"
      return 0
    else
      build_exit=$?
      build_details="${build_details}- ${full_candidate}: build failed (exit ${build_exit})."$'\n'
    fi
    echo "Build failed with \`$full_candidate\` (exit $build_exit); trying the next eligible candidate." >> "$GITHUB_STEP_SUMMARY"
  done < "$RUNNER_TEMP/candidates-top.tsv"

  if [ "$attempts" -gt 0 ]; then
    cp "$RUNNER_TEMP/Dockerfile.best" "${CANDIDATE_DOCKERFILE:-$dockerfile}"
    echo "updated=true" >> "$GITHUB_OUTPUT"
    echo "candidate=$best_candidate" >> "$GITHUB_OUTPUT"
    echo "baseline=$baseline" >> "$GITHUB_OUTPUT"
    echo "build_status=failed" >> "$GITHUB_OUTPUT"
    echo "build_message=All eligible builds failed. The proposed candidate is not build-verified." >> "$GITHUB_OUTPUT"
    printf 'build_details<<BUILD_DETAILS\n%sBUILD_DETAILS\n' "$build_details" >> "$GITHUB_OUTPUT"
    echo "All $attempts eligible candidate builds failed; proposing \`$best_candidate\` for investigation." >> "$GITHUB_STEP_SUMMARY"
    return 0
  fi
  echo "updated=false" >> "$GITHUB_OUTPUT"
  echo "None of the top three candidates has fewer findings than the current base image." >> "$GITHUB_STEP_SUMMARY"
}

main() {
  resolve_base
  scan_candidates
  write_comparison
  try_candidates
}

main "$@"
