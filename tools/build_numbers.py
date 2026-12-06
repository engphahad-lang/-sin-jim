"""يبني فئة «رقم اللاعب» من بيانات StatsBomb المفتوحة (جنسيات وأرقام قمصان اللاعبين الأساسيين).
الاستخدام:  python3 tools/build_numbers.py <open-data> [--check]
"""
import collections, json, pathlib, random, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
sb = pathlib.Path(sys.argv[1]); CHECK = "--check" in sys.argv
random.seed(7)
TARGET = 210
COMPS = {11: ("الدوري الإسباني", [37,38,39,40,41,21,22,23,24,25,26,27,2,1,4,42,90]),
         2:  ("الدوري الإنجليزي الممتاز", [44,27]),
         12: ("الدوري الإيطالي", [27])}
LEAGUE_OF = {11: "ES", 2: "EN", 12: "IT"}
# اسم StatsBomb: (عربي, شهرة, نوع القميص, لون1, لون2)  نوع: solid / stripes / halves
C = {}
def add(fame, rows):
    for en, ar, kind, c1, c2 in rows: C[en] = (ar, fame, kind, c1, c2)
add("big", [("Barcelona","برشلونة","stripes","#a50044","#004d98"),("Real Madrid","ريال مدريد","solid","#ffffff","#fdbb30"),
  ("Atlético Madrid","أتلتيكو مدريد","stripes","#cb3524","#ffffff"),
  ("Manchester United","مانشستر يونايتد","solid","#da291c","#ffffff"),("Liverpool","ليفربول","solid","#c8102e","#ffffff"),
  ("Chelsea","تشيلسي","solid","#034694","#ffffff"),("Arsenal","أرسنال","sleeves","#ef0107","#ffffff"),
  ("Manchester City","مانشستر سيتي","solid","#6cabdd","#ffffff"),("Tottenham Hotspur","توتنهام","solid","#ffffff","#132257"),
  ("Juventus","يوفنتوس","stripes","#111111","#f5f5f5"),("AC Milan","ميلان","stripes","#d0021b","#111111"),
  ("Inter Milan","إنتر ميلان","stripes","#0a4aa6","#111111"),("AS Roma","روما","solid","#8e1f2f","#f0bc42"),
  ("Napoli","نابولي","solid","#12a0d7","#ffffff"),("Lazio","لاتسيو","solid","#87d8f7","#ffffff")])
add("med", [("Sevilla","إشبيلية","solid","#ffffff","#d4001f"),("Valencia","فالنسيا","solid","#ffffff","#111111"),
  ("Villarreal","فياريال","solid","#ffe667","#005187"),("Athletic Club","أتلتيك بيلباو","stripes","#e30613","#ffffff"),
  ("Real Sociedad","ريال سوسيداد","stripes","#0067b1","#ffffff"),("Real Betis","ريال بيتيس","stripes","#0bb363","#ffffff"),
  ("Celta Vigo","سيلتا فيغو","solid","#8ac3ee","#e5003b"),("RC Deportivo La Coruña","ديبورتيفو لا كورونيا","stripes","#0066b3","#ffffff"),
  ("Málaga","مالقة","solid","#0b57a4","#ffffff"),("Espanyol","إسبانيول","stripes","#0b6fb3","#ffffff"),
  ("Leicester City","ليستر سيتي","solid","#003090","#fdbe11"),("Everton","إيفرتون","solid","#003399","#ffffff"),
  ("Newcastle United","نيوكاسل يونايتد","stripes","#111111","#f5f5f5"),("Aston Villa","أستون فيلا","solid","#670e36","#95bfe5"),
  ("West Ham United","وست هام","solid","#7a263a","#1bb1e7"),("Southampton","ساوثهامبتون","stripes","#d71920","#ffffff"),
  ("Fiorentina","فيورنتينا","solid","#482e92","#ffffff"),("Atalanta","أتالانتا","stripes","#1c3f94","#111111"),
  ("Sampdoria","سامبدوريا","solid","#0066b3","#ffffff")])
CAP = {"big": 12, "med": 5}
CAP_CS = {"big": 6, "med": 3}

def display(nick):
    parts = nick.split()
    pre = {"van","de","di","da","dos","der","den","von","le","la","el","al","ter","del","dal"}
    if len(parts) >= 3 and parts[-2].lower() in pre: return " ".join(parts[-2:]).upper()
    return parts[-1].upper()

def season_label(s): a, b = s.split("/"); return f"{a}/{b[2:]}"

# ---- جمع اللاعبين الأساسيين لكل نادي/موسم ----
rec = collections.defaultdict(lambda: {"nums": [], "nick": None})
for cid, (cname, seasons) in COMPS.items():
    for sid in seasons:
        for m in json.loads((sb / "data" / "matches" / str(cid) / f"{sid}.json").read_text(encoding="utf-8")):
            season = season_label(m["season"]["season_name"])
            for t in json.loads((sb / "data" / "lineups" / f"{m['match_id']}.json").read_text(encoding="utf-8")):
                club = t["team_name"]
                if club not in C: continue
                for p in t["lineup"]:
                    if not (p["positions"] and p["positions"][0]["start_reason"] == "Starting XI"): continue
                    if not p["player_nickname"] or not p["jersey_number"]: continue
                    r = rec[(club, season, cid, p["player_id"])]
                    r["nums"].append(p["jersey_number"]); r["nick"] = p["player_nickname"]
cands = []
for (club, season, cid, pid), r in rec.items():
    n = len(r["nums"])
    if n < 2: continue
    num, k = collections.Counter(r["nums"]).most_common(1)[0]
    if k / n < 0.8 or not 1 <= num <= 99: continue
    cands.append(dict(club=club, season=season, cid=cid, pid=pid, nick=r["nick"], num=num, starts=n))
print("مرشحين:", len(cands))
random.shuffle(cands)

per_player = collections.Counter(); per_club = collections.Counter(); per_cs = collections.Counter()
per_league = collections.Counter(); chosen = []
LIM_LEAGUE = TARGET // 3 + 3
for c in sorted(cands, key=lambda c: -c["starts"] + random.random() * 6):
    if len(chosen) >= TARGET: break
    ar, fame, kind, c1, c2 = C[c["club"]]; lg = LEAGUE_OF[c["cid"]]
    if per_player[c["pid"]] >= 2 or per_club[c["club"]] >= CAP[fame]: continue
    if per_cs[(c["club"], c["season"])] >= CAP_CS[fame] or per_league[lg] >= LIM_LEAGUE: continue
    per_player[c["pid"]] += 1; per_club[c["club"]] += 1; per_cs[(c["club"], c["season"])] += 1; per_league[lg] += 1
    comp = COMPS[c["cid"]][0]
    score = {"big": 3, "med": 1}[fame] + min(c["starts"], 30) / 10 + (1 if int(c["season"][:4]) >= 2015 else 0) + random.random()
    chosen.append(dict(c, text=f"ما رقم قميص {c['nick']} مع {ar} موسم {c['season']} ({comp})؟", comp=comp, score=score))
chosen.sort(key=lambda d: -d["score"]); n = len(chosen)
for i, d in enumerate(chosen): d["points"] = 200 if i < n // 3 else (400 if i < 2 * n // 3 else 600)
random.shuffle(chosen)
for i, d in enumerate(chosen, 1): d["id"] = f"{i:03d}"
print("عدد الأسئلة:", n, collections.Counter(d["points"] for d in chosen), dict(per_league))
if CHECK: sys.exit(0)

# خيارات خاطئة: أرقام قريبة + أرقام قمصان شائعة
COMMON = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,30,31,33]
for d in chosen:
    near = [x for x in range(max(1, d["num"] - 4), d["num"] + 5) if x != d["num"] and x in COMMON]
    random.shuffle(near)
    w = near[:1]
    rest = [x for x in COMMON if x != d["num"] and x not in w]; random.shuffle(rest)
    w += rest[:3 - len(w)]
    d["wrong"] = [str(x) for x in w]

# ---- رسم القميص ----
from playwright.sync_api import sync_playwright
SHIRT = "M120 40 L90 52 L18 112 L55 152 L86 128 L86 322 Q86 338 102 338 L298 338 Q314 338 314 322 L314 128 L345 152 L382 112 L310 52 L280 40 Q200 92 120 40 Z"
def lum(h):
    h = h.lstrip("#"); r, g, b = (int(h[i:i+2], 16) for i in (0, 2, 4)); return 0.299*r + 0.587*g + 0.114*b
def svg(d):
    ar, fame, kind, c1, c2 = C[d["club"]]
    body = ""
    if kind == "stripes":
        body = "".join(f'<rect x="{x}" y="0" width="40" height="400" fill="{c1 if i % 2 == 0 else c2}"/>' for i, x in enumerate(range(0, 400, 40)))
    elif kind == "halves":
        body = f'<rect x="0" y="0" width="200" height="400" fill="{c1}"/><rect x="200" y="0" width="200" height="400" fill="{c2}"/>'
    else:
        body = f'<rect x="0" y="0" width="400" height="400" fill="{c1}"/>'
    if kind == "sleeves":
        body = f'<rect x="0" y="0" width="400" height="400" fill="{c1}"/>' \
               f'<polygon points="90,52 18,112 55,152 86,128" fill="{c2}"/><polygon points="310,52 382,112 345,152 314,128" fill="{c2}"/>'
    main = c1
    txt = "#ffffff" if lum(main) < 140 else "#111111"
    outline = "#111111" if txt == "#ffffff" else "#ffffff"
    if kind == "stripes": txt, outline = "#ffffff", "#111111"
    name = display(d["nick"]); fs = max(16, min(34, int(380 / max(len(name), 1) * 1.25)))
    return f'''<html><body style="margin:0"><div style="width:800px;height:600px;background:radial-gradient(circle at 50% 35%,#2f3a8f,#141739);display:flex;align-items:center;justify-content:center;position:relative;font-family:'DejaVu Sans',Arial,sans-serif">
<div style="position:absolute;top:22px;left:28px;color:#fff;font-weight:900;font-size:38px;letter-spacing:2px;opacity:.9">{d["season"]}</div>
<svg width="640" height="576" viewBox="0 0 400 360" style="filter:drop-shadow(0 14px 18px rgba(0,0,0,.55))">
<defs><clipPath id="s"><path d="{SHIRT}"/></clipPath></defs>
<g clip-path="url(#s)">{body}</g>
<path d="{SHIRT}" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="3"/>
<path d="M120 40 Q200 92 280 40" fill="none" stroke="{c2}" stroke-width="9"/>
{'<rect x="98" y="114" width="204" height="190" rx="14" fill="rgba(0,0,0,.38)"/>' if kind == "stripes" else ""}
<text x="200" y="152" text-anchor="middle" font-size="{fs}" font-weight="900" letter-spacing="2" fill="{txt}" stroke="{outline}" stroke-width="1.2" paint-order="stroke">{name}</text>
<text x="200" y="282" text-anchor="middle" font-size="140" font-weight="900" fill="{txt}" stroke="{outline}" stroke-width="3" paint-order="stroke">?</text>
</svg></div></body></html>'''
out = root / "data" / "numbers"; out.mkdir(parents=True, exist_ok=True)
for old in out.glob("num-*.jpg"): old.unlink()
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 800, "height": 600})
    for d in chosen:
        pg.set_content(svg(d)); pg.screenshot(path=str(out / f"num-{d['id']}.jpg"), type="jpeg", quality=82)
    b.close()

# SQL + خيارات
sql = ["-- فئة «رقم اللاعب»: قميص النادي والموسم، والسؤال عن رقم اللاعب (الأرقام من StatsBomb Open Data)",
       "insert into public.categories (name, sort_order) values ('رقم اللاعب', 17) on conflict (name) do nothing;",
       "delete from public.questions where category = 'رقم اللاعب';",
       "insert into public.questions (category, points, question, answer, image_url) values"]
sql.append(",\n".join(f"  ('رقم اللاعب', {d['points']}, $q${d['text']}$q$, $q${d['num']}$q$, 'data/numbers/num-{d['id']}.jpg')" for d in chosen) + ";")
(root / "data" / "numbers.sql").write_text("\n".join(sql) + "\n", encoding="utf-8")
dl = [l for l in (root / "data" / "distractors.txt").read_text(encoding="utf-8").splitlines() if not l.startswith("ما رقم قميص ")]
dl += ["\t".join([d["text"]] + d["wrong"]) for d in chosen]
(root / "data" / "distractors.txt").write_text("\n".join(dl) + "\n", encoding="utf-8")
print("تم")
