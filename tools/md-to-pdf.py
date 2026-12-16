"""Prints a Markdown document to an A4 PDF in the Loom brand (the same look as the write-up).

Usage: python3 tools/md-to-pdf.py <input.md> <output.pdf>   (needs the markdown package and Google Chrome)
"""
import pathlib
import re
import subprocess
import sys
import tempfile

import markdown

ROOT = pathlib.Path(__file__).resolve().parent.parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
src, out = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2]).resolve()

text = src.read_text()
title = text.splitlines()[0].lstrip("# ").strip()
lines = text.splitlines()[1:]
# Markdown needs a blank line before a list; the repo's docs often start a list right under a sentence.
fixed = []
for i, line in enumerate(lines):
    is_item = re.match(r"^\s*(- |\d+\. )", line)
    prev = fixed[-1] if fixed else ""
    if is_item and prev.strip() and not re.match(r"^\s*(- |\d+\. )", prev) and not prev.lstrip().startswith("|"):
        fixed.append("")
    fixed.append(line)
body = markdown.markdown("\n".join(fixed), extensions=["tables"])
body = re.sub(r"<code>([^<]+)</code>", r'<span class="path">\1</span>', body)
assets = (ROOT / "commercial" / "assets").as_uri()

page = f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{title}</title><style>
  @font-face {{ font-family: "Sora"; src: url("{assets}/sora-latin.woff2") format("woff2"); font-weight: 100 800; }}
  @page {{ size: A4; margin: 13mm 14mm; }}
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; color: #16123a; font: 9.4pt/1.42 ui-sans-serif, -apple-system, "Helvetica Neue", Arial, sans-serif; }}
  header {{ display: flex; align-items: center; gap: 12px; border-bottom: 2px solid #5b47fb; padding-bottom: 7px; margin-bottom: 8px; }}
  header img {{ height: 22px; }}
  h1 {{ font: 700 14pt/1.15 "Sora", sans-serif; margin: 0; }}
  h2 {{ font: 700 10.8pt/1.2 "Sora", sans-serif; color: #5b47fb; margin: 12px 0 4px; break-after: avoid; }}
  h3 {{ font: 700 9.8pt/1.2 "Sora", sans-serif; margin: 10px 0 3px; }}
  p {{ margin: 0 0 5px; }} ul, ol {{ margin: 0 0 6px; padding-left: 16px; }} li {{ margin: 0 0 2px; }}
  a {{ color: #5b47fb; text-decoration: none; }}
  .path {{ font-family: ui-monospace, Menlo, monospace; font-size: 8.4pt; }}
  table {{ width: 100%; border-collapse: collapse; margin: 4px 0 8px; font-size: 8.2pt; break-inside: avoid; }}
  th, td {{ text-align: left; padding: 3px 5px; border-bottom: 1px solid #e5e2f4; vertical-align: top; }}
  th {{ color: #5c5873; font-weight: 600; }}
</style></head><body>
<header><img src="{assets}/logo.svg" alt="Fitloom"><h1>{title}</h1></header>
{body}
</body></html>"""

with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False) as f:
    f.write(page)
subprocess.run(
    [CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", "--virtual-time-budget=3000", f"--print-to-pdf={out}", pathlib.Path(f.name).as_uri()],
    check=True, capture_output=True, timeout=90,
)
print(f"Wrote {out}")
