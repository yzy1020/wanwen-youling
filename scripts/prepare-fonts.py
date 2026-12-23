"""Build licensed local fonts for the current UI; never runs in the browser."""
from pathlib import Path
from urllib.request import urlopen
from urllib.parse import quote
import hashlib
import json

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "output" / "font-sources"
DESTINATION = ROOT / "dist" / "assets" / "fonts"
SOURCE.mkdir(parents=True, exist_ok=True)
DESTINATION.mkdir(parents=True, exist_ok=True)
characters = set(chr(i) for i in range(32, 127))
for path in [ROOT / "dist" / "app.js", ROOT / "dist" / "index.html", ROOT / "dist" / "styles.css", *sorted((ROOT / "dist" / "data").glob("*.json"))]:
    characters.update(path.read_text(encoding="utf-8"))
characters.update("万纹有灵民族纹样数字探索馆观察拼合了解创作→←↗↶↷＋−·，。；：！？（）/0123456789")
records = []
for directory, filename, output in [
    ("notosanssc", "NotoSansSC[wght].ttf", "noto-sans-sc-ui.woff"),
    ("notoserifsc", "NotoSerifSC[wght].ttf", "noto-serif-sc-ui.woff"),
]:
    base = "https://raw.githubusercontent.com/google/fonts/main/ofl/" + directory + "/"
    target = SOURCE / filename
    if not target.exists():
        with urlopen(base + quote(filename), timeout=45) as response:
            target.write_bytes(response.read())
    with urlopen(base + "OFL.txt", timeout=30) as response:
        (DESTINATION / (directory + "-OFL.txt")).write_bytes(response.read())
    font = TTFont(target)
    options = subset.Options()
    options.flavor = "woff"
    options.name_IDs = ["*"]
    options.name_legacy = True
    options.name_languages = ["*"]
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=[ord(c) for c in characters])
    subsetter.subset(font)
    font.flavor = "woff"
    destination = DESTINATION / output
    font.save(destination)
    records.append({"file": output, "source": base + quote(filename), "source_sha256": hashlib.sha256(target.read_bytes()).hexdigest(), "sha256": hashlib.sha256(destination.read_bytes()).hexdigest(), "bytes": destination.stat().st_size, "codepoints": len(font.getBestCmap())})
(DESTINATION / "font-records.json").write_text(json.dumps({"license": "SIL Open Font License 1.1", "subset": "Current interface, content data, ASCII and navigation symbols; other characters use the system fallback", "fonts": records}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(json.dumps(records, ensure_ascii=False))
