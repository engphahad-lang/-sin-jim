"""فئة «عيون اللاعب»: صورة اللاعب مغطاة ما عدا العيون (تُحمَّل من media.api-sports.io) والمشارك يجاوب اسمه.
القوائم والأرقام من renderfoot.com (موسم 2026/27). الاستخدام: python3 tools/build_players.py
"""
import collections, pathlib, random
root = pathlib.Path(__file__).resolve().parent.parent
random.seed(7)
rows = []
for l in (root / "tools/players_data.txt").read_text(encoding="utf-8").splitlines():
    if not l[:1].isdigit(): continue
    i, n, c, num, pts = l.split("|"); rows.append(dict(id=i, name=n, club=c, num=num, pts=int(pts)))
LEAGUE = {}
for c in "أرسنال ليفربول مانشستر سيتي مانشستر يونايتد تشيلسي توتنهام نيوكاسل أستون فيلا".split(" ") if False else []: pass
EN = {"أرسنال","ليفربول","مانشستر سيتي","مانشستر يونايتد","تشيلسي","توتنهام","نيوكاسل","أستون فيلا"}
IT = {"يوفنتوس","نابولي","روما","أتالانتا","لاتسيو","فيورنتينا","إنتر ميلان","ميلان"}
league = lambda c: "الدوري الإنجليزي" if c in EN else "الدوري الإيطالي" if c in IT else "الدوري الإسباني"
# اختيار 200: كل فئة 200 + عيّنة من 400 و 600 موزعة على الأندية
by = collections.defaultdict(list)
for r in rows: by[r["pts"]].append(r)
for k in by: random.shuffle(by[k])
chosen = by[200] + by[400][:88]
need = 200 - len(chosen)
chosen += by[600][:need]
# نص السؤال (فريد لكل نقاط)
seen, final = set(), []
for k, r in enumerate(chosen, 1):
    # نص السؤال فريد (تطلبه اللعبة) بإضافة رمز غير مرئي، فيظهر للاعبين «من هذا اللاعب؟» فقط
    t = "من هذا اللاعب؟" + "".join("\u200b" if (k >> b) & 1 else "\u200c" for b in range(8))
    if (r["pts"], t) in seen: continue
    seen.add((r["pts"], t)); r["text"] = t; final.append(r)
pool = collections.defaultdict(list)
for r in rows: pool[r["club"]].append(r["name"])
allnames = [r["name"] for r in rows]
for r in final:
    w = [x for x in pool[r["club"]] if x != r["name"]]; random.shuffle(w); w = w[:3]
    if len(w) < 3:
        others = [x for x in allnames if x != r["name"] and x not in w]; random.shuffle(others); w += others[:3 - len(w)]
    r["wrong"] = w
sql = ["-- فئة «عيون اللاعب»: صور اللاعبين (تُحمَّل من media.api-sports.io) — موسم 2026/27 من renderfoot.com",
       "delete from public.questions where category = 'من هذا اللاعب؟';",
       "delete from public.categories where name = 'من هذا اللاعب؟';",
       "insert into public.categories (name, sort_order) values ('عيون اللاعب', 19) on conflict (name) do nothing;",
       "delete from public.questions where category = 'عيون اللاعب';",
       "insert into public.questions (category, points, question, answer, image_url) values"]
sql.append(",\n".join(f"  ('عيون اللاعب', {r['pts']}, $q${r['text']}$q$, $q${r['name']}$q$, 'https://media.api-sports.io/football/players/{r['id']}.png#eyes{ {200:1,400:2,600:3}[r['pts']] }')" for r in final) + ";")
(root / "data/players.sql").write_text("\n".join(sql) + "\n", encoding="utf-8")
dl = [l for l in (root / "data/distractors.txt").read_text(encoding="utf-8").splitlines() if not l.startswith(("من هذا اللاعب؟", "من صاحب هذه العيون؟ (يلعب في", "من هذا اللاعب؟ (يلعب في"))]
dl += ["\t".join([r["text"]] + r["wrong"]) for r in final]
(root / "data/distractors.txt").write_text("\n".join(dl) + "\n", encoding="utf-8")
print(len(final), collections.Counter(r["pts"] for r in final))
