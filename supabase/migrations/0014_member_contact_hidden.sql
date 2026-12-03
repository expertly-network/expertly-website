-- Hide a member's direct contact details (work email, phone, LinkedIn) from their profile.
-- Two switches, so a member can't undo an admin's decision:
--   contact_hidden_by_member — the member's own choice (PATCH /v1/members/:id, contactHidden).
--   contact_hidden_by_admin  — set by an admin with manageMembers (PATCH /v1/admin/members/:id).
-- Either one hides the details from every viewer except the member and admins. The website stays
-- public, as it already does for viewers who can't see contact details.
--
-- Additive and safe on live data: both columns default to false, so nothing is hidden until someone
-- turns a switch on, and the current backend doesn't select them. Adding a column with a constant
-- default doesn't rewrite rows or fire the updated_at trigger.
begin;

set local lock_timeout = '5s';

alter table public.member_profiles
  add column if not exists contact_hidden_by_member boolean not null default false,
  add column if not exists contact_hidden_by_admin boolean not null default false;

comment on column public.member_profiles.contact_hidden_by_member is
  'The member chose to hide their work email, phone and LinkedIn from everyone but themselves and admins.';
comment on column public.member_profiles.contact_hidden_by_admin is
  'An admin hid the member''s work email, phone and LinkedIn from everyone but the member and admins. The member cannot clear it.';

commit;

notify pgrst, 'reload schema';
