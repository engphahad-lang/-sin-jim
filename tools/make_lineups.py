"""يولّد صور التشكيلات (11 علم في ملعب) من tools/lineups.json
التشغيل:  python3 tools/make_lineups.py <مجلد flag-icons/flags/1x1>
"""
import base64, json, pathlib, sys
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
flags_dir = pathlib.Path(sys.argv[1])
data = json.loads((root / "tools" / "lineups.json").read_text(encoding="utf-8"))
out = root / "data" / "lineups"
out.mkdir(parents=True, exist_ok=True)
W, H, R = 1200, 640, 52

def flag_uri(code):
    svg = (flags_dir / f"{code}.svg").read_bytes()
    return "data:image/svg+xml;base64," + base64.b64encode(svg).decode()

def page(rows):
    n = len(rows)
    items = []
    for ri, row in enumerate(rows):
        x = 120 + (W - 240) * ri / (n - 1)
        for ci, code in enumerate(row):
            y = H * (ci + 1) / (len(row) + 1)
            items.append(f'<div class="p" style="left:{x-R}px;top:{y-R}px"><img src="{flag_uri(code)}"></div>')
    return f"""<html><body style="margin:0"><div class="pitch">
      <div class="line mid"></div><div class="circle"></div>
      <div class="box l"></div><div class="box r"></div>{''.join(items)}</div>
      <style>
      .pitch{{position:relative;width:{W}px;height:{H}px;overflow:hidden;
        background:repeating-linear-gradient(90deg,#2e8b4a 0,#2e8b4a 100px,#2a8044 100px,#2a8044 200px)}}
      .line,.circle,.box{{position:absolute;border:4px solid rgba(255,255,255,.7)}}
      .mid{{left:{W/2-2}px;top:0;height:100%;border-width:0 0 0 4px}}
      .circle{{left:{W/2-90}px;top:{H/2-90}px;width:180px;height:180px;border-radius:50%}}
      .box{{top:{H/2-170}px;width:150px;height:340px}}
      .box.l{{left:-4px}} .box.r{{right:-4px}}
      .p{{position:absolute;width:{2*R}px;height:{2*R}px;border-radius:50%;overflow:hidden;
        border:5px solid #fff;box-shadow:0 6px 14px rgba(0,0,0,.45);background:#fff}}
      .p img{{width:100%;height:100%;object-fit:cover;display:block}}
      </style></body></html>"""

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": W, "height": H})
    for l in data:
        assert sum(len(r) for r in l["rows"]) == 11, l["id"]
        pg.set_content(page(l["rows"]))
        pg.screenshot(path=str(out / f"lineup-{l['id']}.jpg"), type="jpeg", quality=85)
        print("ok", l["id"])
    b.close()
