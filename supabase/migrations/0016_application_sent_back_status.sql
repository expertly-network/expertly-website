-- PostgreSQL requires the new enum value to be committed before an index or constraint uses it.
begin;
alter type public.application_status add value if not exists 'sent_back';
notify pgrst, 'reload schema';
commit;
