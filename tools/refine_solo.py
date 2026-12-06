"""تحسين خيارات المسابقة الفردية للفئات المولَّدة آلياً (تشكيلات، رقم اللاعب، مسيرة لاعب، جماد نبات إنسان).
يعدّل data/distractors.txt فقط. الاستخدام: python3 tools/refine_solo.py   (آمن للتكرار)"""
import re, random, collections, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
random.seed(11)
dp = root / "data/distractors.txt"
D = {}
order = []
for l in dp.read_text(encoding="utf-8").split("\n"):
    p = l.split("\t")
    if len(p) >= 4:
        D[p[0]] = p[1:]; order.append(p[0])
def rows(f):
    for m in re.finditer(r"\('([^']+)', (\d+), \$q\$(.*?)\$q\$, \$q\$(.*?)\$q\$", (root / "data" / f).read_text(encoding="utf-8"), re.S):
        yield m.group(1), int(m.group(2)), m.group(3), m.group(4)
short = lambda s: s.split("(")[0].strip()

# ---------- تشكيلات: أندية من نفس الدوري ----------
POOL = {
 "الفرنسي": "باريس سان جيرمان،مارسيليا،ليون،موناكو،ليل،نيس،رين،لانس،ستراسبورغ،نانت",
 "الإنجليزي": "مانشستر سيتي،مانشستر يونايتد،ليفربول،تشيلسي،أرسنال،توتنهام،إيفرتون،نيوكاسل يونايتد،أستون فيلا،ويست هام",
 "الإسباني": "ريال مدريد،برشلونة،أتلتيكو مدريد،إشبيلية،فالنسيا،فياريال،ريال سوسيداد،أتلتيك بيلباو،ريال بيتيس",
 "الألماني": "بايرن ميونخ،بوروسيا دورتموند،لايبزيغ،باير ليفركوزن،آينتراخت فرانكفورت،فولفسبورغ،شالكه،شتوتغارت",
 "الإيطالي": "يوفنتوس،ميلان،إنتر ميلان،نابولي،روما،لاتسيو،أتالانتا،فيورنتينا",
 "أبطال": "ريال مدريد،برشلونة،بايرن ميونخ،مانشستر سيتي،ليفربول،تشيلسي،يوفنتوس،إنتر ميلان،ميلان،أرسنال،باريس سان جيرمان،أتلتيكو مدريد،بوروسيا دورتموند",
}
n_l = 0
for c, p, q, a in rows("lineups.sql"):
    if q not in D: continue
    key = next((k for k in POOL if k in q.split("—")[0]), None)
    if not key: continue
    ans = short(a)
    pool = [x for x in POOL[key].split("،") if x != ans and x not in q]
    if len(pool) >= 3:
        D[q] = random.sample(pool, 3); n_l += 1

# ---------- رقم اللاعب: أرقام قريبة ومعقولة ----------
n_n = 0
for c, p, q, a in rows("numbers.sql"):
    if q not in D or not a.strip().isdigit(): continue
    v = int(a)
    lo, hi = (1, 30) if v <= 30 else (v - 12, v + 12)
    cands = [x for x in range(max(1, lo), hi + 1) if x != v]
    near = [x for x in cands if abs(x - v) <= 9] or cands
    # نفس نوع الرقم: لو الجواب 1 (حارس) نخلي الخيارات أرقام حراس شائعة
    if v in (1, 13, 25, 12, 30, 40): near = [x for x in (1, 12, 13, 25, 30, 31, 40, 26) if x != v]
    random.shuffle(near)
    D[q] = [str(x) for x in near[:3]]; n_n += 1

# ---------- مسيرة لاعب: لاعبون من نفس الجيل ----------
yr = lambda q: int(re.search(r"بدأ عام (\d{4})", q).group(1)) if re.search(r"بدأ عام (\d{4})", q) else None
car = [(q, a, yr(q)) for c, p, q, a in rows("careers.sql") if yr(q)]
n_c = 0
for q, a, y in car:
    if q not in D: continue
    pool = [x[1] for x in car if x[1] != a and abs(x[2] - y) <= 3]
    if len(pool) < 3: pool = [x[1] for x in car if x[1] != a and abs(x[2] - y) <= 6]
    pool = list(dict.fromkeys(pool)); random.shuffle(pool)
    if len(pool) >= 3: D[q] = pool[:3]; n_c += 1

# ---------- جماد نبات إنسان: حروف متشابهة شكلاً أو نطقاً ----------
GROUPS = ["بتثني", "جحخ", "دذ", "رز", "سشصض", "طظ", "عغ", "فق", "كل", "ةه", "مو"]
ALL = list("ابتثجحخدذرزسشصضطظعغفقكلمنهوي")
def conf(ch):
    g = next((x for x in GROUPS if ch in x), "")
    c = [x for x in g if x != ch]; random.shuffle(c)
    rest = [x for x in ALL if x != ch and x not in c]; random.shuffle(rest)
    return c + rest
n_j = 0
for c, p, q, a in rows("jamad.sql"):
    if q not in D: continue
    letters = [x.strip() for x in a.split("(")[0].split("،") if x.strip()]
    if len(letters) == 1:
        D[q] = conf(letters[0])[:3]
    else:
        out, tries = [], 0
        k = len(letters)
        while len(out) < 3 and tries < 300:
            tries += 1
            m = letters[:]
            n = len(out)
            # كل خيار يغيّر مواضع مختلفة، عشان الحروف المشتركة ما تدل على الجواب
            pos = [n % k] if k < 3 else sorted({n % k, (n + 1 + tries // 60) % k})
            for i in pos: m[i] = random.choice(conf(m[i])[:3])
            t = "، ".join(m)
            if t != "، ".join(letters) and t not in out: out.append(t)
        D[q] = list(out)
    n_j += 1

out = []
for l in dp.read_text(encoding="utf-8").split("\n"):
    p = l.split("\t")
    if len(p) >= 4 and p[0] in D:
        out.append("\t".join([p[0]] + D[p[0]][:3] + p[4:]))   # نحتفظ بعمود الجواب المختصر إن وُجد
    elif l.strip(): out.append(l)
dp.write_text("\n".join(out) + "\n", encoding="utf-8")
print("lineups", n_l, "numbers", n_n, "careers", n_c, "jamad", n_j)
