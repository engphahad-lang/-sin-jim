"""يضيف خيارات القرآن الكريم (tools/quran_opts.txt) إلى data/distractors.txt.
السطر: رقم|الجواب المختصر|خاطئ1|خاطئ2|خاطئ3 — الرقم = ترتيب السؤال بين أسئلة القرآن التي ما لها خيارات.
الاستخدام: python3 tools/apply_quran_opts.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
dp = root / "data/distractors.txt"
lines = dp.read_text(encoding="utf-8").split("\n")
have = {l.split("\t")[0] for l in lines if l.count("\t") >= 3}
qs = []
for m in re.finditer(r"\('([^']+)', (\d+), \$q\$(.*?)\$q\$, \$q\$(.*?)\$q\$", (root / "data/quran.sql").read_text(encoding="utf-8"), re.S):
    if m.group(3) not in have: qs.append(m.group(3))
opts = [l.split("|") for l in (root / "tools/quran_opts.txt").read_text(encoding="utf-8").split("\n") if l.strip()]
assert len(opts) == len(qs), (len(opts), len(qs))
new = ["\t".join([qs[int(o[0]) - 1], o[2], o[3], o[4], o[1]]) for o in opts]
lines = [l for l in lines if l.strip()] + new
dp.write_text("\n".join(lines) + "\n", encoding="utf-8")
print("added", len(new))
