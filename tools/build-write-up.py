"""Builds the printable write-up from docs/WRITE-UP.md: docs/write-up.html, then docs/write-up.pdf.

The Markdown file is the one source; this script only lays it out on A4 in the Loom brand.
Usage: python3 tools/build-write-up.py   (needs the markdown package and Google Chrome)
"""
import pathlib
import re
import subprocess

import markdown

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "docs" / "WRITE-UP.md"
HTML = ROOT / "docs" / "write-up.html"
PDF = ROOT / "docs" / "write-up.pdf"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

text = SRC.read_text()
title = text.splitlines()[0].lstrip("# ").strip()
body = markdown.markdown("\n".join(text.splitlines()[1:]), extensions=["tables"])
body = body.replace("<h2>Sources</h2>", '<h2 id="sources">Sources</h2>')
# Repo paths read as plain names in print; links stay clickable in the PDF.
body = re.sub(r"<code>([^<]+)</code>", r'<span class="path">\1</span>', body)
body = re.sub(r"(https://[^\s<)]+)", r'<a href="\1">\1</a>', body)
body = body.replace("<p><strong>Customer conversations.</strong> TODO_VALIDATE", '<p class="todo"><strong>Customer conversations.</strong> TODO_VALIDATE')

page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>{title}</title>
<style>
  @font-face {{ font-family: "Sora"; src: url("../commercial/assets/sora-latin.woff2") format("woff2"); font-weight: 100 800; }}
  @page {{ size: A4; margin: 12mm 15mm 11mm; }}
  :root {{ --ink: #16123a; --muted: #5c5873; --line: #e5e2f4; --violet: #5b47fb; --wash: #f4f2ff; }}
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; color: var(--ink); font: 9.2pt/1.37 ui-sans-serif, -apple-system, "Helvetica Neue", Arial, sans-serif; }}
  header {{ display: flex; align-items: center; gap: 12px; border-bottom: 2px solid var(--violet); padding-bottom: 7px; margin-bottom: 6px; }}
  header img {{ height: 22px; }}
  h1 {{ font: 700 13.2pt/1.15 "Sora", sans-serif; letter-spacing: -0.02em; margin: 0; }}
  h2 {{ font: 700 10.4pt/1.2 "Sora", sans-serif; color: var(--violet); margin: 7px 0 2px; break-after: avoid; }}
  ol {{ columns: 2; column-gap: 18px; }}
  h2#sources + p, p.src {{ font-size: 8pt; color: var(--muted); margin-top: 6px; }}
  p {{ margin: 0 0 4px; }}
  ul, ol {{ margin: 0 0 4px; padding-left: 16px; }}
  li {{ margin: 0 0 1px; }}
  strong {{ font-weight: 650; }}
  a {{ color: var(--violet); text-decoration: none; }}
  .path {{ font-family: ui-monospace, Menlo, monospace; font-size: 8.4pt; }}
  table {{ width: 100%; border-collapse: collapse; margin: 4px 0 6px; font-size: 8.5pt; break-inside: avoid; }}
  th, td {{ text-align: left; padding: 2.5px 6px; border-bottom: 1px solid var(--line); vertical-align: top; }}
  th {{ color: var(--muted); font-weight: 600; }}
  td:last-child {{ white-space: nowrap; font-weight: 600; }}
  .todo {{ background: #fff4d6; border: 1px dashed #c77700; padding: 4px 7px; border-radius: 6px; }}
  body > p:first-of-type {{ color: var(--muted); font-size: 8.6pt; }}
</style></head>
<body>
<header><img src="../commercial/assets/logo.svg" alt="Fitloom"><h1>{title}</h1></header>
{body}
</body></html>
"""
HTML.write_text(page)
subprocess.run(
    [CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", "--virtual-time-budget=3000", f"--print-to-pdf={PDF}", HTML.as_uri()],
    check=True,
    capture_output=True,
    timeout=90,
)
print(f"Wrote {HTML.relative_to(ROOT)} and {PDF.relative_to(ROOT)}")
