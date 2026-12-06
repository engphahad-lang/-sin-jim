"""يبني فئة «تشكيلات» من بيانات StatsBomb المفتوحة (data.statsbomb.com / github.com/statsbomb/open-data).
الاستخدام:
  python3 tools/build_lineups.py <open-data> <flag-icons/flags/1x1> [--check]
يختار التشكيلات، يرسم صور الأعلام، ويكتب data/lineups.sql وخيارات data/distractors.txt
"""
import base64, collections, json, pathlib, random, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
sb = pathlib.Path(sys.argv[1])
flags_dir = pathlib.Path(sys.argv[2])
CHECK = "--check" in sys.argv
TARGET = 240
random.seed(2026)

COMPS = {  # competition_id: (اسم عربي, [season_id])
    11: ("الدوري الإسباني", [37,38,39,40,41,21,22,23,24,25,26,27,2,1,4,42,90]),
    16: ("دوري أبطال أوروبا", [76,44,37,39,41,21,22,23,24,25,26,27,2,1,4]),
    2:  ("الدوري الإنجليزي الممتاز", [44,27]),
    12: ("الدوري الإيطالي", [27]),
    9:  ("الدوري الألماني", [27,281]),
    7:  ("الدوري الفرنسي", [27,108,235]),
}
# اسم StatsBomb: (عربي, دوري, شهرة big/med/small)
CLUBS = {}
def add(league, fame, pairs):
    for en, ar in pairs: CLUBS[en] = (ar, league, fame)
add("ES","big",[("Barcelona","برشلونة"),("Real Madrid","ريال مدريد"),("Atlético Madrid","أتلتيكو مدريد")])
add("ES","med",[("Sevilla","إشبيلية"),("Valencia","فالنسيا"),("Villarreal","فياريال"),("Athletic Club","أتلتيك بيلباو"),
  ("Real Sociedad","ريال سوسيداد"),("Real Betis","ريال بيتيس"),("Celta Vigo","سيلتا فيغو"),
  ("RC Deportivo La Coruña","ديبورتيفو لا كورونيا"),("Málaga","مالقة"),("Espanyol","إسبانيول")])
add("ES","small",[("Getafe","خيتافي"),("Osasuna","أوساسونا"),("Girona","جيرونا"),("Levante UD","ليفانتي"),
  ("Granada","غرناطة"),("Rayo Vallecano","رايو فاليكانو"),("Mallorca","مايوركا")])
add("EN","big",[("Manchester United","مانشستر يونايتد"),("Liverpool","ليفربول"),("Chelsea","تشيلسي"),("Arsenal","أرسنال"),
  ("Manchester City","مانشستر سيتي"),("Tottenham Hotspur","توتنهام")])
add("EN","med",[("Leicester City","ليستر سيتي"),("Everton","إيفرتون"),("Newcastle United","نيوكاسل يونايتد"),
  ("Aston Villa","أستون فيلا"),("West Ham United","وست هام"),("Southampton","ساوثهامبتون")])
add("EN","small",[("Crystal Palace","كريستال بالاس"),("Swansea City","سوانزي سيتي"),("Stoke City","ستوك سيتي"),("Leeds United","ليدز يونايتد")])
add("IT","big",[("Juventus","يوفنتوس"),("AC Milan","ميلان"),("Inter Milan","إنتر ميلان"),("AS Roma","روما"),("Napoli","نابولي"),("Lazio","لاتسيو")])
add("IT","med",[("Fiorentina","فيورنتينا"),("Atalanta","أتالانتا"),("Sampdoria","سامبدوريا")])
add("IT","small",[("Torino","تورينو"),("Udinese","أودينيزي"),("Genoa","جنوى"),("Bologna","بولونيا")])
add("DE","big",[("Bayern Munich","بايرن ميونخ"),("Borussia Dortmund","بوروسيا دورتموند"),("Bayer Leverkusen","باير ليفركوزن")])
add("DE","med",[("Borussia Mönchengladbach","بوروسيا مونشنغلادباخ"),("Wolfsburg","فولفسبورغ"),("Schalke 04","شالكه"),
  ("Eintracht Frankfurt","آينتراخت فرانكفورت"),("Werder Bremen","فيردر بريمن"),("Hamburger SV","هامبورغ"),
  ("RB Leipzig","لايبزيغ"),("VfB Stuttgart","شتوتغارت")])
add("DE","small",[("Hoffenheim","هوفنهايم")])
add("FR","big",[("Paris Saint-Germain","باريس سان جيرمان"),("Olympique de Marseille","مرسيليا"),("Lyon","ليون"),("AS Monaco","موناكو")])
add("FR","med",[("Lille","ليل"),("OGC Nice","نيس"),("Rennes","رين")])
add("FR","small",[("Saint-Étienne","سانت إتيان"),("Bordeaux","بوردو"),("Nantes","نانت")])
add("PT","big",[("FC Porto","بورتو")])
MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر']
CAP = {"big": 16, "med": 10, "small": 6}
CAP_CLUB = {"Barcelona": 20}

# جنسيات StatsBomb -> رمز العلم
OVERRIDE = {"England":"gb-eng","Scotland":"gb-sct","Wales":"gb-wls","Northern Ireland":"gb-nir",
  "Republic of Ireland":"ie","United States of America":"us","Korea Republic":"kr","Korea DPR":"kp",
  "Côte d'Ivoire":"ci","Cape Verde Islands":"cv","Bosnia and Herzegovina":"ba","Czech Republic":"cz",
  "Russia":"ru","Congo DR":"cd","Congo":"cg","Iran":"ir","Venezuela":"ve","Bolivia":"bo","Syria":"sy",
  "Moldova":"md","North Macedonia":"mk","Macedonia":"mk","Tanzania":"tz","Vietnam":"vn","Turkey":"tr",
  "Gambia":"gm","Guinea-Bissau":"gw","Kosovo":"xk","Curacao":"cw","Curaçao":"cw","Equatorial Guinea":"gq",
  "Central African Republic":"cf","Trinidad and Tobago":"tt","Antigua and Barbuda":"ag","Lithuania":"lt",
  "Congo, (Kinshasa)":"cd","Cape Verde":"cv","Venezuela (Bolivarian Republic)":"ve","Korea (South)":"kr",
  "Macedonia, Republic of":"mk"}
def load_names():
    p = flags_dir.parent.parent / "country.json"
    d = json.loads(p.read_text(encoding="utf-8"))
    return {c["name"].lower(): c["code"] for c in d}
NAMES = load_names()
def flag_code(country):
    country = country.replace("\xa0", " ")
    if country in OVERRIDE: return OVERRIDE[country]
    return NAMES.get(country.lower())

ROW = {  # موقع -> (صف, ترتيب أفقي من اليسار)
 "Goalkeeper":(0,1),
 "Left Back":(1,0),"Left Wing Back":(1,0),"Left Center Back":(1,.7),"Center Back":(1,1),
 "Right Center Back":(1,1.3),"Right Wing Back":(1,2),"Right Back":(1,2),
 "Left Defensive Midfield":(2,.3),"Center Defensive Midfield":(2,1),"Right Defensive Midfield":(2,1.7),
 "Left Midfield":(3,0),"Left Center Midfield":(3,.7),"Center Midfield":(3,1),
 "Right Center Midfield":(3,1.3),"Right Midfield":(3,2),
 "Left Attacking Midfield":(4,.3),"Center Attacking Midfield":(4,1),"Right Attacking Midfield":(4,1.7),
 "Left Wing":(4,0),"Right Wing":(4,2),
 "Left Center Forward":(5,.7),"Center Forward":(5,1),"Right Center Forward":(5,1.3),"Secondary Striker":(5,1)}

def starting_xi(team):
    xi = []
    for p in team["lineup"]:
        if p["positions"] and p["positions"][0]["start_reason"] == "Starting XI":
            xi.append((p["positions"][0]["position"], p["country"]["name"], p["player_name"]))
    return xi

def to_rows(xi):
    rows = collections.defaultdict(list)
    for pos, country, _ in xi:
        r, x = ROW[pos]
        rows[r].append((x, flag_code(country)))
    return [[c for _, c in sorted(rows[r], key=lambda t: t[0])] for r in sorted(rows)]

def season_label(s):  # 2014/2015 -> 2014/15
    a, b = s.split("/"); return f"{a}/{b[2:]}"
def result_text(m, side):
    hs, as_ = m["home_score"], m["away_score"]
    mine, theirs = (hs, as_) if side == "home" else (as_, hs)
    opp = m["away_team"]["away_team_name"] if side == "home" else m["home_team"]["home_team_name"]
    oar = CLUBS.get(opp, (opp,))[0]
    if mine > theirs: return f"فاز {mine}-{theirs} على {oar}"
    if mine < theirs: return f"خسر {mine}-{theirs} أمام {oar}"
    return f"تعادل {mine}-{theirs} مع {oar}"

cands = []
unmapped = collections.Counter()
for cid, (cname, seasons) in COMPS.items():
    for sid in seasons:
        f = sb / "data" / "matches" / str(cid) / f"{sid}.json"
        if not f.exists(): continue
        for m in json.loads(f.read_text(encoding="utf-8")):
            for side in ("home", "away"):
                club = m[f"{side}_team"][f"{side}_team_name"]
                opp = m["away_team" if side == "home" else "home_team"]["away_team_name" if side == "home" else "home_team_name"]
                if club not in CLUBS: continue
                cands.append(dict(match=m, side=side, club=club, opp=opp, comp=cname, cid=cid,
                                  season=season_label(m["season"]["season_name"])))
random.shuffle(cands)

used_match, used_text = set(), set()
used_key_count = collections.Counter()
count = collections.Counter()
chosen = []
for c in cands:
    if len(chosen) >= TARGET: break
    m = c["match"]; club = c["club"]; ar, league, fame = CLUBS[club]
    if count[club] >= CAP_CLUB.get(club, CAP[fame]): continue
    key = (club, c["season"], c["comp"])
    if used_key_count[key] >= 5: continue
    oar = CLUBS.get(c["opp"], (c["opp"],))[0]
    y, mo = m["match_date"][:4], int(m["match_date"][5:7])
    text = f"أي نادي هذا التشكيل؟ ({c['comp']} موسم {c['season']} — ضد {oar}، {MONTHS[mo-1]} {y})"
    if text in used_text: continue
    lf = sb / "data" / "lineups" / f"{m['match_id']}.json"
    if not lf.exists(): continue
    teams = json.loads(lf.read_text(encoding="utf-8"))
    team = next((t for t in teams if t["team_name"] == club), None)
    if not team: continue
    xi = starting_xi(team)
    if len(xi) != 11: continue
    bad = [co for _, co, _ in xi if not flag_code(co)]
    if bad:
        for b in bad: unmapped[b] += 1
        continue
    rows = to_rows(xi)
    used_match.add(m["match_id"]); used_key_count[key] += 1; used_text.add(text); count[club] += 1
    distinct = len({co for _, co, _ in xi})
    score = distinct + {"big": 3, "med": 1, "small": -1}[fame] + (1 if int(c["season"][:4]) >= 2015 else 0) + random.random()
    chosen.append(dict(text=text, club=club, answer=f"{ar} ({result_text(m, c['side'])})", rows=rows,
                       opp=oar, score=score, league=league, fame=fame, date=m["match_date"]))
if unmapped: print("جنسيات بدون علم:", dict(unmapped))
chosen.sort(key=lambda d: -d["score"])
n = len(chosen)
for i, d in enumerate(chosen):
    d["points"] = 200 if i < n // 3 else (400 if i < 2 * n // 3 else 600)
random.shuffle(chosen)
for i, d in enumerate(chosen, 1): d["id"] = f"{i:03d}"
print("عدد التشكيلات:", n, collections.Counter(d["points"] for d in chosen), "أندية:", len(count))
print(count.most_common(12))
if CHECK: sys.exit(0)

# خيارات خاطئة
by_league = collections.defaultdict(list)
for en, (ar, league, fame) in CLUBS.items():
    if fame in ("big", "med"): by_league[league].append(ar)
all_big = [ar for en, (ar, l, f) in CLUBS.items() if f == "big"]
ar_to_league = {ar: l for en, (ar, l, f) in CLUBS.items()}
for d in chosen:
    ans = d["answer"].split(" (")[0]
    lg = ar_to_league[ans]
    pool_same = [a for a in by_league[lg] if a != ans and a != d['opp']]
    pool_other = [a for a in all_big if a != ans and a != d['opp'] and ar_to_league[a] != lg]
    random.shuffle(pool_same); random.shuffle(pool_other)
    w = pool_same[:2] + pool_other[:1]
    if len(w) < 3: w += [a for a in all_big if a != ans and a != d['opp'] and a not in w][:3 - len(w)]
    d["wrong"] = w

# صور
from playwright.sync_api import sync_playwright
W, H, R = 1000, 533, 42
def flag_uri(code):
    return "data:image/svg+xml;base64," + base64.b64encode((flags_dir / f"{code}.svg").read_bytes()).decode()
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
out = root / "data" / "lineups"
out.mkdir(parents=True, exist_ok=True)
for old in out.glob("lineup-*.jpg"): old.unlink()
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": W, "height": H})
    for d in chosen:
        pg.set_content(page(d["rows"]))
        pg.screenshot(path=str(out / f"lineup-{d['id']}.jpg"), type="jpeg", quality=80)
    b.close()

# SQL
sql = ["-- فئة «تشكيلات»: صورة فيها أعلام جنسيات اللاعبين الـ 11 ويسأل: أي نادي؟",
       "-- مصدر التشكيلات والجنسيات: StatsBomb Open Data",
       "insert into public.categories (name, sort_order) values ('تشكيلات', 16) on conflict (name) do nothing;",
       "delete from public.questions where category = 'تشكيلات';",
       "insert into public.questions (category, points, question, answer, image_url) values"]
rows_sql = [f"  ('تشكيلات', {d['points']}, $q${d['text']}$q$, $q${d['answer']}$q$, 'data/lineups/lineup-{d['id']}.jpg')" for d in chosen]
sql.append(",\n".join(rows_sql) + ";")
(root / "data" / "lineups.sql").write_text("\n".join(sql) + "\n", encoding="utf-8")
dl = (root / "data" / "distractors.txt").read_text(encoding="utf-8").splitlines()
dl = [l for l in dl if not l.startswith("أي نادي هذا التشكيل؟")]
dl += ["\t".join([d["text"]] + d["wrong"]) for d in chosen]
(root / "data" / "distractors.txt").write_text("\n".join(dl) + "\n", encoding="utf-8")
(root / "tools" / "lineups.json").write_text(json.dumps(
    [{k: d[k] for k in ("id", "points", "text", "answer", "wrong", "rows")} for d in chosen],
    ensure_ascii=False, indent=1), encoding="utf-8")
print("تم")
