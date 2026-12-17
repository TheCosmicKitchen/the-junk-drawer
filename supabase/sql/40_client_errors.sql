-- 40_client_errors.sql
-- NOT APPLIED YET. Apply as migration 40_client_errors once the owner says so.
--
-- Problems from members' phones (lift/core/errlog.js): when part of the app breaks, the phone sends
-- what broke and where, once. Only that: the place ("Today: week"), the error message, the code's
-- stack (file names and lines), how many times, and the browser's name. Never sets, names or notes.
-- Members can add their own and read their own; nobody can change or delete them from the app. The
-- admin reads them in the SQL editor:
--   select happened_at, place, message, times, created_by from public.lift_client_errors order by happened_at desc limit 50;
-- Rate-limited and capped like everything else, so a phone stuck in a loop can't fill the database.
create table if not exists public.lift_client_errors (
  id           uuid primary key default gen_random_uuid(),
  happened_at  timestamptz not null,
  place        text not null check (char_length(place) <= 80),
  message      text not null check (char_length(message) <= 300),
  stack        text check (stack is null or char_length(stack) <= 800),
  times        int not null default 1 check (times between 1 and 100000),
  agent        text check (agent is null or char_length(agent) <= 200),
  created_by   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  updated_by   uuid,
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);
create index if not exists lift_client_errors_owner on public.lift_client_errors (created_by, happened_at);
alter table public.lift_client_errors enable row level security;

drop policy if exists "client errors: read own" on public.lift_client_errors;
drop policy if exists "client errors: add" on public.lift_client_errors;
create policy "client errors: read own" on public.lift_client_errors for select to authenticated
  using ((select private.is_member()) and created_by = (select auth.uid()));
create policy "client errors: add" on public.lift_client_errors for insert to authenticated
  with check ((select private.is_member()) and created_by = (select auth.uid())
    and happened_at between now() - interval '30 days' and now() + interval '1 day');
revoke all on public.lift_client_errors from anon, authenticated;
grant select on public.lift_client_errors to authenticated;
grant insert (happened_at, place, message, stack, times, agent) on public.lift_client_errors to authenticated;

insert into private.limits (table_name, per_minute, per_day, max_live_rows) values ('lift_client_errors', 20, 100, 500)
on conflict (table_name) do update set per_minute = excluded.per_minute, per_day = excluded.per_day, max_live_rows = excluded.max_live_rows;
select private.protect('public.lift_client_errors');
