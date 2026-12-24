-- =====================================================================
-- Spam protection. Run once in Supabase -> SQL Editor, BEFORE deploying
-- the code that uses it.
-- =====================================================================

-- A photo can be posted only once (nobody can repost someone else's).
create unique index reports_photo_once on public.reports (photo_path);


-- ---------- device_actions: counts upload requests and arrivals --------
-- The daily cleanup deletes rows older than 24 hours.
create table public.device_actions (
  device_id  uuid not null,
  action     text not null,             -- 'upload' or 'arrival'
  created_at timestamptz not null default now()
);
create index device_actions_recent on public.device_actions (device_id, action, created_at);

-- Only our server (secret key) may use it: RLS on, no policies.
alter table public.device_actions enable row level security;
revoke all on public.device_actions from anon, authenticated;
grant all on public.device_actions to service_role;

-- Returns true and counts the action, or false if the device already did
-- it max_count times in the last "minutes" minutes.
create function public.allow_action(device uuid, action_name text, max_count int, minutes int)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  -- Requests from one device wait for each other, so none slips through.
  perform pg_advisory_xact_lock(hashtextextended(device::text, 0));
  if (select count(*) from public.device_actions a
      where a.device_id = device and a.action = action_name
        and a.created_at > now() - make_interval(mins => minutes)) >= max_count then
    return false;
  end if;
  insert into public.device_actions (device_id, action) values (device, action_name);
  return true;
end;
$$;
revoke execute on function public.allow_action(uuid, text, int, int) from public, anon, authenticated;
grant execute on function public.allow_action(uuid, text, int, int) to service_role;


-- ---------- photo limits, enforced on every new report -----------------
-- Same limits as rateLimitError() in src/lib/reports.ts: 1 photo per
-- canteen per 5 minutes, 10 per hour. That check gives the friendly
-- message; this one also stops requests sent at the same moment.
create function public.check_report_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.device_id::text, 0));
  if exists (select 1 from public.reports r
             where r.device_id = new.device_id and r.canteen_id = new.canteen_id
               and r.created_at > now() - interval '5 minutes')
     or (select count(*) from public.reports r
         where r.device_id = new.device_id
           and r.created_at > now() - interval '1 hour') >= 10 then
    raise exception 'report rate limit'; -- error code P0001
  end if;
  return new;
end;
$$;
create trigger reports_limit before insert on public.reports
  for each row execute function public.check_report_limit();
