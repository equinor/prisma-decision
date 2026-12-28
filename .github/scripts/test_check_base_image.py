import importlib.util
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

SCRIPT = Path(__file__).with_name("check-base-image.py")
SPEC = importlib.util.spec_from_file_location("check_base_image", SCRIPT)
assert SPEC is not None and SPEC.loader is not None
scanner_module = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(scanner_module)


class CandidateBuildTests(unittest.TestCase):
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
