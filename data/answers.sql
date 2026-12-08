-- جدول إجابات اللاعبين (المسابقة الفردية). شغّله مرة وحدة في SQL Editor.
create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  room text not null,
  qkey text not null,
  player text not null,
  choice smallint not null check (choice between 0 and 3),
  created_at timestamptz not null default now(),
  unique (room, qkey, player)
);

alter table public.answers enable row level security;

grant select, insert on public.answers to anon;

drop policy if exists "answers read" on public.answers;
create policy "answers read" on public.answers for select to anon using (true);

drop policy if exists "answers insert" on public.answers;
create policy "answers insert" on public.answers for insert to anon with check (true);

do $$ begin
  alter publication supabase_realtime add table public.answers;
exception when duplicate_object then null;
end $$;

-- شاشة الحكم/المضيف (مسجّل دخول = authenticated) تحتاج تقرأ الإجابات
grant select on public.answers to authenticated;
drop policy if exists "answers read auth" on public.answers;
create policy "answers read auth" on public.answers for select to authenticated using (true);

-- لو كان الجوال مسجّل دخول أدمن، يكتب الإجابة كـ authenticated: نسمح له بالكتابة كمان
grant insert on public.answers to authenticated;
drop policy if exists "answers insert auth" on public.answers;
create policy "answers insert auth" on public.answers for insert to authenticated with check (true);
