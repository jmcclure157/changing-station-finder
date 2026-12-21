-- OpenStreetMap-style opening hours (e.g. "Mo-Fr 08:00-20:00; Sa 09:00-18:00"), filled in from OpenStreetMap when a parent picks a business.
alter table public.stations add column if not exists opening_hours text check (opening_hours is null or char_length(opening_hours) <= 500);
