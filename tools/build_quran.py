"""فئة «القرآن الكريم»: من tools/quran_300.txt بعد المراجعة (حذف/تصحيح) وتوزيع الصعوبة.
الاستخدام: python3 tools/build_quran.py  → data/quran.sql + أسطر الخيارات الخاطئة في data/distractors.txt
"""
import re, random, pathlib, collections
root = pathlib.Path(__file__).resolve().parent.parent
random.seed(11)
CAT = "القرآن الكريم"
txt = (root / "tools/quran_300.txt").read_text(encoding="utf-8")
items = {}
for m in re.finditer(r"^(\d+)\. (.+)\nالإجابة: (.+)$", txt, re.M):
    items[int(m.group(1))] = [m.group(2).strip(), m.group(3).strip()]
assert len(items) == 300, len(items)

# ---- مراجعة: أسئلة محذوفة (غير مؤكدة أو مختلف فيها أو صياغتها ضعيفة أو مكررة) ----
DROP = {6, 17, 37, 63, 186, 191, 199, 252, 258, 259, 261, 262, 263, 265, 279, 280, 284, 285}
# ---- تصحيح صياغة/إجابات ----
FIX = {
 31: (None, "سورة النحل وسورة النمل"),
 32: (None, "سورة الفيل"),
 62: (None, "النبي إسماعيل عليه السلام (على الراجح، وقيل: إسحاق)"),
 79: (None, "الخضر عليه السلام (هو المشهور في كتب التفسير)"),
 86: (None, "بلقيس (اسمها في كتب التفسير)"),
 90: (None, "حبيب النجار (كما في كتب التفسير)"),
 92: (None, "عُزير (على أشهر الأقوال)"),
 161: (None, "الموز (على قول بعض المفسرين)"),
 168: ("ما هي الأطعمة الخمسة التي طلبها بنو إسرائيل من موسى بدلاً من المنّ والسلوى؟", "البقل والقثاء والفوم والعدس والبصل"),
 176: (None, "نهر في فلسطين (قيل: نهر الأردن)"),
 239: ("ما هي الكلمة التي نهى القرآن عن قولها للوالدين عند الكبر؟", None),
 246: ("ما هي الأوقات الثلاثة التي أمر القرآن الخدم والأطفال بالاستئذان فيها قبل الدخول؟", "قبل صلاة الفجر، وحين وضع الثياب من الظهيرة، وبعد صلاة العشاء"),
 298: ("من هي أم المؤمنين التي نزلت براءتها من فوق سبع سماوات في حادثة الإفك؟", None),
 243: ("ما هي الطاعة التي قرنها الله بطاعته وطاعة رسوله في سورة النساء؟", None),
 1: (None, "30 جزءاً"),
}
# ---- الصعوبة: سهل = 200، صعب = 600، والباقي 400 ----
EASY = {1,2,3,9,10,11,12,13,14,15,16,18,21,26,27,29,30,33,51,53,54,55,56,57,58,59,60,72,77,78,80,81,82,85,87,88,89,97,
        101,103,105,106,114,126,128,150,149,151,152,154,155,156,158,162,164,165,170,171,172,180,192,208,209,274,300,
        202,203,207,225,236,238,271,272,287,288,94,95,96,64,65,66,69,55,175,182,196,197,167}
HARD = {4,5,19,22,24,25,28,31,35,36,38,41,42,43,46,47,48,50,62,73,76,79,83,90,91,92,98,99,102,109,112,119,121,122,124,
        132,134,135,136,140,141,143,144,146,147,148,159,161,163,166,168,173,174,176,177,178,184,187,193,194,195,198,206,
        212,214,215,217,218,219,221,224,244,246,251,253,254,255,256,257,260,264,266,268,269,270,273,276,277,278,281,282,
        283,286,289,290,291,292,293,294,296,297,299}
MED = {5,19,24,25,28,38,43,46,47,48,50,73,76,83,98,99,102,109,206,212,251,264,266,282,291,297}
HARD -= MED
rows = []
for n in sorted(items):
    if n in DROP: continue
    q, a = items[n]
    if n in FIX:
        fq, fa = FIX[n]
        q = fq or q; a = fa or a
    a = a.rstrip(".").strip()
    pts = 200 if n in EASY and n not in HARD else 600 if n in HARD else 400
    rows.append(dict(n=n, q=q, a=a, pts=pts))
cnt = collections.Counter(r["pts"] for r in rows)
print(len(rows), dict(cnt))

# ---- خيارات خاطئة للأنواع الواضحة ----
SURAHS = "البقرة آل_عمران النساء المائدة الأنعام الأعراف الأنفال التوبة يونس هود يوسف الرعد إبراهيم الحجر النحل الإسراء الكهف مريم طه الأنبياء الحج المؤمنون النور الفرقان الشعراء النمل القصص العنكبوت لقمان السجدة الأحزاب سبأ فاطر يس الصافات ص الزمر غافر فصلت الشورى الزخرف الدخان الجاثية الأحقاف محمد الفتح الحجرات ق الذاريات الطور النجم القمر الرحمن الواقعة الحديد المجادلة الحشر الممتحنة الصف الجمعة المنافقون التغابن الطلاق التحريم الملك القلم الحاقة المعارج نوح الجن المزمل المدثر القيامة الإنسان المرسلات النبأ النازعات عبس التكوير الانفطار المطففين الانشقاق البروج الطارق الأعلى الغاشية الفجر البلد الشمس الليل الضحى الشرح التين العلق القدر البينة الزلزلة العاديات القارعة التكاثر العصر الهمزة الفيل قريش الماعون الكوثر الكافرون النصر المسد الإخلاص الفلق الناس".replace("_", " ").split()
PROPHETS = "آدم إدريس نوح هود صالح إبراهيم لوط إسماعيل إسحاق يعقوب يوسف أيوب شعيب موسى هارون داوود سليمان إلياس اليسع يونس زكريا يحيى عيسى".split()
def nums(a):
    m = re.match(r"(\d+)(.*)", a)
    n, rest = int(m.group(1)), m.group(2)
    cand = [n * 2, max(1, n // 2), n + 10, n - 10, n + 1, n - 1, n + 2, n - 2, n + 5, n - 5, n * 3]
    cand = [c for c in dict.fromkeys(cand) if c > 0 and c != n]
    if n <= 10: cand = [c for c in cand if abs(c - n) <= 3] or cand
    random.shuffle(cand)
    return [str(c) + rest.split("(")[0].rstrip() for c in cand[:3]]
def short(a): return a.split("(")[0].strip()
dl = []
for r in rows:
    a = r["a"]; w = None
    if a.startswith("سورة ") and " و" not in short(a) and "وردت" not in a:
        correct = short(a).replace("سورة ", "")
        pool = [s for s in SURAHS if s != correct and s not in r["q"]]
        random.shuffle(pool); w = ["سورة " + s for s in pool[:3]]
    elif a.startswith("النبي "):
        correct = short(a).split(" عليه")[0].replace("النبي ", "")
        pool = [s for s in PROPHETS if s != correct]; random.shuffle(pool); w = ["النبي " + s for s in pool[:3]]
    elif re.match(r"\d+", a):
        w = nums(a)
    if w and len(w) == 3: dl.append("\t".join([r["q"]] + w))

# ---- كتابة الملفات ----
sql = [f"-- فئة «{CAT}» ({len(rows)} سؤال، بعد المراجعة) — {dict(cnt)}",
       f"insert into public.categories (name, sort_order) values ('{CAT}', 20) on conflict (name) do nothing;",
       f"delete from public.questions where category = '{CAT}';",
       "insert into public.questions (category, points, question, answer) values"]
sql.append(",\n".join(f"  ('{CAT}', {r['pts']}, $q${r['q']}$q$, $q${r['a']}$q$)" for r in rows) + ";")
(root / "data/quran.sql").write_text("\n".join(sql) + "\n", encoding="utf-8")
qs = {r["q"] for r in rows}
old = (root / "data/distractors.txt").read_text(encoding="utf-8").splitlines()
old = [l for l in old if l.split("\t")[0] not in qs]
(root / "data/distractors.txt").write_text("\n".join(old + dl) + "\n", encoding="utf-8")
print("distractor lines:", len(dl))
