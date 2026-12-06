"""فئة «تشكيلات» (النسخة المركّزة): آخر ~5 سنوات + المباريات الكبيرة.
المصادر: StatsBomb Open Data (tools/lineups_all.json) + نهائيات دوري الأبطال 2021–2026 (صفحات ويكيبيديا/UEFA، الجنسيات حسب اللاعبين).
الاستخدام: python3 tools/build_lineups_v2.py <flags/1x1>
"""
import base64, json, pathlib, random, sys
root = pathlib.Path(__file__).resolve().parent.parent
FL = pathlib.Path(sys.argv[1]); random.seed(5)
allq = {d["id"]: d for d in json.load(open(root / "tools/lineups_all.json", encoding="utf-8"))}
KEEP = {  # id: نقاط (اختياري)
 # آخر 5 سنوات تقريباً
 "009":None,"013":None,"039":None,"052":None,"142":None,"154":None,"162":None,"169":None,"199":None,"208":None,"211":None,"219":None,"229":None,"231":None,"238":None,
 # مباريات كبيرة: نهائيات وكلاسيكو وقمم
 "108":None,"181":None,"218":None,"148":None,"177":None,"133":None,"037":None,"212":None,"090":None,"155":None,"060":None,"174":None,"239":None,"170":None}
chosen = []
for i in KEEP:
    d = dict(allq[i]); chosen.append(d)
def T(tag, comp, ctx): return f"أي نادي هذا التشكيل؟ ({comp} — {ctx})"
UCL = "دوري أبطال أوروبا"
X = [  # (id, نقاط, سياق, جواب, خيارات خاطئة, صفوف الأعلام)
 ("x01",400,"نهائي 2021 ضد مانشستر سيتي، مايو 2021","تشيلسي (فاز 1-0 على مانشستر سيتي)",["ليفربول","أرسنال","مانشستر يونايتد"],[["sn"],["es","br","de"],["gb-eng","it","fr","gb-eng"],["gb-eng","de"],["de"]]),
 ("x02",400,"نهائي 2021 ضد تشيلسي، مايو 2021","مانشستر سيتي (خسر 0-1 أمام تشيلسي)",["توتنهام","ليفربول","يوفنتوس"],[["br"],["gb-eng","gb-eng","pt","ua"],["de","es"],["dz","be","gb-eng"],["gb-eng"]]),
 ("x03",400,"نهائي 2022 ضد ريال مدريد، مايو 2022","ليفربول (خسر 0-1 أمام ريال مدريد)",["مانشستر سيتي","تشيلسي","توتنهام"],[["br"],["gb-eng","fr","nl","gb-sct"],["gb-eng","br","es"],["eg","sn","co"]]),
 ("x04",200,"نهائي 2022 ضد ليفربول، مايو 2022","ريال مدريد (فاز 1-0 على ليفربول)",["برشلونة","باريس سان جيرمان","أتلتيكو مدريد"],[["be"],["es","br","at","fr"],["hr","br","de"],["uy","fr","br"]]),
 ("x05",200,"نهائي 2023 ضد إنتر ميلان، يونيو 2023","مانشستر سيتي (فاز 1-0 على إنتر ميلان)",["تشيلسي","ليفربول","بايرن ميونخ"],[["br"],["ch","pt","nl"],["gb-eng","es"],["pt","be","de","gb-eng"],["no"]]),
 ("x06",400,"نهائي 2023 ضد مانشستر سيتي، يونيو 2023","إنتر ميلان (خسر 0-1 أمام مانشستر سيتي)",["ميلان","يوفنتوس","نابولي"],[["cm"],["it","it","it"],["nl","it","hr","tr","it"],["ar","ba"]]),
 ("x07",200,"نهائي 2024 ضد بوروسيا دورتموند، يونيو 2024","ريال مدريد (فاز 2-0 على بوروسيا دورتموند)",["بايرن ميونخ","مانشستر سيتي","برشلونة"],[["be"],["es","de","es","fr"],["fr","uy","de"],["gb-eng"],["br","br"]]),
 ("x08",600,"نهائي 2024 ضد ريال مدريد، يونيو 2024","بوروسيا دورتموند (خسر 0-2 أمام ريال مدريد)",["باير ليفركوزن","لايبزيغ","بايرن ميونخ"],[["ch"],["no","de","de","nl"],["de","at"],["de"],["gb-eng","de"],["de"]]),
 ("x09",200,"نهائي 2025 ضد إنتر ميلان، مايو 2025","باريس سان جيرمان (فاز 5-0 على إنتر ميلان)",["مارسيليا","موناكو","ليون"],[["it"],["ma","br","ec","pt"],["pt","pt","es"],["fr","fr","ge"]]),
 ("x10",400,"نهائي 2025 ضد باريس سان جيرمان، مايو 2025","إنتر ميلان (خسر 0-5 أمام باريس سان جيرمان)",["ميلان","روما","أتالانتا"],[["ch"],["fr","it","it"],["nl","it","tr","am","it"],["fr","ar"]]),
 ("x11",200,"نهائي 2026 ضد أرسنال، مايو 2026","باريس سان جيرمان (فاز بركلات الترجيح على أرسنال)",["مارسيليا","ليون","موناكو"],[["ru"],["ma","ec","br","pt"],["es","pt","pt"],["fr","ge","fr"]]),
 ("x12",400,"نهائي 2026 ضد باريس سان جيرمان، مايو 2026","أرسنال (خسر بركلات الترجيح أمام باريس سان جيرمان)",["تشيلسي","ليفربول","مانشستر سيتي"],[["es"],["es","fr","br","ec"],["gb-eng","gb-eng","no"],["gb-eng","de","be"]]),
]
for i, pts, ctx, ans, wrong, rows in X:
    assert sum(len(r) for r in rows) == 11, i
    chosen.append({"id": i, "points": pts, "text": T("", UCL, ctx), "answer": ans, "wrong": wrong, "rows": rows})
chosen = [dict(d, points=int(d["points"])) for d in chosen]
W, H, R = 1000, 533, 42
def flag_uri(code): return "data:image/svg+xml;base64," + base64.b64encode((FL / f"{code}.svg").read_bytes()).decode()
def page(rows):
    k = len(rows); items = []
    for ri, row in enumerate(rows):
        x = 100 + (W - 200) * ri / (k - 1)
        for ci, code in enumerate(row):
            y = H * (ci + 1) / (len(row) + 1)
            items.append(f'<div class="p" style="left:{x-R}px;top:{y-R}px"><img src="{flag_uri(code)}"></div>')
    return f"""<html><body style="margin:0"><div class="pitch"><div class="line mid"></div><div class="circle"></div>
<div class="box l"></div><div class="box r"></div>{''.join(items)}</div><style>
.pitch{{position:relative;width:{W}px;height:{H}px;overflow:hidden;background:repeating-linear-gradient(90deg,#2e8b4a 0,#2e8b4a 83px,#2a8044 83px,#2a8044 166px)}}
.line,.circle,.box{{position:absolute;border:3px solid rgba(255,255,255,.7)}}
.mid{{left:{W/2-1.5}px;top:0;height:100%;border-width:0 0 0 3px}}
.circle{{left:{W/2-75}px;top:{H/2-75}px;width:150px;height:150px;border-radius:50%}}
.box{{top:{H/2-140}px;width:125px;height:280px}} .box.l{{left:-3px}} .box.r{{right:-3px}}
.p{{position:absolute;width:{2*R}px;height:{2*R}px;border-radius:50%;overflow:hidden;border:4px solid #fff;
box-shadow:0 5px 12px rgba(0,0,0,.45);background:#fff}} .p img{{width:100%;height:100%;object-fit:cover;display:block}}
</style></body></html>"""
out = root / "data" / "lineups"; out.mkdir(parents=True, exist_ok=True)
for old in out.glob("lineup-*.jpg"): old.unlink()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": W, "height": H})
    for d in chosen:
        pg.set_content(page(d["rows"])); pg.screenshot(path=str(out / f"lineup-{d['id']}.jpg"), type="jpeg", quality=80)
    b.close()
seen = set()
for d in chosen:
    assert (d["points"], d["text"]) not in seen, d["text"]; seen.add((d["points"], d["text"]))
sql = ["-- فئة «تشكيلات»: أعلام جنسيات اللاعبين الـ 11 والسؤال: أي نادي؟ (آخر ~5 سنوات + المباريات الكبيرة)",
       "-- المصدر: StatsBomb Open Data + نهائيات دوري الأبطال 2021–2026",
       "insert into public.categories (name, sort_order) values ('تشكيلات', 16) on conflict (name) do nothing;",
       "delete from public.questions where category = 'تشكيلات';",
       "insert into public.questions (category, points, question, answer, image_url) values"]
sql.append(",\n".join(f"  ('تشكيلات', {d['points']}, $q${d['text']}$q$, $q${d['answer']}$q$, 'data/lineups/lineup-{d['id']}.jpg')" for d in chosen) + ";")
(root / "data" / "lineups.sql").write_text("\n".join(sql) + "\n", encoding="utf-8")
dl = [l for l in (root / "data/distractors.txt").read_text(encoding="utf-8").splitlines() if not l.startswith("أي نادي هذا التشكيل؟")]
dl += ["\t".join([d["text"]] + d["wrong"]) for d in chosen]
(root / "data/distractors.txt").write_text("\n".join(dl) + "\n", encoding="utf-8")
(root / "tools/lineups.json").write_text(json.dumps(chosen, ensure_ascii=False, indent=1), encoding="utf-8")
import collections; print(len(chosen), collections.Counter(d["points"] for d in chosen))
