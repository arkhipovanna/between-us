#!/usr/bin/env python3
"""Собирает web/* в один файл between-us.html (шрифты и библиотеки вшиты, интернет не нужен)."""
import base64
from pathlib import Path

WEB = Path(__file__).resolve().parent
OUT = WEB.parent / "between-us.html"


def font_face(file: str, unicode_range: str) -> str:
    b64 = base64.b64encode((WEB / "fonts" / file).read_bytes()).decode()
    return ("@font-face{font-family:'Inter Tight';font-style:normal;font-weight:400 900;font-display:block;"
            f"src:url(data:font/woff2;base64,{b64}) format('woff2');unicode-range:{unicode_range}}}")


def main():
    fonts = (font_face("inter-cyr.woff2", "U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116")
             + font_face("inter-lat.woff2", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,"
                         "U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"))
    parts = {
        "FONT_CSS": fonts,
        "CSS": (WEB / "style.css").read_text(encoding="utf-8"),
        "VENDOR": (WEB / "vendor" / "html-to-image.js").read_text(encoding="utf-8"),
        "REPORT": (WEB / "report.js").read_text(encoding="utf-8"),
        "APP": (WEB / "app.js").read_text(encoding="utf-8"),
    }
    html = (WEB / "template.html").read_text(encoding="utf-8")
    for key, value in parts.items():
        assert "</script" not in value.lower() or key in ("FONT_CSS", "CSS"), key
        html = html.replace("{{" + key + "}}", value)
    OUT.write_text(html, encoding="utf-8")
    print(f"{OUT} — {OUT.stat().st_size // 1024} КБ")


if __name__ == "__main__":
    main()
