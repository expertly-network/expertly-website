-- Product catalogue (Tools page): multi-category products and GrowXQ's own products.
--
-- 1. Categories are collections. A new collections.kind, 'perk_category', groups perks the same
--    way 'perk_stack' does, so one product can sit in any number of categories and admins add or
--    rename categories in the existing collections editor. perks.category (single, required) stays
--    as the product's primary category for /v1 compatibility; the Tools page filters by these
--    collections instead.
-- 2. perks.is_growxq marks GrowXQ's own products, shown as cards in their own section above the
--    catalogue list (same idea as learnings.is_original / "GrowXQ Specials").
--
-- Additive and safe on live data: the kind check only widens, the new column defaults to false,
-- and the six category collections are seeded from each existing perk's category (guarded, so a
-- re-run never duplicates them or overwrites admin edits).
begin;

set local lock_timeout = '5s';

alter table public.collections drop constraint if exists collections_kind_check;
alter table public.collections
  add constraint collections_kind_check
  check (kind in ('learning_playlist', 'perk_stack', 'template_kit', 'perk_category'));

alter table public.perks add column if not exists is_growxq boolean not null default false;

insert into public.collections (kind, slug, title, sort_order, item_ids)
select 'perk_category', c.slug, c.title, c.sort_order,
       coalesce(
         (select array_agg(p.id order by p.sort_order, p.name) from public.perks p where p.category = c.title),
         '{}'
       )
  from (values
    ('tax-and-compliance', 'Tax & Compliance', 10),
    ('accounting-and-audit', 'Accounting & Audit', 20),
    ('corporate-secretarial', 'Corporate Secretarial', 30),
    ('legal', 'Legal', 40),
    ('ai-tools', 'AI Tools', 50),
    ('practice-and-productivity', 'Practice & Productivity', 60)
  ) as c(slug, title, sort_order)
on conflict (kind, slug) do nothing;

commit;

notify pgrst, 'reload schema';
