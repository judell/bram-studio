"""Save a copy of an export into ~/Downloads (download-saves-a-copy).

The pages' Download links (Final video's Download video, the final
transcript's Markdown) were plain links to ?download=1 in a new window. In
Bram's app window that new window is never opened: the click reaches neither
the browser's downloads nor this server. So the page asks the server instead
(POST /exports/save), and the server, which runs on the same Mac, copies the
file itself and shows it in Finder.

Its own module so tests can import it: serve_media.py can't be imported by a
test (it picks a port and opens the project at import).
"""
import os
import shutil
import urllib.parse

# STUDIO_DOWNLOADS: somewhere else (an end-to-end test).
DOWNLOADS = os.environ.get("STUDIO_DOWNLOADS") or os.path.expanduser("~/Downloads")


def export_file(root, url):
    """The file under root/exports/ that url (as the pages serve it, e.g.
    http://127.0.0.1:8765/exports/finals/x-v2.mp4) names, or None: anything
    outside exports/, a dot-file, a folder or a missing file."""
    path = urllib.parse.unquote(urllib.parse.urlparse(str(url or "")).path)
    if not path.startswith("/exports/"):
        return None
    rel = path[len("/"):]
    if any(part.startswith(".") or part == "" for part in rel.split("/")):
        return None
    exports = os.path.realpath(os.path.join(root, "exports"))
    full = os.path.realpath(os.path.join(root, rel))
    if not full.startswith(exports + os.sep) or not os.path.isfile(full):
        return None
    return full


def save_copy(src, folder=DOWNLOADS):
    """Copy src into folder, never over a file already there: name.mp4, then
    name (2).mp4, name (3).mp4... Returns the copy's path."""
    os.makedirs(folder, exist_ok=True)
    name = os.path.basename(src)
    stem, ext = os.path.splitext(name)
    dest, n = os.path.join(folder, name), 1
    while os.path.exists(dest):
        n += 1
        dest = os.path.join(folder, f"{stem} ({n}){ext}")
    shutil.copy2(src, dest)
    return dest
