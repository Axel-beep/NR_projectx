-- =====================================================================
-- Sponsor slots (Feature 8). Run once in Supabase -> SQL Editor.
-- =====================================================================

-- Images get their own bucket: the daily cleanup empties "photos".
-- Uploads only happen through our server, so no upload policy is needed.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sponsors', 'sponsors', true, 512000, array['image/webp', 'image/jpeg', 'image/png']);

-- Adds 1 view or 1 click. Done inside the database, so two visitors at the
-- same moment are both counted.
create function public.count_sponsor(sponsor uuid, clicked boolean)
returns void
language sql
set search_path = ''
as $$
  update public.sponsors
  set views  = views  + (not clicked)::int,
      clicks = clicks + clicked::int
  where id = sponsor;
$$;

-- Only our server (secret key) may call it.
revoke execute on function public.count_sponsor(uuid, boolean) from public, anon, authenticated;
grant execute on function public.count_sponsor(uuid, boolean) to service_role;
