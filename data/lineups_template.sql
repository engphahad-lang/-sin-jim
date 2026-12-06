-- قالب فئة «تشكيلات» (صورة فيها 11 لاعب ويسأل: أي نادي؟)
-- عدّل القيم بين علامتي < > ثم شغّله في Supabase SQL Editor
-- الصورة تُحفظ في مجلد data/lineups/ بالمستودع، ويكون رابطها مثل: data/lineups/real-2026-01.jpg

insert into public.categories (name, sort_order)
values ('تشكيلات', 16)
on conflict (name) do nothing;

delete from public.questions where category = 'تشكيلات';

insert into public.questions (category, points, question, answer, image_url) values
  ('تشكيلات', 200, $q$أي نادي هذا التشكيل؟$q$, $q$<اسم النادي>$q$, 'data/lineups/<اسم-الصورة>.jpg'),
  ('تشكيلات', 400, $q$أي نادي هذا التشكيل؟$q$, $q$<اسم النادي>$q$, 'data/lineups/<اسم-الصورة>.jpg'),
  ('تشكيلات', 600, $q$أي نادي هذا التشكيل؟$q$, $q$<اسم النادي>$q$, 'data/lineups/<اسم-الصورة>.jpg');
