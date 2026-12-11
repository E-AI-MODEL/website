"""A release bundle can contain only explicitly public, immutable source files."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import ngbse_publication as pub


class PublicationTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.repo = self.root / "repo"
        self.repo.mkdir()
        self.git("init", "-b", "main")
        self.git("config", "user.email", "test@example.invalid")
        self.git("config", "user.name", "Publication Test")
        (self.repo / "ngbse").mkdir()
        self.html = self.repo / "ngbse" / "index.html"
        self.html.write_text("<html><title>NGBSE public preview</title></html>\n", encoding="utf-8")
        (self.repo / "unrelated.txt").write_text("Not a publication file", encoding="utf-8")
        self.commit = self.save("public")
        self.provenance = pub.identity("a"*40, self.commit, "11", "1")
        self.package = self.root / "package"

    def git(self, *args):
        return subprocess.check_output(["git", "-C", str(self.repo), *args], stderr=subprocess.DEVNULL, text=True).strip()

    def save(self, message):
        self.git("add", ".")
        self.git("commit", "-m", message)
        return self.git("rev-parse", "HEAD")

    def test_prepare_and_verify_actual_git_blob(self):
        expected = self.html.read_bytes()
        pub.prepare(self.repo, self.package, self.provenance)
        self.assertEqual(pub.verify(self.repo, self.package, self.provenance), {"ngbse/index.html": expected})
        self.assertEqual(set(pub.package_files(self.package)), {"manifest.json", "ngbse/index.html"})
        manifest = json.loads((self.package / "manifest.json").read_text())
        self.assertEqual(manifest["files"]["ngbse/index.html"]["sha256"], pub.sha(expected))
        self.assertEqual(manifest["publication_commit"], self.commit)
        self.assertFalse((self.package / "unrelated.txt").exists())

    def test_new_unapproved_source_file_rejected(self):
        (self.repo / "ngbse" / "private.sqlite").write_bytes(b"fixture only")
        commit = self.save("extra file")
        with self.assertRaises(ValueError):
            pub.read_source(self.repo, commit)

    def test_symlink_blob_rejected(self):
        self.html.unlink()
        self.html.symlink_to("../unrelated.txt")
        commit = self.save("symbolic link")
        with self.assertRaises(ValueError):
            pub.read_source(self.repo, commit)

    def test_oversized_source_rejected(self):
        self.html.write_bytes(b"x" * (pub.MAX_BYTES + 1))
        commit = self.save("large")
        with self.assertRaises(ValueError):
            pub.read_source(self.repo, commit)

    def test_untracked_source_changes_do_not_change_package(self):
        expected = self.html.read_bytes()
        self.html.write_text("uncommitted change")
        pub.prepare(self.repo, self.package, self.provenance)
        self.assertEqual((self.package / "ngbse" / "index.html").read_bytes(), expected)

    def test_changed_bytes_and_forged_manifest_rejected(self):
        pub.prepare(self.repo, self.package, self.provenance)
        raw = b"<html>Substituted page</html>"
        (self.package / "ngbse" / "index.html").write_bytes(raw)
        (self.package / "manifest.json").write_text(json.dumps(pub.manifest_for({"ngbse/index.html": raw}, self.provenance)))
        with self.assertRaises(ValueError):
            pub.verify(self.repo, self.package, self.provenance)

    def test_artifact_extra_file_rejected(self):
        pub.prepare(self.repo, self.package, self.provenance)
        (self.package / "ngbse" / "extra.json").write_text("{}")
        with self.assertRaises(ValueError):
            pub.verify(self.repo, self.package, self.provenance)

    def test_wrong_run_attempt_or_website_commit_rejected(self):
        pub.prepare(self.repo, self.package, self.provenance)
        for override in ({"attempt": "2"}, {"website_commit": "b"*40}):
            with self.assertRaises(ValueError):
                pub.verify(self.repo, self.package, {**self.provenance, **override})

    def test_strict_ref_and_stale_release(self):
        self.git("branch", "publication/ngbse", self.commit)
        self.git("remote", "add", "origin", str(self.repo))
        pub.current_ref(self.repo, pub.PUBLIC_REF, self.commit)
        with self.assertRaises(ValueError):
            pub.current_ref(self.repo, pub.PUBLIC_REF, "f"*40)
        with self.assertRaises(ValueError):
            pub.current_ref(self.repo, "refs/heads/other", self.commit)

    def test_commit_id_requires_exact_hex(self):
        for value in ("main", "--all", "HEAD~1", "a"*39, "g"*40):
            with self.assertRaises(ValueError):
                pub.read_source(self.repo, value)


if __name__ == "__main__":
    unittest.main()
