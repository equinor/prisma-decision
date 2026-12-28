import base64
import contextlib
import importlib.util
import io
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

SCRIPT = Path(__file__).with_name("check-base-image.py")
SPEC = importlib.util.spec_from_file_location("check_base_image", SCRIPT)
assert SPEC is not None and SPEC.loader is not None
scanner_module = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(scanner_module)


class AppKeyTests(unittest.TestCase):
    def test_decodes_and_masks_supported_pem_encodings(self):
        pem = "-----BEGIN PRIVATE KEY-----\nZmFrZS1rZXk=\n-----END PRIVATE KEY-----"
        variants = (pem, pem.replace("\n", "\r\n"), pem.replace("\n", "\\n"))
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "output"
            for value in variants:
                with self.subTest(value=value):
                    output.unlink(missing_ok=True)
                    encoded = base64.b64encode(value.encode("ascii")).decode("ascii")
                    env = {
                        "ENCODED_APP_PRIVATE_KEY": encoded,
                        "GITHUB_OUTPUT": str(output),
                        "PYTHONDONTWRITEBYTECODE": "1",
                    }
                    result = subprocess.run(
                        [sys.executable, str(SCRIPT), "--decode-app-key"],
                        env=env,
                        capture_output=True,
                        text=True,
                        check=False,
                    )
                    self.assertEqual(0, result.returncode, result.stderr)
                    self.assertEqual(
                        "private-key=" + pem.replace("\n", "\\n") + "\n",
                        output.read_text(encoding="utf-8"),
                    )
                    self.assertTrue(
                        all(
                            line.startswith("::add-mask::")
                            for line in result.stdout.splitlines()
                        )
                    )
                    self.assertIn("::add-mask::ZmFrZS1rZXk=", result.stdout)
                    self.assertNotIn(pem, result.stdout)

    def test_invalid_key_fails_without_writing_output(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "output"
            for encoded in (
                "",
                "not-base64!",
                base64.b64encode(b"not PEM").decode("ascii"),
            ):
                with self.subTest(encoded=encoded):
                    env = {
                        "ENCODED_APP_PRIVATE_KEY": encoded,
                        "GITHUB_OUTPUT": str(output),
                        "PYTHONDONTWRITEBYTECODE": "1",
                    }
                    result = subprocess.run(
                        [sys.executable, str(SCRIPT), "--decode-app-key"],
                        env=env,
                        capture_output=True,
                        text=True,
                        check=False,
                    )
                    self.assertNotEqual(0, result.returncode)
                    self.assertIn("APP_PRIVATE_KEY", result.stderr)
                    self.assertEqual("", result.stdout)
                    self.assertFalse(output.exists())


class CandidateBuildTests(unittest.TestCase):
    def test_skipped_candidates_explain_the_comparison(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            env = {
                "IMAGE": "python",
                "CONTEXT": str(root),
                "RUNNER_TEMP": str(root),
                "GITHUB_OUTPUT": str(root / "output"),
                "GITHUB_STEP_SUMMARY": str(root / "summary"),
            }
            baseline = (0, 55, 89, 70)
            candidates = [
                ("python:3.11.17-slim", "sha256:worse", (0, 69, 144, 93)),
                ("python:3.11.16-slim", "sha256:equal", baseline),
            ]
            log = io.StringIO()
            with (
                patch.dict(os.environ, env, clear=True),
                patch.object(scanner_module.subprocess, "run") as build,
                contextlib.redirect_stdout(log),
            ):
                scanner = scanner_module.BaseImageScanner()
                scanner.baseline = "python:3.11-slim@sha256:baseline"
                scanner.write_comparison(baseline, candidates)
                scanner.try_candidates(baseline, candidates)

            build.assert_not_called()
            summary = (root / "summary").read_text(encoding="utf-8")
            message = (
                "Skipped `python:3.11.17-slim@sha256:worse`: vulnerability counts "
                "(0, 69, 144, 93) are not lower than the current base (0, 55, 89, 70) "
                "(critical, high, medium, low; compared in order)."
            )
            self.assertIn(f"\n\n{message}\n", summary)
            self.assertIn(message, log.getvalue())
            self.assertIn("Skipped `python:3.11.16-slim@sha256:equal`", summary)
            self.assertIn(
                "updated=false\n", (root / "output").read_text(encoding="utf-8")
            )

    def test_failed_builds_do_not_propose_an_update(self):
        for use_candidate_file in (False, True):
            with (
                self.subTest(use_candidate_file=use_candidate_file),
                tempfile.TemporaryDirectory() as directory,
            ):
                root = Path(directory)
                dockerfile = root / "Dockerfile"
                dockerfile.write_text("FROM node:22\n", encoding="utf-8")
                proposed = root / "proposed"
                env = {
                    "IMAGE": "node",
                    "CONTEXT": str(root),
                    "RUNNER_TEMP": str(root),
                    "GITHUB_OUTPUT": str(root / "output"),
                    "GITHUB_STEP_SUMMARY": str(root / "summary"),
                }
                if use_candidate_file:
                    env["CANDIDATE_DOCKERFILE"] = str(proposed)
                else:
                    env.pop("CANDIDATE_DOCKERFILE", None)
                with (
                    patch.dict(os.environ, env, clear=True),
                    patch.object(
                        scanner_module.subprocess,
                        "run",
                        side_effect=[
                            subprocess.CompletedProcess([], 1),
                            subprocess.CompletedProcess([], 2),
                        ],
                    ),
                ):
                    scanner = scanner_module.BaseImageScanner()
                    scanner.original = "node:22"
                    scanner.baseline = "node:22@sha256:baseline"
                    scanner.try_candidates(
                        (2, 0, 0, 0),
                        [
                            ("node:22.1", "sha256:first", (0, 0, 0, 0)),
                            ("node:22.2", "sha256:second", (1, 0, 0, 0)),
                            ("node:22.3", "sha256:worse", (2, 1, 0, 0)),
                        ],
                    )

                output = (root / "output").read_text(encoding="utf-8")
                summary = (root / "summary").read_text(encoding="utf-8")
                self.assertIn("updated=false\n", output)
                self.assertIn("build_status=failed\n", output)
                self.assertIn("build failed (exit 1)", output)
                self.assertIn("build failed (exit 2)", output)
                self.assertNotIn("\ncandidate=", output)
                self.assertIn("no update will be proposed", summary)
                self.assertIn("Skipped `node:22.3@sha256:worse`", summary)
                self.assertEqual(
                    "FROM node:22\n", dockerfile.read_text(encoding="utf-8")
                )
                self.assertFalse(proposed.exists())

    def test_successful_retry_still_proposes_the_built_candidate(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            dockerfile = root / "Dockerfile"
            dockerfile.write_text("FROM node:22\n", encoding="utf-8")
            env = {
                "IMAGE": "node",
                "CONTEXT": str(root),
                "RUNNER_TEMP": str(root),
                "GITHUB_OUTPUT": str(root / "output"),
                "GITHUB_STEP_SUMMARY": str(root / "summary"),
            }
            with (
                patch.dict(os.environ, env, clear=True),
                patch.object(
                    scanner_module.subprocess,
                    "run",
                    side_effect=[
                        subprocess.CompletedProcess([], 1),
                        subprocess.CompletedProcess([], 0),
                    ],
                ),
            ):
                scanner = scanner_module.BaseImageScanner()
                scanner.original = "node:22"
                scanner.baseline = "node:22@sha256:baseline"
                scanner.try_candidates(
                    (2, 0, 0, 0),
                    [
                        ("node:22.1", "sha256:first", (0, 0, 0, 0)),
                        ("node:22.2", "sha256:second", (1, 0, 0, 0)),
                    ],
                )

            output = (root / "output").read_text(encoding="utf-8")
            self.assertIn("updated=true\n", output)
            self.assertIn("candidate=node:22.2@sha256:second\n", output)
            self.assertIn("build_status=success\n", output)
            self.assertIn("build failed (exit 1)", output)
            self.assertEqual(
                "FROM node:22.2@sha256:second\n",
                dockerfile.read_text(encoding="utf-8"),
            )


if __name__ == "__main__":
    unittest.main()
