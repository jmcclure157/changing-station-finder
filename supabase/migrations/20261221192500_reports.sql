-- Parents can report a place or review (table gone, wrong info, inappropriate, duplicate).
-- Only signed-in users (including no-email accounts) can file; nobody can read them through the API.
-- The project owner reviews them in the Supabase dashboard (Table editor -> reports).
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  station_id text not null check (char_length(station_id) between 1 and 200),
  review_id text check (review_id is null or char_length(review_id) <= 200),
  reason text not null check (reason in ('table_gone','wrong_info','inappropriate','duplicate','other')),
  note text check (note is null or char_length(note) <= 1000),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
create policy "Signed-in parents can file reports as themselves"
  on public.reports for insert to authenticated
  with check (user_id = (select auth.uid()));
grant insert on public.reports to authenticated;
create index reports_station_id_idx on public.reports (station_id);
create index reports_user_id_idx on public.reports (user_id);
