begin;
set local lock_timeout = '5s';

alter table public.membership_applications
  add column if not exists send_back_comments text;

alter table public.membership_applications
  drop constraint if exists membership_applications_send_back_comments_check,
  add constraint membership_applications_send_back_comments_check check (
    status <> 'sent_back' or (
      send_back_comments is not null
      and char_length(send_back_comments) <= 2000
      and send_back_comments ~ '[^[:space:]]'
    )
  );

drop index if exists public.membership_applications_one_open_per_applicant;
create unique index membership_applications_one_open_per_applicant
  on public.membership_applications (applicant_id)
  where status in ('draft', 'submitted', 'under_review', 'sent_back');

insert into public.email_automations (key, name, description, resend_template, enabled)
values (
  'application_sent_back', 'Application sent back',
  'Sent when an admin requests changes to a membership application.', 'application-sent-back', false
)
on conflict (key) do nothing;

notify pgrst, 'reload schema';
commit;
