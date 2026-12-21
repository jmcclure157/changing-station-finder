-- Feedback from parents, sent from Settings. Anyone can send; nobody can read it through the API.
-- The project owner reads it in the Supabase dashboard (Table editor -> feedback).
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  message text not null check (char_length(message) between 1 and 2000),
  contact text check (contact is null or char_length(contact) <= 200),
  page text check (page is null or char_length(page) <= 200),
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
create policy "Anyone can send feedback"
  on public.feedback for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
grant insert on public.feedback to anon, authenticated;
