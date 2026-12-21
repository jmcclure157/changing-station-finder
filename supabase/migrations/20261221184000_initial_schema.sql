-- Applied to the "Changy" Supabase project on 2026-12-21.
-- Parent profiles: one per account, filled from sign-up details.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  child_name text not null default '' check (char_length(child_name) <= 24),
  zip text not null default '' check (zip ~ '^([0-9]{5})?$'),
  zip_lat double precision,
  zip_lng double precision,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "Read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "Insert own profile" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "Update own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Create the profile row when someone signs up, from the details sent with sign-up.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  z text := coalesce(meta ->> 'zip', '');
begin
  insert into public.profiles (id, child_name, zip, zip_lat, zip_lng)
  values (
    new.id,
    left(coalesce(meta ->> 'child_name', ''), 24),
    case when z ~ '^[0-9]{5}$' then z else '' end,
    nullif(meta ->> 'zip_lat', '')::double precision,
    nullif(meta ->> 'zip_lng', '')::double precision
  );
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Places parents have added (built-in known places and OpenStreetMap results stay in the app).
create table public.stations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  address text not null default '' check (char_length(address) <= 200),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  place_type text not null default 'other' check (place_type in ('restaurant','cafe','store','mall','park','gas','other')),
  locations text[] not null default '{}' check (locations <@ array['womens','mens','family']::text[]),
  amenities jsonb,
  notes text check (char_length(notes) <= 500),
  has_table boolean not null default true,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.stations enable row level security;
create policy "Anyone can read stations" on public.stations for select to anon, authenticated using (true);
create policy "Signed-in parents add stations" on public.stations for insert to authenticated with check ((select auth.uid()) = created_by);
create policy "Edit own stations" on public.stations for update to authenticated using ((select auth.uid()) = created_by) with check ((select auth.uid()) = created_by);
create policy "Delete own stations" on public.stations for delete to authenticated using ((select auth.uid()) = created_by);
create index stations_created_by_idx on public.stations (created_by);

-- Reviews. station_id is text because it can point at a built-in place ("known-..."),
-- an OpenStreetMap place ("osm-...") or a row in public.stations (uuid).
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  station_id text not null check (char_length(station_id) between 1 and 100),
  cleanliness smallint not null check (cleanliness between 1 and 5),
  friendliness smallint check (friendliness between 1 and 5),
  working boolean not null default true,
  comment text not null default '' check (char_length(comment) <= 1000),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.reviews enable row level security;
create policy "Anyone can read reviews" on public.reviews for select to anon, authenticated using (true);
create policy "Signed-in parents write reviews" on public.reviews for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Edit own reviews" on public.reviews for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own reviews" on public.reviews for delete to authenticated using ((select auth.uid()) = user_id);
create index reviews_station_id_idx on public.reviews (station_id);
create index reviews_user_id_idx on public.reviews (user_id);
