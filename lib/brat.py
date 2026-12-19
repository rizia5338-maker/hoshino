import sys
import json
from PIL import Image, ImageDraw, ImageFont, ImageFilter

data = json.load(sys.stdin)
font_path = data["font"]
out = data["out"]
words = data["words"]

SIZE = 512
PAD = 28
MAXW = SIZE - 2 * PAD
MAXH = SIZE - 2 * PAD
UKURAN = [180, 150, 125, 105, 88, 74, 62, 52, 44, 36, 30, 26]


def runs_of(word):
    res = []
    for tk in word:
        if tk["t"] == "c":
            if res and res[-1][0] == "t":
                res[-1] = ("t", res[-1][1] + tk["v"])
            else:
                res.append(("t", tk["v"]))
        else:
            res.append(("e", tk["f"]))
    return res


def lebar(runs, font, size):
    w = 0
    for k, v in runs:
        w += font.getlength(v) if k == "t" else size * 1.05
    return w


def susun(size):
    font = ImageFont.truetype(font_path, size)
    spasi = font.getlength(" ")
    baris = []
    cur = []
    curw = 0
    for word in words:
        r = runs_of(word)
        w = lebar(r, font, size)
        if w > MAXW:
            return None, font
        tambah = w if not cur else spasi + w
        if cur and curw + tambah > MAXW:
            baris.append(cur)
            cur = []
            curw = 0
            tambah = w
        if cur:
            cur.append(("t", " "))
        cur.extend(r)
        curw += tambah
    if cur:
        baris.append(cur)
    return baris, font


pilihan = None
for size in UKURAN:
    baris, font = susun(size)
    if baris and len(baris) * int(size * 1.15) <= MAXH:
        pilihan = (size, baris, font)
        break
if pilihan is None:
    size = UKURAN[-1]
    baris, font = susun(size)
    pilihan = (size, baris or [], font)

size, baris, font = pilihan
img = Image.new("RGB", (SIZE, SIZE), (255, 255, 255))
draw = ImageDraw.Draw(img)
tinggi = int(size * 1.15)

for i, line in enumerate(baris):
    x = PAD
    y = PAD + i * tinggi
    for k, v in line:
        if k == "t":
            draw.text((x, y), v, font=font, fill=(0, 0, 0))
            x += font.getlength(v)
        else:
            try:
                e = Image.open(v).convert("RGBA")
                s = int(size * 0.95)
                e = e.resize((s, s), Image.LANCZOS)
                img.paste(e, (int(x), y + int(size * 0.1)), e)
            except Exception:
                pass
            x += size * 1.05

img = img.filter(ImageFilter.GaussianBlur(1.1))
img.save(out)