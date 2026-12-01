"""Build the shareable page from index.html.

The claude.ai Artifact publisher wraps a page in its own <!doctype>/<html>/<head>/<body>
skeleton, so this script strips those tags and writes dist/laygend.html. Nothing else
changes: the page is the same single-file tool. Usage: python3 tools/build-artifact.py
"""
import pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
src = (root / "index.html").read_text(encoding="utf-8")
out = src
out = re.sub(r"^<!doctype html>\s*", "", out, flags=re.I)
out = re.sub(r"<html[^>]*>\s*", "", out, count=1)
out = re.sub(r"<head>\s*", "", out, count=1)
out = re.sub(r'<meta charset="utf-8">\s*', "", out, count=1)
out = re.sub(r'<meta name="viewport"[^>]*>\s*', "", out, count=1)
out = out.replace("</head>\n<body>\n", "", 1)
out = re.sub(r"\s*</body>\s*</html>\s*$", "\n", out)
dist = root / "dist"
dist.mkdir(exist_ok=True)
(dist / "laygend.html").write_text(out, encoding="utf-8")
print("wrote", dist / "laygend.html", len(out), "bytes")
