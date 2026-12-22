"""Makes the test PDFs. Needs Pillow and Chromium (with Playwright's path)."""
import html, pathlib, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFilter, ImageFont

here = pathlib.Path(__file__).parent
font = (here / "../fonts/NotoSansBengali-Regular.ttf").resolve()
chromium = sys.argv[1] if len(sys.argv) > 1 else "/opt/pw-browsers/chromium"
bengali = (here / "bengali.txt").read_text().strip()
english = "The quick brown fox jumps over the lazy dog. 0123456789"
style = f"""<meta charset=utf-8><style>@font-face{{font-family:B;src:url({font.as_uri()})}}
body{{font:16pt/1.7 B,sans-serif;margin:0}}div{{break-after:page}}p{{margin:0}}</style>"""


def print_pdf(name, body):
    with tempfile.TemporaryDirectory() as tmp:
        page = pathlib.Path(tmp, "page.html")
        page.write_text(style + body)
        subprocess.run([chromium, "--headless", "--no-sandbox", "--no-pdf-header-footer", "--allow-file-access-from-files",
                        f"--user-data-dir={tmp}/profile", f"--print-to-pdf={here / name}", page.as_uri()],
                       check=True, capture_output=True, timeout=60)


print_pdf("mixed.pdf", f"<p>{english}</p>" + "".join(f"<p>{html.escape(line)}</p>" for line in bengali.split("\n")))
print_pdf("long.pdf", "".join(f"<div><p>Page {n}</p><p>{english}</p><p>আমি বাংলায় গান গাই।</p></div>" for n in range(1, 501)))

# A "scan": a picture of text, slightly turned and blurred, with no text layer.
scan = Image.new("L", (1240, 1754), 245)
draw = ImageDraw.Draw(scan)
face = ImageFont.truetype(str(font), 40, layout_engine=ImageFont.Layout.RAQM)
for i, line in enumerate(bengali.split("\n")):
    draw.text((110, 140 + i * 90), line, fill=30, font=face)
scan.rotate(0.6, fillcolor=245).filter(ImageFilter.GaussianBlur(0.7)).save(here / "scan.pdf", resolution=150, quality=70)

good = (here / "mixed.pdf").read_bytes()
(here / "damaged.pdf").write_bytes(good[: len(good) // 2])
(here / "not-a-pdf.pdf").write_bytes(b"This is not a PDF.\n" * 20)
