"""يطبّق مراجعة المسابقة الفردية: حذف أسئلة غامضة (tools/solo_delete.txt) وتوحيد الخيارات (tools/solo_fixes.txt).
يعدّل data/*.sql و data/distractors.txt ويكتب data/fixes.sql (حذف من قاعدة البيانات).
الاستخدام: python3 tools/apply_solo_fixes.py   (آمن للتكرار)"""
import re, glob, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
dp = root / "data/distractors.txt"
dl = [l for l in dp.read_text(encoding="utf-8").split("\n") if l.strip()]
dels = [l.strip() for l in (root / "tools/solo_delete.txt").read_text(encoding="utf-8").split("\n") if l.strip()]
fixes = [l.split("|") for l in (root / "tools/solo_fixes.txt").read_text(encoding="utf-8").split("\n") if l.strip()]
tup = re.compile(r"^  \('([^']+)', (\d+), \$q\$(.*?)\$q\$, \$q\$(.*?)\$q\$.*\)[,;]$")
deleted = []
for f in sorted(glob.glob(str(root / "data/*.sql"))):
    if f.endswith("fixes.sql"): continue
    lines = pathlib.Path(f).read_text(encoding="utf-8").split("\n")
    out, changed = [], False
    for ln in lines:
        m = tup.match(ln)
        if m and any(d in m.group(3) for d in dels):
            deleted.append((m.group(1), m.group(3))); changed = True; continue
        out.append(ln)
    if changed:
        idx = [i for i, l in enumerate(out) if tup.match(l)]
        for j, i in enumerate(idx):
            out[i] = out[i][:-1] + (";" if j == len(idx) - 1 else ",")
        pathlib.Path(f).write_text("\n".join(out), encoding="utf-8")
delq = {q for c, q in deleted}
dl = [l for l in dl if l.split("\t")[0] not in delq]
n = 0
for fx in fixes:
    key, corr, *ds = fx
    hit = [i for i, l in enumerate(dl) if key in l.split("\t")[0]]
    assert len(hit) == 1, (key, len(hit))
    q = dl[hit[0]].split("\t")[0]
    dl[hit[0]] = "\t".join([q] + ds[:3] + [corr]); n += 1
dp.write_text("\n".join(dl) + "\n", encoding="utf-8")
if deleted:
    s = ["-- حذف أسئلة غامضة أو غير مؤكدة (مراجعة المسابقة الفردية)"]
    for c, q in deleted: s.append(f"delete from public.questions where category = '{c}' and question = $q${q}$q$;")
    (root / "data/fixes.sql").write_text("\n".join(s) + "\n", encoding="utf-8")
print("deleted", len(deleted), "fixed", n)
