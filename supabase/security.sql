-- ملف الحماية: الكتابة (الغرف، سجل الأسئلة) للحكم المسجل بس. اللاعبين يقرون ويجاوبون بس.
-- شغّله مرة وحدة في SQL Editor، بعد ما تكون أنشأت حساب الحكم في Authentication > Users.

create or replace function public.is_admin() returns boolean
language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'engphahad@gmail.com';
$$;

grant execute on function public.is_admin() to anon, authenticated;

-- قراءة للمسجلين (الحكم) بنفس قراءة الزوار
grant usage on schema public to authenticated;
grant select on public.categories, public.questions, public.used_questions, public.rooms to authenticated;

drop policy if exists "cats read auth"   on public.categories;
drop policy if exists "questions read auth" on public.questions;
drop policy if exists "used read auth"   on public.used_questions;
drop policy if exists "rooms read auth"  on public.rooms;
create policy "cats read auth"      on public.categories     for select to authenticated using (true);
create policy "questions read auth" on public.questions      for select to authenticated using (true);
create policy "used read auth"      on public.used_questions for select to authenticated using (true);
create policy "rooms read auth"     on public.rooms          for select to authenticated using (true);

-- الغرف: الزوار يقرون بس، والحكم يكتب
revoke insert, update on public.rooms from anon;
grant insert, update on public.rooms to authenticated;
drop policy if exists "rooms insert" on public.rooms;
drop policy if exists "rooms update" on public.rooms;
drop policy if exists "rooms admin insert" on public.rooms;
drop policy if exists "rooms admin update" on public.rooms;
create policy "rooms admin insert" on public.rooms for insert to authenticated with check (public.is_admin());
create policy "rooms admin update" on public.rooms for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- سجل الأسئلة المستخدمة: الحكم بس
revoke insert, delete on public.used_questions from anon;
grant insert, delete on public.used_questions to authenticated;
drop policy if exists "used insert" on public.used_questions;
drop policy if exists "used delete" on public.used_questions;
drop policy if exists "used admin insert" on public.used_questions;
drop policy if exists "used admin delete" on public.used_questions;
create policy "used admin insert" on public.used_questions for insert to authenticated with check (public.is_admin());
create policy "used admin delete" on public.used_questions for delete to authenticated using (public.is_admin());
