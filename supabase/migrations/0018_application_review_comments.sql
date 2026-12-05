begin;
set local lock_timeout = '5s';

alter table public.membership_applications
  add column if not exists review_comments jsonb not null default '[]'::jsonb
    constraint membership_applications_review_comments_array_check check (jsonb_typeof(review_comments) = 'array');

-- The legacy column holds one note. After a later decision, reviewed_at belongs to that
-- decision, so the original request and resolution times are unknown for those rows.
update public.membership_applications
set review_comments = jsonb_build_array(jsonb_build_object(
  'comment', send_back_comments,
  'requestedAt', case when status in ('sent_back', 'submitted', 'under_review') then reviewed_at end,
  'resolvedAt', null,
  'status', case when status = 'sent_back' then 'open' else 'resolved' end
))
where send_back_comments is not null and review_comments = '[]'::jsonb;

-- Record history in the same write as each status transition. The text column remains the
-- latest comment for existing callers, including backend versions running during rollout.
create or replace function public.track_application_review_comments()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'sent_back' and old.status is distinct from new.status then
    new.review_comments := old.review_comments || jsonb_build_array(jsonb_build_object(
      'comment', new.send_back_comments,
      'requestedAt', coalesce(new.reviewed_at, statement_timestamp()),
      'resolvedAt', null,
      'status', 'open'
    ));
  elsif old.status = 'sent_back' and new.status = 'submitted' then
    select coalesce(jsonb_agg(
      case when entry ->> 'status' = 'open' then entry || jsonb_build_object(
        'status', 'resolved', 'resolvedAt', statement_timestamp()
      ) else entry end order by position
    ), '[]'::jsonb)
    into new.review_comments
    from jsonb_array_elements(old.review_comments) with ordinality as history(entry, position);
  end if;
  return new;
end;
$$;

create or replace trigger track_application_review_comments
  before update of status on public.membership_applications
  for each row execute function public.track_application_review_comments();

notify pgrst, 'reload schema';
commit;
