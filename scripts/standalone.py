"""Bundle the calculator as a single offline HTML file using the standard library."""
from base64 import b64encode
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "dist" / "nahida-calculator.html"


def data_url(path):
    mime = {".webp": "image/webp", ".svg": "image/svg+xml"}[path.suffix]
    return "data:" + mime + ";base64," + b64encode(path.read_bytes()).decode("ascii")


def bundle():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    scripts = []

    def script(match):
        path = ROOT / match.group(1).partition("?")[0]
        source = path.read_text(encoding="utf-8").replace("</script", r"<\/script")
        scripts.append("<script>\n" + source + "\n</script>")
        return ""

    def stylesheet(match):
        path = ROOT / match.group(1).partition("?")[0]
        css = path.read_text(encoding="utf-8")
        css = re.sub(r'url\("([^"]+)"\)', lambda url: 'url("' + data_url(path.parent / url.group(1)) + '")', css)
        return "<style>\n" + css + "\n</style>"

    # Inline scripts execute immediately, so move them after the DOM in original order.
    html = re.sub(r'  <script defer src="([^"]+)"></script>\n', script, html)
    html = re.sub(r'(src|href)="(assets/[^"]+)"',
                  lambda m: m.group(1) + '="' + data_url(ROOT / m.group(2)) + '"', html)
    html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', stylesheet, html)
    if not scripts or '<script defer src=' in html or '<link rel="stylesheet"' in html:
        raise ValueError("Unrecognized index.html layout")
    return html.replace("</body>", "\n".join(scripts) + "\n</body>")


if __name__ == "__main__":
    payload = bundle()
    OUTPUT.parent.mkdir(exist_ok=True)
    tmp = OUTPUT.with_suffix(".tmp")
    tmp.write_text(payload, encoding="utf-8")
    tmp.replace(OUTPUT)
    print(f"{OUTPUT}  ({OUTPUT.stat().st_size:,} bytes)")
