-- ===== سين جيم: قاعدة البيانات (Supabase) =====
-- الصقه في: Supabase Dashboard > SQL Editor > New query > Run

-- الفئات (ترتيب العرض)
create table if not exists public.categories (
  name text primary key,
  sort_order int not null default 0
);

-- بنك الأسئلة
create table if not exists public.questions (
  id bigint generated always as identity primary key,
  category text not null references public.categories(name) on update cascade,
  points int not null check (points in (200, 400, 600)),
  question text not null,
  answer text not null,
  image_url text,
  created_at timestamptz not null default now()
);
create index if not exists questions_cat_pts on public.questions (category, points);

-- الأسئلة اللي انستخدمت (عشان ما تتكرر بين الألعاب)
create table if not exists public.used_questions (
  question_id bigint primary key references public.questions(id) on delete cascade,
  used_at timestamptz not null default now()
);

-- الغرف: الجوال والتلفزيون يتصلون بنفس الكود ويشوفون نفس الحالة
create table if not exists public.rooms (
  code text primary key check (code ~ '^[A-Z0-9]{4,8}$'),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ===== صلاحيات الوصول للـ API (مهمة في Supabase الجديد) =====
grant usage on schema public to anon;
grant select on public.categories, public.questions, public.used_questions to anon;
grant insert, delete on public.used_questions to anon;
grant select, insert, update on public.rooms to anon;

-- ===== الصلاحيات (RLS) =====
alter table public.categories      enable row level security;
alter table public.questions       enable row level security;
alter table public.used_questions  enable row level security;
alter table public.rooms           enable row level security;

-- الفئات والأسئلة: قراءة للجميع، والتعديل من لوحة Supabase فقط
create policy "categories read" on public.categories for select to anon using (true);
create policy "questions read"  on public.questions  for select to anon using (true);

-- السجل: قراءة وإضافة
create policy "used read"   on public.used_questions for select to anon using (true);
create policy "used insert" on public.used_questions for insert to anon with check (true);
create policy "used delete" on public.used_questions for delete to anon using (true);

-- الغرف: قراءة وإنشاء وتحديث (لعبة جماعية، الكود هو المفتاح)
create policy "rooms read"   on public.rooms for select to anon using (true);
create policy "rooms insert" on public.rooms for insert to anon with check (true);
create policy "rooms update" on public.rooms for update to anon using (true) with check (true);

-- التحديث المباشر: لما الجوال يغيّر شي، التلفزيون يتحدث فوراً
alter publication supabase_realtime add table public.rooms;
