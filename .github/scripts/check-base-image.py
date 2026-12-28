"""Compare base-image vulnerabilities and build the best eligible candidates.

The scanner reads its image, build context, and output paths from environment
variables. It writes GitHub Actions outputs and a summary; the caller controls
where a proposed Dockerfile is saved. The --decode-app-key mode prepares the
GitHub App key for the token action without running a scan.
"""

from __future__ import annotations

import base64
import binascii
import json
import os
import re
import shutil
import subprocess
import sys
import time
from collections.abc import Mapping
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import cast

DIGEST_PATTERN = re.compile(r"sha256:[a-f0-9]{64}\Z")
SEVERITIES = ("CRITICAL", "HIGH", "MEDIUM", "LOW")


def decode_app_key() -> None:
    encoded = "".join(os.environ.get("ENCODED_APP_PRIVATE_KEY", "").split())
    output_path = os.environ.get("GITHUB_OUTPUT")
    if not output_path:
        raise ValueError("GITHUB_OUTPUT is required")
    try:
        pem = base64.b64decode(encoded, validate=True).decode("ascii")
    except (binascii.Error, UnicodeDecodeError) as error:
        raise ValueError(
            "APP_PRIVATE_KEY must contain a base64-encoded PEM key."
        ) from error

    pem = pem.replace("\r\n", "\n").replace("\\n", "\n").strip()
    key_types = ("PRIVATE KEY", "RSA PRIVATE KEY")
    if not any(
        pem.startswith(f"-----BEGIN {kind}-----\n")
        and pem.endswith(f"\n-----END {kind}-----")
        for kind in key_types
    ):
        raise ValueError("APP_PRIVATE_KEY must contain an unencrypted PEM private key.")

    key = pem.replace("\n", "\\n")
    for value in (key, *pem.splitlines()[1:-1]):
        masked = value.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
        print(f"::add-mask::{masked}", flush=True)
    with Path(output_path).open("a", encoding="utf-8") as output:
        output.write(f"private-key={key}\n")


def run_command(*args: str) -> str:
    return subprocess.run(args, check=True, stdout=subprocess.PIPE, text=True).stdout


def parse_json(data: str, description: str) -> object:
    try:
        return json.loads(data)
    except (ValueError, TypeError) as error:
        raise ValueError(f"Invalid {description}") from error


def json_object(value: object) -> Mapping[object, object] | None:
    if not isinstance(value, dict):
        return None
    return cast(Mapping[object, object], value)


def json_array(value: object) -> list[object] | None:
    if not isinstance(value, list):
        return None
    return cast(list[object], value)


def from_image(fields: list[str]) -> str | None:
    if not fields or fields[0].upper() != "FROM":
        return None
    index = 2 if len(fields) > 1 and fields[1].startswith("--platform=") else 1
    return fields[index] if len(fields) > index else None


class BaseImageScanner:
    def __init__(self) -> None:
        for name in (
            "IMAGE",
            "CONTEXT",
            "RUNNER_TEMP",
            "GITHUB_OUTPUT",
            "GITHUB_STEP_SUMMARY",
        ):
            if not os.environ.get(name):
                raise ValueError(f"{name} is required")
        self.image = os.environ["IMAGE"]
        self.context = Path(os.environ["CONTEXT"])
        self.temp = Path(os.environ["RUNNER_TEMP"])
        self.output = Path(os.environ["GITHUB_OUTPUT"])
        self.summary = Path(os.environ["GITHUB_STEP_SUMMARY"])
        self.dockerfile = self.context / "Dockerfile"
        self.original: str = ""
        self.repository = ""
        self.version = ""
        self.baseline: str = ""

    def write_output(self, text: str) -> None:
        with self.output.open("a", encoding="utf-8") as output:
            output.write(text)

    def write_summary(self, text: str) -> None:
        with self.summary.open("a", encoding="utf-8") as summary:
            summary.write(text)

    def inspect_digest(self, reference: str) -> str:
        manifest = json_object(
            parse_json(
                run_command(
                    "docker",
                    "buildx",
                    "imagetools",
                    "inspect",
                    reference,
                    "--format",
                    "{{json .Manifest}}",
                ),
                f"image manifest for {reference}",
            )
        )
        digest = manifest.get("digest") if manifest is not None else None
        if not isinstance(digest, str) or not DIGEST_PATTERN.fullmatch(digest):
            raise ValueError(f"Invalid image digest for {reference}")
        return digest

    def resolve_base(self) -> None:
        if self.image in ("node", "python"):
            self.repository = self.image
        elif self.image in ("dotnet-sdk", "dotnet-aspnet"):
            self.repository = (
                f"mcr.microsoft.com/dotnet/{self.image.removeprefix('dotnet-')}"
            )
        else:
            raise ValueError(f"Unsupported image: {self.image}")

        lines = self.dockerfile.read_text(encoding="utf-8").splitlines()
        bases: list[str] = []
        python_version = None
        before_from = True
        for line in lines:
            fields = line.split()
            if not fields:
                continue
            if fields[0].upper() == "FROM":
                before_from = False
                base = from_image(fields)
                if base is not None and base.startswith(f"{self.repository}:"):
                    bases.append(base)
            elif (
                before_from
                and fields[0] == "ARG"
                and len(fields) > 1
                and fields[1].startswith("PYTHON_VERSION=")
            ):
                python_version = fields[1].removeprefix("PYTHON_VERSION=")

        if not bases:
            raise ValueError(
                f"No {self.repository} base image found in {self.dockerfile}"
            )
        if len(set(bases)) != 1:
            raise ValueError(
                f"Multiple different {self.repository} base images require separate updates."
            )
        self.original = bases[0]
        resolved = self.original
        if "${PYTHON_VERSION}" in resolved:
            if not python_version or not re.fullmatch(
                r"[1-9][0-9]*\.[0-9]+", python_version
            ):
                raise ValueError(f"Unsupported PYTHON_VERSION in {self.dockerfile}")
            resolved = resolved.replace("${PYTHON_VERSION}", python_version)
        if not re.fullmatch(
            r"[a-z0-9./-]+:[a-zA-Z0-9._-]+(?:@sha256:[a-f0-9]{64})?", resolved
        ):
            raise ValueError(f"Unsupported base image: {self.original}")

        reference = resolved.split("@", 1)[0]
        tag = reference.removeprefix(f"{self.repository}:")
        version_pattern = (
            r"([1-9][0-9]*)(?:\.[0-9]+){0,2}(?:-[a-zA-Z0-9._-]+)?"
            if self.image == "node"
            else r"([1-9][0-9]*\.[0-9]+)(?:\.[0-9]+)?(?:-[a-zA-Z0-9._-]+)?"
        )
        match = re.fullmatch(version_pattern, tag)
        if not match:
            raise ValueError(f"Unsupported {self.image} tag: {tag}")
        self.version = match.group(1)
        self.baseline = (
            resolved
            if "@" in resolved
            else f"{reference}@{self.inspect_digest(reference)}"
        )

    def scan_image(
        self, image: str, report_path: Path | None = None
    ) -> tuple[int, ...]:
        report_text = run_command(
            "trivy",
            "image",
            "--image-src",
            "remote",
            "--scanners",
            "vuln",
            "--quiet",
            "--format",
            "json",
            image,
        )
        if report_path is not None:
            report_path.write_text(report_text, encoding="utf-8")
        report = json_object(parse_json(report_text, "Trivy image report"))
        if (
            report is None
            or report.get("SchemaVersion") != 2
            or not isinstance(report.get("ArtifactName"), str)
            or report.get("ArtifactType") != "container_image"
        ):
            raise ValueError("Invalid Trivy image report")
        results_value = report.get("Results")
        results = json_array(results_value) if results_value is not None else []
        if results is None:
            raise ValueError("Invalid Trivy image report")
        counts: dict[str, int] = dict.fromkeys(SEVERITIES, 0)
        for result_value in results:
            result = json_object(result_value)
            if result is None:
                raise ValueError("Invalid Trivy image report")
            vulnerabilities_value = result.get("Vulnerabilities")
            vulnerabilities = (
                json_array(vulnerabilities_value)
                if vulnerabilities_value is not None
                else []
            )
            if vulnerabilities is None:
                raise ValueError("Invalid Trivy image report")
            for vulnerability_value in vulnerabilities:
                vulnerability = json_object(vulnerability_value)
                severity = (
                    vulnerability.get("Severity") if vulnerability is not None else None
                )
                if not isinstance(severity, str) or severity not in (
                    *SEVERITIES,
                    "UNKNOWN",
                ):
                    raise ValueError("Invalid Trivy image report")
                if severity != "UNKNOWN":
                    counts[severity] += 1
        return tuple(counts[severity] for severity in SEVERITIES)

    def find_candidates(self) -> list[tuple[str, object]]:
        pattern = (
            rf"{re.escape(self.version)}\.[0-9]+\.[0-9]+"
            if self.image == "node"
            else rf"{re.escape(self.version)}\.[0-9]+"
        )
        alpine = re.compile(rf"{pattern}-alpine[0-9.]*\Z")
        if self.image.startswith("dotnet-"):
            return self._find_mcr_candidates(pattern, alpine)
        slim = re.compile(rf"{pattern}-([a-z0-9]+-)?slim\Z")
        return self._find_docker_hub_candidates(alpine, slim)

    def _find_mcr_candidates(
        self, pattern: str, alpine: re.Pattern[str]
    ) -> list[tuple[str, object]]:
        print(
            ".NET tags are not filtered by age: Microsoft Container Registry does not expose tag last-updated times here.",
            file=sys.stderr,
        )
        url = f"https://mcr.microsoft.com/v2/dotnet/{self.image.removeprefix('dotnet-')}/tags/list"
        data = json_object(
            parse_json(
                run_command("curl", "-fsSL", url), "Microsoft registry tags response"
            )
        )
        registry_tags = json_array(data.get("tags")) if data is not None else None
        if registry_tags is None or not all(
            isinstance(tag, str) for tag in registry_tags
        ):
            raise ValueError("Invalid Microsoft registry tags response")
        other = re.compile(rf"{pattern}(-(noble|bookworm|trixie))?\Z")
        tags = [
            tag
            for tag in registry_tags
            if isinstance(tag, str) and (alpine.fullmatch(tag) or other.fullmatch(tag))
        ]
        tags = [
            tag
            for _, tag in sorted(
                enumerate(tags),
                key=lambda item: (
                    tuple(map(int, item[1].split("-")[0].split("."))),
                    item[0],
                ),
                reverse=True,
            )
        ]
        selected_tags = [tag for tag in tags if alpine.fullmatch(tag)][:3]
        selected_tags += [tag for tag in tags if other.fullmatch(tag)][:3]
        return [
            (tag, self.inspect_digest(f"{self.repository}:{tag}"))
            for tag in selected_tags
        ]

    def _find_docker_hub_candidates(
        self, alpine: re.Pattern[str], slim: re.Pattern[str]
    ) -> list[tuple[str, object]]:
        url = f"https://hub.docker.com/v2/repositories/library/{self.image}/tags?page_size=100&ordering=last_updated&name={self.version}."
        cutoff = time.time() - 604800
        selected: dict[str, list[tuple[str, object]]] = {"alpine": [], "slim": []}
        page = 1
        while True:
            data = json_object(
                parse_json(
                    run_command("curl", "-fsSL", f"{url}&page={page}"),
                    "Docker Hub tags response",
                )
            )
            page_results = json_array(data.get("results")) if data is not None else None
            if (
                page_results is None
                or data is None
                or (data.get("next") is not None and not isinstance(data["next"], str))
            ):
                raise ValueError("Invalid Docker Hub tags response")
            for result_value in page_results:
                result = json_object(result_value)
                name = result.get("name") if result is not None else None
                if result is None or not isinstance(name, str):
                    continue
                if re.search(r"-bullseye(-slim)?\Z", name):
                    continue
                groups = [
                    group
                    for group, regex in (("alpine", alpine), ("slim", slim))
                    if regex.fullmatch(name)
                ]
                if not groups:
                    continue
                timestamp = result.get("last_updated")
                if not isinstance(timestamp, str) or not re.fullmatch(
                    r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]+)?Z",
                    timestamp,
                ):
                    raise ValueError("Invalid Docker Hub tag last_updated")
                updated = (
                    datetime.fromisoformat(timestamp[:-1])
                    .replace(tzinfo=timezone(timedelta(0)))
                    .timestamp()
                )
                if updated < cutoff:
                    for group in groups:
                        if len(selected[group]) < 3:
                            selected[group].append((name, result.get("digest")))
            if all(len(group) == 3 for group in selected.values()) or not data.get(
                "next"
            ):
                break
            page += 1

        candidates: list[tuple[str, object]] = []
        seen: set[str] = set()
        for name, digest in selected["alpine"] + selected["slim"]:
            if name not in seen:
                seen.add(name)
                candidates.append((name, digest))
        return candidates

    def scan_candidates(
        self,
    ) -> tuple[tuple[int, ...], list[tuple[str, str, tuple[int, ...]]]]:
        print(f"Scanning current base {self.baseline}", file=sys.stderr)
        baseline_counts = self.scan_image(
            self.baseline, self.temp / "baseline-trivy.json"
        )
        candidates = self.find_candidates()
        with (self.temp / "tag-candidates.tsv").open("w", encoding="utf-8") as output:
            for name, digest in candidates:
                output.write(f"{name}\t{digest or ''}\n")
        if not candidates:
            raise ValueError(f"No eligible {self.image} {self.version} tags found.")
        scanned: list[tuple[tuple[int, ...], str, str]] = []
        with (self.temp / "candidates-unsorted.tsv").open(
            "w", encoding="utf-8"
        ) as output:
            for name, digest in candidates:
                if not isinstance(digest, str) or not DIGEST_PATTERN.fullmatch(digest):
                    raise ValueError(
                        f"Missing or invalid digest for {self.repository}:{name}"
                    )
                reference = f"{self.repository}:{name}@{digest}"
                print(f"Scanning {reference}", file=sys.stderr)
                counts = self.scan_image(reference)
                output.write("\t".join(map(str, (*counts, name, digest))) + "\n")
                scanned.append((counts, name, digest))

        ranked = sorted(scanned, key=lambda candidate: (*candidate[0], candidate[1]))
        top: list[tuple[str, str, tuple[int, ...]]] = []
        seen: set[str] = set()
        for counts, name, digest in ranked:
            if digest not in seen:
                seen.add(digest)
                top.append((f"{self.repository}:{name}", digest, counts))
            if len(top) == 3:
                break
        with (self.temp / "candidates-top.tsv").open("w", encoding="utf-8") as output:
            for name, digest, counts in top:
                output.write("\t".join(map(str, (name, digest, *counts))) + "\n")
        return baseline_counts, top

    def write_comparison(
        self,
        baseline_counts: tuple[int, ...],
        candidates: list[tuple[str, str, tuple[int, ...]]],
    ) -> None:
        rows = [
            "| Image | Critical | High | Medium | Low |",
            "| --- | ---: | ---: | ---: | ---: |",
            f"| {self.baseline} (current) | {' | '.join(map(str, baseline_counts))} |",
        ]
        rows.extend(
            f"| {name}@{digest} | {' | '.join(map(str, counts))} |"
            for name, digest, counts in candidates
        )
        comparison = "\n".join(rows)
        age_policy = (
            ".NET candidate tags are not filtered by age."
            if self.image.startswith("dotnet-")
            else "Docker Hub candidate tags were last updated more than seven days ago."
        )
        self.write_summary(
            f"### {self.image} base-image comparison\n"
            + (f"{age_policy}\n" if self.image.startswith("dotnet-") else "")
            + f"{comparison}\n\n"
        )
        self.write_output(
            f"comparison<<SCAN_COMPARISON\n{comparison}\nSCAN_COMPARISON\nage_policy={age_policy}\n"
        )

    def candidate_dockerfile(self, candidate: str) -> str:
        lines = self.dockerfile.read_text(encoding="utf-8").splitlines(keepends=True)
        output: list[str] = []
        for line in lines:
            if from_image(line.split()) == self.original:
                line = line.replace(self.original, candidate, 1)
            output.append(line)
        return "".join(output)

    def try_candidates(
        self,
        baseline_counts: tuple[int, ...],
        candidates: list[tuple[str, str, tuple[int, ...]]],
    ) -> None:
        details: list[str] = []
        candidate_file = self.temp / "Dockerfile.candidate"
        for name, digest, counts in candidates:
            if counts >= baseline_counts:
                message = (
                    f"Skipped `{name}@{digest}`: vulnerability counts {counts} "
                    f"are not lower than the current base {baseline_counts} "
                    "(critical, high, medium, low; compared in order)."
                )
                print(message, flush=True)
                self.write_summary(f"{message}\n\n")
                continue
            candidate = f"{name}@{digest}"
            candidate_file.write_text(
                self.candidate_dockerfile(candidate), encoding="utf-8"
            )
            print(f"Building {candidate}", flush=True)
            command = [
                "docker",
                "build",
                "--pull",
                "--build-arg",
                "TARGET_ENVIRONMENTS=prod",
                "-f",
                str(candidate_file),
            ]
            image_tag = os.environ.get("CANDIDATE_IMAGE", "scan-image:candidate")
            if image_tag:
                command.extend(["-t", image_tag])
            command.append(str(self.context))
            result = subprocess.run(command, check=False)
            if result.returncode == 0:
                details.append(f"- {candidate}: build succeeded.")
                shutil.copyfile(
                    candidate_file,
                    os.environ.get("CANDIDATE_DOCKERFILE") or self.dockerfile,
                )
                self.write_output(
                    f"updated=true\ncandidate={candidate}\nbaseline={self.baseline}\nbuild_status=success\n"
                    "build_message=The selected candidate built successfully.\n"
                    f"build_details<<BUILD_DETAILS\n{chr(10).join(details)}\nBUILD_DETAILS\n"
                )
                self.write_summary(f"Built successfully with `{candidate}`.\n")
                return
            details.append(f"- {candidate}: build failed (exit {result.returncode}).")
            self.write_summary(
                f"Build failed with `{candidate}` (exit {result.returncode}); trying the next eligible candidate.\n"
            )

        if details:
            self.write_output(
                "updated=false\nbuild_status=failed\n"
                "build_message=All eligible builds failed; no update will be proposed.\n"
                f"build_details<<BUILD_DETAILS\n{chr(10).join(details)}\nBUILD_DETAILS\n"
            )
            self.write_summary(
                f"All {len(details)} eligible candidate builds failed; no update will be proposed.\n"
            )
        else:
            self.write_output("updated=false\n")
            self.write_summary(
                "None of the top three candidates has fewer findings than the current base image.\n"
            )

    def run(self) -> None:
        self.resolve_base()
        baseline_counts, candidates = self.scan_candidates()
        self.write_comparison(baseline_counts, candidates)
        self.try_candidates(baseline_counts, candidates)


def main() -> int:
    decode_key = sys.argv[1:] == ["--decode-app-key"]
    try:
        if decode_key:
            decode_app_key()
        else:
            BaseImageScanner().run()
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        operation = "GitHub App key decoding" if decode_key else "Base-image check"
        print(f"{operation} failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
