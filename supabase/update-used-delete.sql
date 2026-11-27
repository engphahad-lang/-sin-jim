-- شغّل هذا مرة وحدة في SQL Editor (يسمح بمسح سجل الأسئلة)
grant delete on public.used_questions to anon;
create policy "used delete" on public.used_questions for delete to anon using (true);
