"""يبني فئة «مسيرة لاعب»: صورة بمحطات اللاعب (شارات مرسومة بألوان الأندية + السنوات + علم الجنسية).
المسارات مأخوذة من صفحات ويكيبيديا (قسم المسيرة الاحترافية). الاستخدام: python3 tools/build_careers.py <flags-1x1-dir>
"""
import base64, pathlib, random, sys
root = pathlib.Path(__file__).resolve().parent.parent
FL = pathlib.Path(sys.argv[1]); random.seed(11)
# شعارات الأندية الحقيقية من مستودع luukhopman/football-logos (اختياري: وسيط ثانٍ = مجلد المستودع)
import re, unicodedata
LOGOS = {}
if len(sys.argv) > 2:
    LR = pathlib.Path(sys.argv[2])
    def _norm(x):
        x = unicodedata.normalize("NFKD", x).encode("ascii", "ignore").decode().lower()
        x = re.sub(r"\b(fc|cf|ac|as|sc|fk|sk|afc|sv|us|ssc|rc|ud|cd|1|1899|1909|1907|1846|bsc|club|de|calcio|1913)\b", "", x)
        return re.sub(r"[^a-z0-9]", "", x)
    files = {}
    for d in [LR / "logos"] + sorted((LR / "history").glob("*"), reverse=True):   # الأحدث أولاً
        for f in d.rglob("*.png"): files.setdefault(f.stem, f)
    idx = {}
    for st, f in files.items(): idx.setdefault(_norm(st), f)
    MAN = {"Lille":"LOSC Lille","Lyon":"Olympique Lyon","Nice":"OGC Nice","Rennes":"Stade Rennais FC","Reims":"Stade Reims","Tottenham":"Tottenham Hotspur",
      "Newcastle":"Newcastle United","Wolves":"Wolverhampton Wanderers","Real Betis":"Real Betis Balompié","Genk":"KRC Genk","Twente":"FC Twente Enschede",
      "Zenit":"Zenit St. Petersburg","Gladbach":"Borussia Mönchengladbach","Deportivo":"Deportivo A Coruña","Partizan":"FK Partizan Belgrade","Hamburg":"Hamburger SV"}
    def find(en):
        if en in MAN and MAN[en] in files: return files[MAN[en]]
        n = _norm(en)
        if n in idx: return idx[n]
        import difflib
        c = difflib.get_close_matches(n, list(idx), 1, 0.82)
        return idx[c[0]] if c else None
# اسم النادي: (لون1, لون2)
K = {"برشلونة":("#a50044","#004d98"),"باريس سان جيرمان":("#004170","#da291c"),"إنتر ميامي":("#f7b5cd","#231f20"),
"سبورتينغ لشبونة":("#00805a","#ffffff"),"مانشستر يونايتد":("#da291c","#fbe122"),"ريال مدريد":("#ffffff","#febe10"),
"يوفنتوس":("#111111","#ffffff"),"النصر":("#f6d51b","#1c3f94"),"سانتوس":("#ffffff","#111111"),"الهلال":("#0b4ea2","#ffffff"),
"مالمو":("#8fc8ee","#ffffff"),"أياكس":("#d2122e","#ffffff"),"إنتر ميلان":("#0a4aa6","#111111"),"ميلان":("#d0021b","#111111"),
"إل إيه غالاكسي":("#00245d","#ffd200"),"ميتز":("#8b1538","#ffffff"),"ريد بول سالزبورغ":("#e30613","#ffffff"),
"ساوثهامبتون":("#d71920","#ffffff"),"ليفربول":("#c8102e","#00b2a9"),"بايرن ميونخ":("#dc052d","#0066b2"),
"لوهافر":("#69b3e7","#1c3f94"),"ليستر سيتي":("#003090","#fdbe11"),"مانشستر سيتي":("#6cabdd","#ffffff"),"الأهلي":("#0a7a3d","#ffffff"),
"ليون":("#1c3f94","#da291c"),"الاتحاد":("#fcd116","#111111"),"المقاولون العرب":("#e07b00","#ffffff"),"بازل":("#d4001f","#1c3f94"),
"تشيلسي":("#034694","#ffffff"),"فيورنتينا":("#482e92","#ffffff"),"روما":("#8e1f2f","#f0bc42"),"بولوني":("#c8102e","#ffffff"),
"كان":("#1c3f94","#ffffff"),"فيغيريينسي":("#111111","#ffffff"),"هوفنهايم":("#1961ac","#ffffff"),"موناكو":("#e30613","#ffffff"),
"إيفرتون":("#003399","#ffffff"),"دي سي يونايتد":("#111111","#e30613"),"ديربي كاونتي":("#ffffff","#111111"),
"غريميو":("#0d80bf","#111111"),"كيريتارو":("#00539f","#ffffff"),"فلامنغو":("#d4001f","#111111"),"أتلتيكو مينيرو":("#111111","#ffffff"),
"فلومينينسي":("#7a1530","#00734a"),"أرسنال":("#ef0107","#ffffff"),"نيويورك ريد بولز":("#ed1e36","#ffffff"),
"ناسيونال":("#ffffff","#1c3f94"),"غرونينغن":("#00954f","#ffffff"),"أتلتيكو مدريد":("#cb3524","#ffffff"),
"السد":("#8a1538","#ffffff"),"شالكه":("#004d9d","#ffffff"),"نيويورك كوزموس":("#0b2d6a","#ffffff"),"خنك":("#1c3f94","#ffffff"),
"نابولي":("#12a0d7","#ffffff"),"ريمس":("#d4001f","#ffffff"),"رين":("#e30613","#111111"),"شيربورغ":("#d4001f","#ffffff"),
"الشباب":("#ffffff","#111111"),"هايدوك سبليت":("#ffffff","#1c3f94"),"إشبيلية":("#ffffff","#d4001f"),"روزاريو سنترال":("#f7d117","#1c3f94"),
"بنفيكا":("#e30613","#ffffff"),"ليل":("#d4001f","#1c3f94"),"توتنهام":("#ffffff","#132257"),"لوس أنجلوس إف سي":("#111111","#c39e6d"),
"ليخ بوزنان":("#1c3f94","#ffffff"),"بوروسيا دورتموند":("#fde100","#111111"),"ساو باولو":("#e30613","#111111"),"أورلاندو سيتي":("#6a3d9a","#ffffff"),
"لو مان":("#f7d117","#d4001f"),"غانغون":("#d4001f","#111111"),"مارسيليا":("#2faee0","#ffffff"),"شنغهاي شينخوا":("#1c3f94","#ffffff"),
"غلطة سراي":("#a90432","#fdb912"),"مونتريال إمباكت":("#111111","#0b5fa5"),"فينيكس رايزنغ":("#e30613","#111111"),
"مايوركا":("#e20613","#111111"),"أنجي":("#111111","#ffffff"),"أنطاليا سبور":("#d4001f","#ffffff"),"قطر إس سي":("#8a1538","#ffffff"),
"أولمبياكوس":("#d4001f","#ffffff"),"متالورغ دونيتسك":("#f7a600","#111111"),"بيفرن":("#fcd116","#111111"),"تشينغداو":("#c8102e","#ffffff"),
"ريال سوسيداد":("#0067b1","#ffffff"),"فولفسبورغ":("#65b32e","#ffffff"),"فيردر بريمن":("#1d9053","#ffffff"),"دينامو زغرب":("#1c3f94","#ffffff"),
"بوردو":("#1c3f94","#ffffff"),"وست هام":("#7a263a","#1bb1e7"),"كورينثيانز":("#ffffff","#111111"),"بوكا جونيورز":("#0a3d91","#fcd116"),
"باليرمو":("#f4a6c1","#111111"),"دانوبيو":("#ffffff","#111111"),"فالنسيا":("#ffffff","#111111"),"AC":("#fff","#000")}
# (الاسم, الدولة (علم), المستوى, [(نادي, سنة البداية, نهاية|None|"")])
P = [
("ليونيل ميسي","ar",200,[("برشلونة",2004,2021),("باريس سان جيرمان",2021,2023),("إنتر ميامي",2023,None)]),
("كريستيانو رونالدو","pt",200,[("سبورتينغ لشبونة",2002,2003),("مانشستر يونايتد",2003,2009),("ريال مدريد",2009,2018),("يوفنتوس",2018,2021),("مانشستر يونايتد",2021,2022),("النصر",2023,None)]),
("نيمار","br",200,[("سانتوس",2009,2013),("برشلونة",2013,2017),("باريس سان جيرمان",2017,2023),("الهلال",2023,2025),("سانتوس",2025,None)]),
("كيليان مبابي","fr",200,[("موناكو",2015,2018),("باريس سان جيرمان",2017,2024),("ريال مدريد",2024,None)]),
("زلاتان إبراهيموفيتش","se",200,[("مالمو",1999,2001),("أياكس",2001,2004),("يوفنتوس",2004,2006),("إنتر ميلان",2006,2009),("برشلونة",2009,2011),("ميلان",2010,2012),("باريس سان جيرمان",2012,2016),("مانشستر يونايتد",2016,2018),("إل إيه غالاكسي",2018,2019),("ميلان",2019,2023)]),
("رونالدينيو","br",200,[("غريميو",1998,2001),("باريس سان جيرمان",2001,2003),("برشلونة",2003,2008),("ميلان",2008,2011),("فلامنغو",2011,2012),("أتلتيكو مينيرو",2012,2014),("كيريتارو",2014,2015),("فلومينينسي",2015,2015)]),
("ديفيد بيكهام","gb-eng",200,[("مانشستر يونايتد",1992,2003),("ريال مدريد",2003,2007),("إل إيه غالاكسي",2007,2012),("ميلان",2009,2010),("باريس سان جيرمان",2013,2013)]),
("واين روني","gb-eng",200,[("إيفرتون",2002,2004),("مانشستر يونايتد",2004,2017),("إيفرتون",2017,2018),("دي سي يونايتد",2018,2019),("ديربي كاونتي",2020,2021)]),
("تييري هنري","fr",200,[("موناكو",1994,1999),("يوفنتوس",1999,1999),("أرسنال",1999,2007),("برشلونة",2007,2010),("نيويورك ريد بولز",2010,2014)]),
("زين الدين زيدان","fr",200,[("كان",1989,1992),("بوردو",1992,1996),("يوفنتوس",1996,2001),("ريال مدريد",2001,2006)]),
("محمد صلاح","eg",200,[("المقاولون العرب",2010,2012),("بازل",2012,2014),("تشيلسي",2014,2016),("فيورنتينا",2015,2015),("روما",2015,2017),("ليفربول",2017,None)]),
("كريم بنزيما","fr",200,[("ليون",2004,2009),("ريال مدريد",2009,2023),("الاتحاد",2023,None)]),
("لويس سواريز","uy",400,[("ناسيونال",2005,2006),("غرونينغن",2006,2007),("أياكس",2007,2011),("ليفربول",2011,2014),("برشلونة",2014,2020),("أتلتيكو مدريد",2020,2022),("غريميو",2023,2023),("إنتر ميامي",2024,None)]),
("ساديو ماني","sn",400,[("ميتز",2011,2012),("ريد بول سالزبورغ",2012,2014),("ساوثهامبتون",2014,2016),("ليفربول",2016,2022),("بايرن ميونخ",2022,2023),("النصر",2023,None)]),
("رياض محرز","dz",400,[("لوهافر",2011,2014),("ليستر سيتي",2014,2018),("مانشستر سيتي",2018,2023),("الأهلي",2023,None)]),
("نغولو كانتي","fr",400,[("بولوني",2012,2013),("كان",2013,2015),("ليستر سيتي",2015,2016),("تشيلسي",2016,2023),("الاتحاد",2023,None)]),
("كيفن دي بروين","be",400,[("خنك",2008,2012),("تشيلسي",2012,2014),("فيردر بريمن",2012,2013),("فولفسبورغ",2014,2015),("مانشستر سيتي",2015,2025),("نابولي",2025,None)]),
("لوكا مودريتش","hr",400,[("دينامو زغرب",2003,2008),("توتنهام",2008,2012),("ريال مدريد",2012,2025),("ميلان",2025,None)]),
("إدين هازارد","be",400,[("ليل",2007,2012),("تشيلسي",2012,2019),("ريال مدريد",2019,2023)]),
("غاريث بيل","gb-wls",400,[("ساوثهامبتون",2006,2007),("توتنهام",2007,2013),("ريال مدريد",2013,2022),("لوس أنجلوس إف سي",2022,2023)]),
("روبرت ليفاندوفسكي","pl",400,[("ليخ بوزنان",2008,2010),("بوروسيا دورتموند",2010,2014),("بايرن ميونخ",2014,2022),("برشلونة",2022,None)]),
("كاكا","br",400,[("ساو باولو",2000,2003),("ميلان",2003,2009),("ريال مدريد",2009,2013),("ميلان",2013,2014),("أورلاندو سيتي",2014,2017)]),
("ديدييه دروغبا","ci",400,[("لو مان",1998,2002),("غانغون",2002,2003),("مارسيليا",2003,2004),("تشيلسي",2004,2012),("شنغهاي شينخوا",2012,2013),("غلطة سراي",2013,2014),("تشيلسي",2014,2015),("مونتريال إمباكت",2015,2016),("فينيكس رايزنغ",2017,2018)]),
("صامويل إيتو","cm",400,[("ريال مدريد",1997,2000),("مايوركا",2000,2004),("برشلونة",2004,2009),("إنتر ميلان",2009,2011),("أنجي",2011,2013),("تشيلسي",2013,2014),("إيفرتون",2014,2015),("أنطاليا سبور",2015,2018),("قطر إس سي",2018,2019)]),
("أنطوان غريزمان","fr",400,[("ريال سوسيداد",2009,2014),("أتلتيكو مدريد",2014,2019),("برشلونة",2019,2022),("أتلتيكو مدريد",2022,None)]),
("بول بوغبا","fr",400,[("مانشستر يونايتد",2011,2012),("يوفنتوس",2012,2016),("مانشستر يونايتد",2016,2022),("يوفنتوس",2022,2024)]),
("أنخل دي ماريا","ar",400,[("روزاريو سنترال",2005,2007),("بنفيكا",2007,2010),("ريال مدريد",2010,2014),("مانشستر يونايتد",2014,2015),("باريس سان جيرمان",2015,2022),("يوفنتوس",2022,2023),("بنفيكا",2023,2025)]),
("تشافي هرنانديز","es",600,[("برشلونة",1998,2015),("السد",2015,2019)]),
("راؤول غونزاليس","es",600,[("ريال مدريد",1994,2010),("شالكه",2010,2012),("السد",2012,2014),("نيويورك كوزموس",2015,2015)]),
("روبرتو فيرمينو","br",600,[("فيغيريينسي",2009,2011),("هوفنهايم",2011,2015),("ليفربول",2015,2023),("الأهلي",2023,2025),("السد",2025,None)]),
("كاليدو كوليبالي","sn",600,[("ميتز",2010,2012),("خنك",2012,2014),("نابولي",2014,2022),("تشيلسي",2022,2023),("الهلال",2023,None)]),
("إدوار ميندي","sn",600,[("شيربورغ",2011,2014),("ريمس",2016,2019),("رين",2019,2020),("تشيلسي",2020,2023),("الأهلي",2023,None)]),
("إيفان راكيتيتش","hr",600,[("بازل",2005,2007),("شالكه",2007,2011),("إشبيلية",2011,2014),("برشلونة",2014,2020),("إشبيلية",2020,2024),("الشباب",2024,2024),("هايدوك سبليت",2024,2025)]),
("يايا توريه","ci",600,[("بيفرن",2001,2003),("متالورغ دونيتسك",2003,2005),("أولمبياكوس",2005,2006),("موناكو",2006,2007),("برشلونة",2007,2010),("مانشستر سيتي",2010,2018),("أولمبياكوس",2018,2018),("تشينغداو",2019,2019)]),
("كارلوس تيفيز","ar",600,[("بوكا جونيورز",2001,2004),("كورينثيانز",2005,2006),("وست هام",2006,2007),("مانشستر يونايتد",2007,2009),("مانشستر سيتي",2009,2013),("يوفنتوس",2013,2015),("بوكا جونيورز",2015,2016),("شنغهاي شينخوا",2016,2018),("بوكا جونيورز",2018,2021)]),
("إيدينسون كافاني","uy",600,[("دانوبيو",2005,2007),("باليرمو",2007,2010),("نابولي",2010,2013),("باريس سان جيرمان",2013,2020),("مانشستر يونايتد",2020,2022),("فالنسيا",2022,2023),("بوكا جونيورز",2023,None)]),
]
# بقية اللاعبين من ملف careers_more.txt (من المعرفة العامة — راجعها قبل النشر)
for line in (root / "tools" / "careers_more.txt").read_text(encoding="utf-8").splitlines():
    if not line.strip(): continue
    nm, fl, pt, cs = line.split("|"); cl = []
    for part in cs.split(";"):
        club, span = part.strip().rsplit(" ", 1); a, b = span.split("-")
        cl.append((club, int(a), int(b) if b and int(b) < 2026 else None))
    P.append((nm, fl, int(pt), cl))
import colorsys, zlib
for _,_,_,cl in P:
    for c,_,_ in cl:
        if c not in K:
            h = (zlib.crc32(c.encode()) % 360) / 360
            r,g,b = colorsys.hls_to_rgb(h, .35, .6); K[c] = ("#%02x%02x%02x" % (int(r*255),int(g*255),int(b*255)), "#ffffff")
            print("لون احتياطي:", c)
def yr(a, b): return f"{a}–" if b is None else (f"{a}" if a == b else f"{a}–{b}")
EN = dict(l.strip().split("=", 1) for l in (root / "tools" / "clubs_en.txt").read_text(encoding="utf-8").splitlines() if "=" in l)
def card(c, a, b):
    c1, c2 = K[c]; en = EN[c]
    lg = LOGOS.get(en)
    if lg:
        return f'<div class="cl"><div style="height:125px;display:flex;align-items:center;justify-content:center"><img src="{lg}" style="max-height:122px;max-width:104px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.5))"></div><div class="n">{en}</div><div class="y">{yr(a,b)}</div></div>'
    return f'''<div class="cl"><svg viewBox="0 0 100 120" width="104" height="125"><defs><clipPath id="c"><path d="M8 8 H92 V62 Q92 100 50 116 Q8 100 8 62 Z"/></clipPath></defs>
<g clip-path="url(#c)"><rect width="100" height="120" fill="{c1}"/><polygon points="0,70 100,20 100,60 0,110" fill="{c2}" opacity=".9"/><circle cx="50" cy="52" r="15" fill="#fff" opacity=".92"/><text x="50" y="59" text-anchor="middle" font-size="22" font-weight="900" fill="#222" font-family="Arial,sans-serif">{en[0].upper()}</text></g>
<path d="M8 8 H92 V62 Q92 100 50 116 Q8 100 8 62 Z" fill="none" stroke="#fff" stroke-width="4"/></svg><div class="n">{en}</div><div class="y">{yr(a,b)}</div></div>'''
def html(cl, flag):
    uri = "data:image/svg+xml;base64," + base64.b64encode((FL / f"{flag}.svg").read_bytes()).decode()
    n = len(cl); cols = n if n <= 4 else (3 if n in (5, 6) else 4 if n <= 8 else 5 if n <= 10 else 6)
    cards = "".join(card(*x) for x in cl)
    return f'''<html><body style="margin:0"><div style="width:1000px;height:600px;box-sizing:border-box;background:linear-gradient(135deg,#17205a,#0b0f33);position:relative;font-family:'Noto Naskh Arabic','Noto Sans Arabic','DejaVu Sans',Arial,sans-serif;direction:rtl;color:#fff;padding:28px 28px 20px">
<img src="{uri}" style="position:absolute;top:18px;left:22px;width:62px;height:62px;border-radius:50%;border:3px solid #fff;object-fit:cover">
<div style="font-size:26px;font-weight:700;text-align:center;color:#ffd35c;margin-bottom:6px">مسيرة لاعب — من هو؟</div>
<div style="direction:ltr;display:grid;grid-template-columns:repeat({cols},1fr);gap:10px 4px;justify-items:center;align-content:center;height:490px">{cards}</div>
<style>.cl{{text-align:center;width:100%}}.n{{font-size:25px;font-weight:800;margin-top:4px;line-height:1.15;font-family:Arial,'DejaVu Sans',sans-serif;direction:ltr}}.y{{font-size:27px;color:#ffd35c;font-weight:800;direction:ltr;font-family:Arial,'DejaVu Sans',sans-serif;margin-top:2px}}</style></div></body></html>'''
if len(sys.argv) > 2:
    for en in sorted(set(EN.values())):
        f = find(en)
        if f: LOGOS[en] = "data:image/png;base64," + base64.b64encode(f.read_bytes()).decode()
    print("شعارات حقيقية:", len(LOGOS), "من", len(set(EN.values())), "ناقص:", sorted(set(EN.values()) - set(LOGOS)))
out = root / "data" / "careers"; out.mkdir(parents=True, exist_ok=True)
for o in out.glob("career-*.jpg"): o.unlink()
rows, seen = [], set()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1000, "height": 600}, device_scale_factor=1.5)
    for i, (name, flag, pts, cl) in enumerate(P, 1):
        pg.set_content(html(cl, flag)); pg.screenshot(path=str(out / f"career-{i:03d}.jpg"), type="jpeg", quality=84)
        text = f"من هو اللاعب صاحب هذه المسيرة؟ (بدأ عام {cl[0][1]} وله {len(cl)} محطات)"
        if (pts, text) in seen: text = text[:-1] + f"، أولها {cl[0][0]})"
        assert (pts, text) not in seen, text; seen.add((pts, text))
        rows.append((i, name, pts, text))
    b.close()
names = [r[1] for r in rows]; tiers = {r[1]: r[2] for r in rows}
sql = ["-- فئة «مسيرة لاعب»: محطات اللاعب وسنواتها (من صفحات ويكيبيديا)، والمشارك يخمّن اللاعب",
       "insert into public.categories (name, sort_order) values ('مسيرة لاعب', 18) on conflict (name) do nothing;",
       "delete from public.questions where category = 'مسيرة لاعب';",
       "insert into public.questions (category, points, question, answer, image_url) values"]
sql.append(",\n".join(f"  ('مسيرة لاعب', {pts}, $q${t}$q$, $q${n}$q$, 'data/careers/career-{i:03d}.jpg')" for i, n, pts, t in rows) + ";")
(root / "data" / "careers.sql").write_text("\n".join(sql) + "\n", encoding="utf-8")
PFX = "من هو اللاعب صاحب هذه المسيرة؟"
dl = [l for l in (root / "data" / "distractors.txt").read_text(encoding="utf-8").splitlines() if not l.startswith(PFX)]
for i, n, pts, t in rows:
    pool = [x for x in names if x != n]; random.shuffle(pool)
    dl.append("\t".join([t] + pool[:3]))
(root / "data" / "distractors.txt").write_text("\n".join(dl) + "\n", encoding="utf-8")
print(len(rows), "questions", {k: sum(1 for r in rows if r[2] == k) for k in (200, 400, 600)})
