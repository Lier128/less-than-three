import base64
import mimetypes
import re
import subprocess
from pathlib import Path
import markdown

ROOT = Path(__file__).resolve().parent.parent
SUBMISSION_DIR = ROOT / "submission"
MD_PATH = SUBMISSION_DIR / "LessThanThree-项目说明文档.md"
HTML_TMP = SUBMISSION_DIR / "_doc_print.html"
PDF_PATH = SUBMISSION_DIR / "LessThanThree-项目说明文档.pdf"
CHROME = Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe")


def inline_local_images(html_text: str, base_dir: Path) -> str:
    def repl(match: re.Match) -> str:
        prefix, src, suffix = match.group(1), match.group(2), match.group(3)
        if src.startswith(("http://", "https://", "data:")):
            return match.group(0)
        img_path = (base_dir / src).resolve()
        if not img_path.exists():
            return match.group(0)
        mime, _ = mimetypes.guess_type(str(img_path))
        mime = mime or "image/png"
        b64 = base64.b64encode(img_path.read_bytes()).decode("ascii")
        return f'{prefix}data:{mime};base64,{b64}{suffix}'

    return re.sub(r'(<img[^>]+src=")([^"]+)(")', repl, html_text)


def add_nowrap_classes(html_text: str) -> str:
    """Prevent short ID/status/header cells from awkwardly wrapping character-by-character."""
    short_cell_pat = re.compile(
        r"<td([^>]*)>\s*(REQ-\d+|P[01]|已验收|\d+|3–5 分钟|8–12 分钟|18–25 分钟)\s*</td>"
    )
    html_text = short_cell_pat.sub(r'<td\1 class="nowrap-cell">\2</td>', html_text)
    html_text = re.sub(
        r"<th([^>]*)>([^<]{1,8})</th>",
        r'<th\1 class="nowrap-cell">\2</th>',
        html_text,
    )
    return html_text


def build_pdf() -> None:
    if not MD_PATH.exists():
        raise FileNotFoundError(f"Markdown not found: {MD_PATH}")
    if not CHROME.exists():
        raise FileNotFoundError(f"Chrome not found: {CHROME}")

    md_raw = MD_PATH.read_text(encoding="utf-8")
    body_html = markdown.markdown(
        md_raw,
        extensions=["tables", "fenced_code", "toc", "sane_lists"],
    )
    body_html = inline_local_images(body_html, MD_PATH.parent)
    body_html = add_nowrap_classes(body_html)

    full_html = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>Less Than Three (&lt;3) · 小于三 — 项目说明与需求规格文档</title>
<style>
  @page {{
    size: A4 portrait;
    margin: 16mm 16mm 17mm 16mm;
    @bottom-center {{
      content: counter(page) " / " counter(pages);
      font-family: "Segoe UI", "Microsoft YaHei UI", sans-serif;
      font-size: 8.5pt;
      color: #6e7781;
    }}
  }}

  * {{
    box-sizing: border-box;
  }}

  body {{
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei UI", "PingFang SC", sans-serif;
    font-size: 9.5pt;
    line-height: 1.58;
    color: #1f2328;
    background: #ffffff;
    margin: 0;
    padding: 0;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }}

  h1 {{
    font-size: 17.5pt;
    font-weight: 700;
    color: #111827;
    margin: 0 0 7pt 0;
    padding-bottom: 5pt;
    border-bottom: 1.5pt solid #1f2328;
    letter-spacing: -0.2pt;
  }}

  h2 {{
    font-size: 12.6pt;
    font-weight: 700;
    color: #111827;
    margin: 14pt 0 6pt 0;
    padding-bottom: 3pt;
    border-bottom: 0.75pt solid #d0d7de;
    page-break-after: avoid;
    break-after: avoid;
  }}

  h3 {{
    font-size: 10.3pt;
    font-weight: 700;
    color: #1f2328;
    margin: 10pt 0 4.5pt 0;
    page-break-after: avoid;
    break-after: avoid;
  }}

  p {{
    margin: 0 0 6pt 0;
    text-align: left;
    orphans: 3;
    widows: 3;
  }}

  blockquote {{
    margin: 5pt 0 8pt 0;
    padding: 5.5pt 9.5pt;
    border-left: 3pt solid #374151;
    background: #f6f8fa;
    color: #374151;
    font-size: 9.1pt;
  }}

  blockquote p:last-child {{
    margin-bottom: 0;
  }}

  hr {{
    border: 0;
    border-top: 0.75pt solid #d8dee4;
    margin: 9pt 0;
  }}

  a {{
    color: #0969da;
    text-decoration: none;
    word-break: break-all;
  }}

  ul, ol {{
    margin: 0 0 6.5pt 0;
    padding-left: 16pt;
  }}

  li {{
    margin-bottom: 2.8pt;
  }}

  code {{
    font-family: "Cascadia Code", "Consolas", "SFMono-Regular", monospace;
    font-size: 8.4pt;
    background: #f3f4f6;
    padding: 0.6pt 3pt;
    border-radius: 3pt;
    color: #1f2328;
  }}

  pre {{
    background: #f6f8fa;
    border: 0.6pt solid #d0d7de;
    border-radius: 4pt;
    padding: 7.5pt 9.5pt;
    margin: 5.5pt 0 8.5pt 0;
    overflow-x: hidden;
    white-space: pre-wrap;
    word-break: break-word;
    page-break-inside: avoid;
    break-inside: avoid;
  }}

  pre code {{
    font-family: "Cascadia Mono", "Consolas", "NSimSun", "Microsoft YaHei UI", monospace;
    background: transparent;
    padding: 0;
    font-size: 7.75pt;
    line-height: 1.36;
  }}

  table {{
    width: 100%;
    border-collapse: collapse;
    margin: 6pt 0 9.5pt 0;
    font-size: 8.55pt;
    line-height: 1.45;
  }}

  thead {{
    display: table-header-group;
  }}

  tr {{
    page-break-inside: avoid;
    break-inside: avoid;
  }}

  th, td {{
    border: 0.6pt solid #d0d7de;
    padding: 4pt 6pt;
    text-align: left;
    vertical-align: top;
  }}

  th {{
    background: #f6f8fa;
    font-weight: 700;
    color: #111827;
  }}

  .nowrap-cell {{
    white-space: nowrap;
  }}

  img {{
    display: block;
    max-width: 80%;
    height: auto;
    margin: 6pt auto 7pt auto;
    border: 0.6pt solid #d0d7de;
    border-radius: 4pt;
    page-break-inside: avoid;
    break-inside: avoid;
  }}

  /* Keep Table of Contents compact in 2 columns so it fits cleanly on Page 1 */
  h2 + ul {{
    columns: 2;
    column-gap: 16pt;
    font-size: 8.8pt;
    line-height: 1.45;
    margin-bottom: 4pt;
  }}

  h2 + ul li {{
    break-inside: avoid;
    margin-bottom: 2pt;
  }}
</style>
</head>
<body>
{body_html}
</body>
</html>
"""
    HTML_TMP.write_text(full_html, encoding="utf-8")

    cmd = [
        str(CHROME),
        "--headless=new",
        "--disable-extensions",
        "--disable-gpu",
        "--log-level=3",
        "--no-pdf-header-footer",
        f"--print-to-pdf={PDF_PATH}",
        HTML_TMP.as_uri(),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=45)
    if res.returncode != 0 or not PDF_PATH.exists():
        raise RuntimeError(f"PDF export failed (rc={res.returncode}): {res.stderr}")
    HTML_TMP.unlink(missing_ok=True)
    size_kb = PDF_PATH.stat().st_size / 1024.0
    print(f"PDF generated: {PDF_PATH} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    build_pdf()
