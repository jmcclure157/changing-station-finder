-- Row-level security policies decide which rows; these grants let the API roles reach the tables at all.
grant select on public.stations, public.reviews to anon, authenticated;
grant insert, update, delete on public.stations, public.reviews to authenticated;
grant select, insert, update on public.profiles to authenticated;
