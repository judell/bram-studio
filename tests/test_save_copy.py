"""Saving a copy of an export into Downloads (download-saves-a-copy).

    python3 -m unittest tests/test_save_copy.py
"""
import os
import sys
import tempfile
import unittest

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, REPO)

from save_copy import export_file, save_copy  # noqa: E402

URL = "http://127.0.0.1:8765"


def write(path, data=b"x"):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(data)
    return path


class ExportFile(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = self.tmp.name
        self.take = write(os.path.join(self.root, "exports", "20261213-takes.mp4"))
        self.final = write(os.path.join(self.root, "exports", "finals", "my show-v2.mp4"))
        write(os.path.join(self.root, "secret.db"))
        write(os.path.join(self.root, "exports", ".x.mp4.json"))

    def tearDown(self):
        self.tmp.cleanup()

    def test_an_export_and_a_final_by_url(self):
        self.assertEqual(export_file(self.root, URL + "/exports/20261213-takes.mp4"),
                         os.path.realpath(self.take))
        self.assertEqual(export_file(self.root, URL + "/exports/finals/my%20show-v2.mp4"),
                         os.path.realpath(self.final))

    def test_a_query_is_ignored(self):
        self.assertEqual(export_file(self.root, URL + "/exports/20261213-takes.mp4?download=1"),
                         os.path.realpath(self.take))

    def test_refuses_anything_else(self):
        for url in (URL + "/secret.db", URL + "/exports/../secret.db",
                    URL + "/exports/%2e%2e/secret.db", URL + "/exports/.x.mp4.json",
                    URL + "/exports/finals", URL + "/exports/missing.mp4", "", None):
            self.assertIsNone(export_file(self.root, url), url)


class SaveCopy(unittest.TestCase):
    def test_never_over_a_file_already_there(self):
        with tempfile.TemporaryDirectory() as tmp:
            src = write(os.path.join(tmp, "src", "clip.mp4"), b"new")
            downloads = os.path.join(tmp, "Downloads")
            write(os.path.join(downloads, "clip.mp4"), b"old")
            first = save_copy(src, downloads)
            second = save_copy(src, downloads)
            self.assertEqual(os.path.basename(first), "clip (2).mp4")
            self.assertEqual(os.path.basename(second), "clip (3).mp4")
            with open(os.path.join(downloads, "clip.mp4"), "rb") as f:
                self.assertEqual(f.read(), b"old")
            with open(first, "rb") as f:
                self.assertEqual(f.read(), b"new")

    def test_makes_the_folder(self):
        with tempfile.TemporaryDirectory() as tmp:
            src = write(os.path.join(tmp, "clip.mp4"))
            dest = save_copy(src, os.path.join(tmp, "nowhere", "yet"))
            self.assertTrue(os.path.isfile(dest))


if __name__ == "__main__":
    unittest.main()
