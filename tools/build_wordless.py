"""فئة «ولا كلمة»: السؤال = «النوع|الكلمة» (تظهر للممثل فقط بجواله)، والجواب الكلمة.
الاستخدام: python3 tools/build_wordless.py → data/wordless.sql"""
import pathlib, collections
root = pathlib.Path(__file__).resolve().parent.parent
CAT = "ولا كلمة"
rows = []
for line in (root / "tools/wordless_data.txt").read_text(encoding="utf-8").splitlines():
    if not line or line.startswith("#"): continue
    typ, tiers = line.split("|")
    for ti, grp in enumerate(tiers.split("//")):
        for w in grp.split("،"):
            w = w.strip()
            if w: rows.append((typ, w, (200, 400, 600)[ti]))
assert len({(t, w, p) for t, w, p in rows}) == len(rows)
sql = [f"-- فئة «{CAT}»: الممثل يمسح الكيو آر ويشوف الكلمة ويمثلها بدون كلام — {len(rows)} سؤال",
       f"insert into public.categories (name, sort_order) values ('{CAT}', 22) on conflict (name) do nothing;",
       f"delete from public.questions where category = '{CAT}';",
       "insert into public.questions (category, points, question, answer) values"]
sql.append(",\n".join(f"  ('{CAT}', {p}, $q${t}|{w}$q$, $q${w}$q$)" for t, w, p in rows) + ";")
(root / "data/wordless.sql").write_text("\n".join(sql) + "\n", encoding="utf-8")
print(len(rows), collections.Counter(p for _, _, p in rows))
