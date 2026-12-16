-- 39: avatars. Each member can pick one from a fixed set (lift/core/avatars.js lists the same keys),
-- shown to the crew next to their name. No uploads. Only you can set your own, through set_avatar;
-- member_names hands them out to members, the same as names.

alter table private.members add column if not exists avatar text
  check (avatar is null or avatar = any (array['gorilla', 'bear', 'lion', 'tiger', 'wolf', 'fox', 'bison', 'ox', 'goat', 'rhino', 'elephant', 'shark', 'octopus', 'eagle', 'owl', 'frog', 'turtle', 'otter', 'panda', 'koala', 'sloth', 'trex', 'dragon', 'unicorn', 'muscle', 'lifter', 'fire', 'bolt', 'star', 'moon', 'rocket', 'crown', 'cactus', 'broccoli', 'donut', 'coffee']));

create or replace function public.set_avatar(key text)
returns void
language sql
security definer
set search_path to ''
as $$
  update private.members set avatar = nullif(key, '')
  where user_id = auth.uid() and private.is_member();
$$;
revoke all on function public.set_avatar(text) from public, anon;
grant execute on function public.set_avatar(text) to authenticated;

-- The return type grows a column, so the function is made again.
drop function if exists public.member_names();
create function public.member_names()
returns table(user_id uuid, display_name text, avatar text)
language sql
stable security definer
set search_path to ''
as $$
  select m.user_id, m.display_name, m.avatar
  from private.members m
  where private.is_member();
$$;
revoke all on function public.member_names() from public, anon;
grant execute on function public.member_names() to authenticated;
