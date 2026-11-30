-- GrowXQ Originals: videos GrowXQ produces itself (hosted on YouTube, like curated ones), shown in
-- their own "GrowXQ Specials" section on /learnings and badged in the library. Additive and safe on
-- live data: every existing video defaults to curated. Access rules (auto/open/members) unchanged.
begin;

alter table public.learnings add column if not exists is_original boolean not null default false;

commit;

notify pgrst, 'reload schema';
