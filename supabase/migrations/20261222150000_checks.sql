-- One-tap "Is there a changing table here?" answers. A parent's latest answer per place counts.
-- Parents can add answers as themselves; nobody reads raw rows through the API, only the totals view.
create table public.checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  station_id text not null check (char_length(station_id) between 1 and 200),
  has_table boolean not null,
  created_at timestamptz not null default now()
);
alter table public.checks enable row level security;
create policy "Signed-in parents can answer as themselves"
  on public.checks for insert to authenticated
  with check (user_id = (select auth.uid()));
grant insert on public.checks to authenticated;
create index checks_station_id_idx on public.checks (station_id);
create index checks_user_id_idx on public.checks (user_id);

-- Totals per place, counting each parent's latest answer once. Runs as its owner so the
-- raw rows (and who answered) stay private.
create view public.check_totals as
  select station_id,
         count(*) filter (where has_table)::int as yes,
         count(*) filter (where not has_table)::int as no,
         max(created_at) as last_checked
  from (
    select distinct on (station_id, user_id) station_id, has_table, created_at
    from public.checks
    order by station_id, user_id, created_at desc
  ) latest
  group by station_id;
grant select on public.check_totals to anon, authenticated;
