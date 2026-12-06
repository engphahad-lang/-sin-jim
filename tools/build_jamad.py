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
pools = collections.defaultdict(lambda: [[], [], []])   # نوع ← [سهل، متوسط، صعب]
for line in (root / "tools/jamad_words.txt").read_text(encoding="utf-8").splitlines():
    if not line or line.startswith("#"): continue
    typ, tiers = line.split("|")
    for ti, grp in enumerate(tiers.split("/")):
        pools[typ][ti] = [w.strip() for w in grp.split("،") if w.strip()]
TYPES = list(pools)
def pick(w, rare):
    n = len(w); start = 2 if w.startswith("ال") else 1
    idx = list(range(start, n))
    strong = [i for i in idx if w[i] not in WEAK]
    c = ([i for i in strong if w[i] in RARE] if rare else []) or strong or idx
    return random.choice(c)
def item(typ, w, rare):
    if typ != "بلاد":
        i = pick(w, rare)
        return dict(typ=typ, word=w, idxs=[i], letters=[w[i]])
    # الدولة: نشيل أكثر من حرف حسب طول الاسم (بدون «ال»)، ونفضّل حروف غير متجاورة وغير ضعيفة
    n = len(w) - (2 if w.startswith("ال") else 0)
    k = 1 if n <= 3 else 2 if n <= 5 else 3
    start = 2 if w.startswith("ال") else 1
    for _ in range(200):
        c = sorted(random.sample(range(start, len(w)), k))
        if all(w[i] not in WEAK for i in c) and all(b - a > 1 for a, b in zip(c, c[1:])): break
    else:
        c = sorted(random.sample(range(start, len(w)), k))
    return dict(typ=typ, word=w, idxs=c, letters=[w[i] for i in c])
rows = []
# ٢٠٠: كلمة وحدة (سهلة)
for typ in TYPES:
    for w in pools[typ][0]: rows.append(dict(pts=200, items=[item(typ, w, False)]))
# ٤٠٠: كلمتان من نوعين مختلفين (متوسطة)
def combos(n_rows, pts, tier_idx, count, must=None, rare=False):
    made, seen, tries = 0, set(), 0
    use = collections.Counter()
    while made < count and tries < 20000:
        tries += 1
        types = random.sample(TYPES, n_rows)
        if must:
            if must not in types: types[0] = must
            types = list(dict.fromkeys(types))
            while len(types) < n_rows:
                t = random.choice(TYPES)
                if t not in types: types.append(t)
            random.shuffle(types)
        its = []
        for t in types:
            pool = pools[t][tier_idx] + (pools[t][1] if tier_idx == 2 and t == "بلاد" else [])
            w = random.choice(pool)
            its.append((t, w))
        key = tuple(sorted(w for t, w in its))
        if key in seen or any(use[w] >= 2 for t, w in its): continue
        seen.add(key)
        for t, w in its: use[w] += 1
        rows.append(dict(pts=pts, items=[item(t, w, rare) for t, w in its]))
        made += 1
combos(2, 400, 1, 70)
combos(3, 600, 2, 50, must="بلاد", rare=True)
for r in rows:
    L = [ch for x in r["items"] for ch in x["letters"]]; k = len(L)
    if k == 1:
        others = [c for c in ALL if c != L[0]]; random.shuffle(others)
        r["wrong"] = others[:3]; r["ans"] = L[0]
    else:
        r["ans"] = "، ".join(L); wr = set()
        while len(wr) < 3:
            m = L[:]
            for p_ in random.sample(range(k), random.choice([1, k if k == 2 else 2])): m[p_] = random.choice([c for c in ALL if c != L[p_]])
            t = "، ".join(m)
            if t != r["ans"]: wr.add(t)
        r["wrong"] = list(wr)
random.shuffle(rows)
def invis(kk): return "".join("\u200b" if (kk >> b) & 1 else "\u200c" for b in range(9))
def html(r):
    its = r["items"]; nr = len(its)
    mx = max(len(x["word"]) for x in its)
    tile = min(116 if nr == 1 else 92 if nr == 2 else 78, (1000 - 110 - 230) // mx - 12)
    fs = int(tile * .58)
    H = {1: 360, 2: 420, 3: 520}[nr]
    rws = ""
    for x in its:
        tiles = "".join(f'<div class="t {"b" if k in x["idxs"] else ""}">{"" if k in x["idxs"] else ch}</div>' for k, ch in enumerate(x["word"]))
        rws += f'<div class="r"><div class="pill">{"دولة" if x["typ"] == "بلاد" else x["typ"]}</div><div class="row">{tiles}</div></div>'
    return f'''<html><body style="margin:0"><style>
*{{box-sizing:border-box}}
body{{width:1000px;height:{H}px;background:#1e1e1e;font-family:'DejaVu Sans',Arial,sans-serif;direction:rtl;display:flex;align-items:center;justify-content:center}}
.frame{{width:960px;height:{H-40}px;border:7px solid #c0341a;border-radius:46px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:radial-gradient(circle at 50% 40%,#2a2a2a,#1b1b1b)}}
.r{{display:flex;align-items:center;gap:16px;width:900px;padding-right:40px}}
.pill{{background:#000;color:#fff;font-weight:800;font-size:{34 if nr > 1 else 40}px;padding:10px 0;border-radius:40px;width:{190 if nr > 1 else 'auto'}px;text-align:center;{'padding:12px 34px;' if nr == 1 else ''}}}
.row{{display:flex;gap:10px;direction:rtl}}
.t{{width:{tile}px;height:{tile}px;background:#6d1410;border:3px solid #8e2b24;border-radius:14px;color:#fff;font-size:{fs}px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 0 #3d0a08}}
.t.b{{background:#262626;border:4px dashed #777;box-shadow:none}}
</style><div class="frame">{rws}</div></body></html>'''
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1000, "height": 520}, device_scale_factor=1.2)
    for k, r in enumerate(rows, 1):
        pg.set_content(html(r)); pg.screenshot(path=str(out / f"jamad-{k:03d}.jpg"), type="jpeg", quality=82, full_page=True)
        r["k"] = k
    b.close()
def qtext(r):
    tot = sum(len(x["letters"]) for x in r["items"]); nr = len(r["items"])
    if tot == 1: return "ما الحرف الناقص؟"
    if nr == 1: return ("ما الحرفان الناقصان؟" if tot == 2 else "ما الحروف الناقصة؟") + " (من اليمين لليسار)"
    return "ما الحروف الناقصة؟ (من الأعلى للأسفل، ومن اليمين لليسار)"
for r in rows: r["q"] = qtext(r) + invis(r["k"])
sql = [f"-- فئة «{CAT}» ({len(rows)} سؤال): كلمة ناقصة حرف — {dict(collections.Counter(r['pts'] for r in rows))}",
       f"insert into public.categories (name, sort_order) values ('{CAT}', 21) on conflict (name) do nothing;",
       f"delete from public.questions where category = '{CAT}';",
       "insert into public.questions (category, points, question, answer, image_url) values"]
sql.append(",\n".join(f"  ('{CAT}', {r['pts']}, $q${r['q']}$q$, $q${r['ans']} ({'، '.join(x['word'] for x in r['items'])})$q$, 'data/jamad/jamad-{r['k']:03d}.jpg')" for r in sorted(rows, key=lambda x: x['k'])) + ";")
(root / "data/jamad.sql").write_text("\n".join(sql) + "\n", encoding="utf-8")
qs = {r["q"] for r in rows}
old = [l for l in (root / "data/distractors.txt").read_text(encoding="utf-8").splitlines() if not l.startswith(("ما الحرف الناقص؟", "ما الحرفان الناقصان؟", "ما الحروف الناقصة؟"))]
old += ["\t".join([r["q"]] + r["wrong"]) for r in rows]
(root / "data/distractors.txt").write_text("\n".join(old) + "\n", encoding="utf-8")
print(len(rows), collections.Counter(r["pts"] for r in rows), collections.Counter(len(r["items"]) for r in rows))
