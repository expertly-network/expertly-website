-- Member badges, and Founding Member for everyone on the platform today.
--
-- The badges column is the one from feature/admin-panel's 0013_admin_panel.sql, brought to main on
-- its own (2026-12-07). Same statement and `if not exists` on both sides, so either file can run
-- first and the other is a no-op for this column. The badge kinds are a fixed list in code
-- (packages/shared-types/badges.ts, apps/backend/src/members/badges.ts); this column holds the
-- keys a member was given. GrowXQ Verified is not stored here: it stays member_profiles.is_verified.
--
-- Founding Member (decided 2026-12-07): every member active on 2026-12-07 gets it. Members who join
-- later never get it automatically; an admin can still add it by hand (PATCH /v1/admin/members/:id,
-- badges). The cutoff is a fixed date, not now(), so dev and production end up with the same group
-- whenever each runs this file.
--
-- Additive and safe on live data: a new column with a constant default, then a backfill of rows
-- that don't have the badge yet. Re-runnable. The backfill disables member_profiles' updated_at
-- and search-sync triggers for this transaction only: a badge is not an edit by the member, and
-- the search cards don't include badges, so re-indexing would only cost embeddings.
begin;

set local lock_timeout = '5s';

alter table public.member_profiles
  add column if not exists badges text[] not null default '{}';

comment on column public.member_profiles.badges is
  'Badge keys an admin gave the member, from the fixed list in packages/shared-types/badges.ts. GrowXQ Verified is is_verified, not stored here.';

alter table public.member_profiles disable trigger set_member_profiles_updated_at;
alter table public.member_profiles disable trigger search_sync_member_profiles;

update public.member_profiles mp
set badges = array_append(mp.badges, 'founding_member')
from public.profiles p
where p.id = mp.profile_id
  and mp.status = 'active'
  and p.status = 'active'
  and mp.created_at < timestamptz '2026-12-08 00:00:00+05:30'
  and not ('founding_member' = any (mp.badges));

alter table public.member_profiles enable trigger set_member_profiles_updated_at;
alter table public.member_profiles enable trigger search_sync_member_profiles;

commit;

notify pgrst, 'reload schema';
