"""فئة «جماد نبات إنسان»: كلمة (إنسان/نبات/جماد/حيوان/بلاد) ناقصة حرف، والمشارك يخمّن الحرف.
يرسم صورة لكل سؤال في data/jamad/ ويكتب data/jamad.sql وخيارات المسابقة الفردية.
الاستخدام: python3 tools/build_jamad.py
"""
import random, pathlib, collections
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent
random.seed(5)
CAT = "جماد نبات إنسان"
out = root / "data/jamad"; out.mkdir(exist_ok=True)
for f in out.glob("*.jpg"): f.unlink()
WEAK = set("اوية ءأإىئؤ")
RARE = set("عغصضطظقثذحخشزج")
ALL = list("ابتثجحخدذرزسشصضطظعغفقكلمنهوي")
def label(t): return {"إنسان": "إنسان", "نبات": "نبات", "جماد": "جماد", "حيوان": "حيوان", "بلاد": "بلاد"}[t]
rows = []
for line in (root / "tools/jamad_words.txt").read_text(encoding="utf-8").splitlines():
    if not line or line.startswith("#"): continue
    typ, tiers = line.split("|")
    for ti, grp in enumerate(tiers.split("/")):
        pts = (200, 400, 600)[ti]
        for w in grp.split("،"):
            w = w.strip()
            if w: rows.append(dict(typ=typ, word=w, pts=pts))
def pick(w, pts):
    n = len(w); start = 2 if w.startswith("ال") else 1
    idx = [i for i in range(start, n)]
    strong = [i for i in idx if w[i] not in WEAK]
    if pts == 600:
        rare = [i for i in strong if w[i] in RARE]
        c = rare or strong or idx
    elif pts == 400: c = strong or idx
    else: c = strong or idx
    return random.choice(c)
for r in rows:
    r["i"] = pick(r["word"], r["pts"]); r["letter"] = r["word"][r["i"]]
    others = [c for c in ALL if c != r["letter"]]; random.shuffle(others); r["wrong"] = others[:3]
random.shuffle(rows)   # أرقام الصور عشوائية
def invis(k): return "".join("​" if (k >> b) & 1 else "‌" for b in range(9))
def html(r):
    w, n = r["word"], len(r["word"])
    tile = min(124, (1000 - 120 - 250) // n - 12)
    fs = int(tile * .58)
    tiles = "".join(
        f'<div class="t {"b" if k == r["i"] else ""}">{"" if k == r["i"] else ch}</div>' for k, ch in enumerate(w))
    return f'''<html><body style="margin:0"><style>
*{{box-sizing:border-box}}
body{{width:1000px;height:360px;background:#1e1e1e;font-family:'DejaVu Sans',Arial,sans-serif;direction:rtl;display:flex;align-items:center;justify-content:center}}
.frame{{width:960px;height:320px;border:7px solid #c0341a;border-radius:46px;display:flex;align-items:center;justify-content:center;gap:16px;background:radial-gradient(circle at 50% 40%,#2a2a2a,#1b1b1b)}}
.pill{{background:#000;color:#fff;font-weight:800;font-size:40px;padding:12px 34px;border-radius:40px}}
.row{{display:flex;gap:12px;direction:rtl}}
.t{{width:{tile}px;height:{tile}px;background:#6d1410;border:3px solid #8e2b24;border-radius:16px;color:#fff;font-size:{fs}px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 0 #3d0a08}}
.t.b{{background:#262626;border:4px dashed #777;box-shadow:none}}
</style><div class="frame"><div class="pill">{label(r["typ"])}</div><div class="row">{tiles}</div></div></body></html>'''
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1000, "height": 360}, device_scale_factor=1.2)
    for k, r in enumerate(rows, 1):
        pg.set_content(html(r)); pg.screenshot(path=str(out / f"jamad-{k:03d}.jpg"), type="jpeg", quality=82)
        r["k"] = k
    b.close()
for r in rows: r["q"] = "ما الحرف الناقص؟" + invis(r["k"])
sql = [f"-- فئة «{CAT}» ({len(rows)} سؤال): كلمة ناقصة حرف — {dict(collections.Counter(r['pts'] for r in rows))}",
       f"insert into public.categories (name, sort_order) values ('{CAT}', 21) on conflict (name) do nothing;",
       f"delete from public.questions where category = '{CAT}';",
       "insert into public.questions (category, points, question, answer, image_url) values"]
sql.append(",\n".join(f"  ('{CAT}', {r['pts']}, $q${r['q']}$q$, $q${r['letter']} ({r['word']})$q$, 'data/jamad/jamad-{r['k']:03d}.jpg')" for r in sorted(rows, key=lambda x: x['k'])) + ";")
(root / "data/jamad.sql").write_text("\n".join(sql) + "\n", encoding="utf-8")
qs = {r["q"] for r in rows}
old = [l for l in (root / "data/distractors.txt").read_text(encoding="utf-8").splitlines() if not l.startswith("ما الحرف الناقص؟")]
old += ["\t".join([r["q"]] + r["wrong"]) for r in rows]
(root / "data/distractors.txt").write_text("\n".join(old) + "\n", encoding="utf-8")
print(len(rows), collections.Counter(r["pts"] for r in rows), collections.Counter(r["typ"] for r in rows))
