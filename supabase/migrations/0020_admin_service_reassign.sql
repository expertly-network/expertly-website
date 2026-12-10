-- Admin taxonomy: see who uses a service, and switch everyone from one service to another.
--
-- Backs GET /v1/admin/services/:id/usage, DELETE /v1/admin/services/:id?reassignTo=… and the
-- "members stay" option of PATCH /v1/admin/services/:id (categoryId + reassignToServiceId). Decided
-- 2026-12-10: before a service in use is deleted, or moved without its members, the admin must pick
-- a replacement service and everyone using it is switched over first. Interview evidence carries
-- over to the replacement (rare case, kept rather than dropped). No member emails.
--
-- Also: moving a service to another category (services.category_id) now re-indexes search, the
-- same way renaming it already did. search_trg()'s 'services' branch already enqueues every member
-- and article using the service, so only the trigger's column list changes.
--
-- Additive and safe on live data: two new functions and a re-created trigger, no table changes.
-- Re-runnable.
begin;

set local lock_timeout = '5s';

-- ----------------------------------------------------------------------------------------------
-- admin_service_usage(service) → jsonb: everything that references the service. Members come
-- back as a list (capped at 200, newest-joined last); the rest as counts. History tables
-- (ai_draft_generations, interview_review_flags) are not "usage" and aren't counted.
-- ----------------------------------------------------------------------------------------------
create or replace function public.admin_service_usage(p_service_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'memberCount', (select count(*) from member_services ms where ms.service_id = p_service_id),
    'members', coalesce((
      select jsonb_agg(m order by m->>'name')
      from (
        select jsonb_build_object(
                 'memberId', ms.member_id,
                 'name', trim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')),
                 'slug', mp.slug
               ) as m
        from member_services ms
        join member_profiles mp on mp.profile_id = ms.member_id
        join profiles p on p.id = ms.member_id
        where ms.service_id = p_service_id
        order by p.first_name, p.last_name
        limit 200
      ) sub
    ), '[]'::jsonb),
    'articleCount', (select count(*) from articles a where p_service_id = any (a.service_ids)),
    'applicationCount', (
      select count(*) from membership_applications ma
      where ma.service_preferences @> jsonb_build_array(jsonb_build_object('serviceId', p_service_id))
    ),
    'peerConnectCount', (
      select count(*) from peer_connect_member_preferences pc where p_service_id = any (pc.service_ids)
    ),
    'consultationCount', (select count(*) from consultation_requests cr where cr.service_id = p_service_id)
  );
$$;

revoke execute on function public.admin_service_usage(uuid) from public, anon, authenticated;
grant execute on function public.admin_service_usage(uuid) to service_role;

-- ----------------------------------------------------------------------------------------------
-- admin_reassign_service(from, to) → jsonb counts: switches every reference from one service to
-- another, in this one transaction. Where something already has the replacement, the old entry is
-- dropped instead (no duplicates). A free-text label only survives if the replacement is also a
-- custom ("Other, please specify") service. Articles keep their updated_at (an admin re-tag is not
-- an author edit, and would otherwise show as "Edited").
-- ----------------------------------------------------------------------------------------------
create or replace function public.admin_reassign_service(p_from uuid, p_to uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_to_custom boolean;
  v_members integer;
  v_articles integer;
  v_applications integer;
  v_peer integer;
  v_consultations integer;
begin
  if p_from = p_to then
    raise exception 'REASSIGN_SAME_SERVICE' using errcode = '22023';
  end if;
  perform 1 from services where id = p_from;
  if not found then
    raise exception 'SERVICE_NOT_FOUND' using errcode = 'P0002';
  end if;
  select is_custom into v_to_custom from services where id = p_to;
  if not found then
    raise exception 'REASSIGN_TARGET_NOT_FOUND' using errcode = 'P0002';
  end if;

  -- Members. Count everyone affected before rows merge away.
  select count(*) into v_members from member_services where service_id = p_from;
  delete from member_services old
   where old.service_id = p_from
     and exists (select 1 from member_services keep where keep.member_id = old.member_id and keep.service_id = p_to);
  update member_services
     set service_id = p_to,
         custom_label = case when v_to_custom then custom_label else null end
   where service_id = p_from;

  -- Interview evidence + sub-tags carry over. Sub-tags reference evidence by (member, service)
  -- without ON UPDATE CASCADE, so copy evidence → copy sub-tags → delete the old evidence (its old
  -- sub-tags go with it). A member who already has evidence for the replacement keeps theirs.
  insert into member_service_evidence
         (member_id, service_id, interview_id, scoring_id, role, evidence, recency_year,
          evidence_summary, status, created_at, updated_at)
  select e.member_id, p_to, e.interview_id, e.scoring_id, e.role, e.evidence, e.recency_year,
         e.evidence_summary, e.status, e.created_at, now()
    from member_service_evidence e
   where e.service_id = p_from
  on conflict (member_id, service_id) do nothing;
  insert into member_service_subtags (member_id, service_id, facet_value_id, status, created_at)
  select s.member_id, p_to, s.facet_value_id, s.status, s.created_at
    from member_service_subtags s
    join member_service_evidence moved
      on moved.member_id = s.member_id and moved.service_id = p_to
   where s.service_id = p_from
  on conflict (member_id, service_id, facet_value_id) do nothing;
  delete from member_service_evidence where service_id = p_from;

  -- Articles (array + custom labels keyed by service id), without bumping updated_at.
  alter table articles disable trigger set_articles_updated_at;
  update articles
     set service_ids = case when p_to = any (service_ids) then array_remove(service_ids, p_from)
                            else array_replace(service_ids, p_from, p_to) end,
         custom_service_labels = case
           when v_to_custom and custom_service_labels ? p_from::text and not custom_service_labels ? p_to::text
             then (custom_service_labels - p_from::text)
                  || jsonb_build_object(p_to::text, custom_service_labels -> p_from::text)
           else custom_service_labels - p_from::text end
   where p_from = any (service_ids);
  get diagnostics v_articles = row_count;
  alter table articles enable trigger set_articles_updated_at;

  -- Peer Connect preferences: same shape as articles.
  update peer_connect_member_preferences
     set service_ids = case when p_to = any (service_ids) then array_remove(service_ids, p_from)
                            else array_replace(service_ids, p_from, p_to) end,
         custom_service_labels = case
           when v_to_custom and custom_service_labels ? p_from::text and not custom_service_labels ? p_to::text
             then (custom_service_labels - p_from::text)
                  || jsonb_build_object(p_to::text, custom_service_labels -> p_from::text)
           else custom_service_labels - p_from::text end
   where p_from = any (service_ids);
  get diagnostics v_peer = row_count;

  -- Application service preferences: [{ serviceId, customLabel?, priority 1–3 }]. Swap the id (or
  -- drop the entry if the replacement is already there), then renumber priorities 1..n.
  update membership_applications ma
     set service_preferences = (
       select coalesce(jsonb_agg(
                jsonb_set(x.pref, '{priority}', to_jsonb(x.rn)) order by x.rn), '[]'::jsonb)
       from (
         select pref, row_number() over (order by (pref->>'priority')::int, ord) as rn
         from (
           select case
                    when e.value->>'serviceId' = p_from::text then
                      case when v_to_custom
                           then jsonb_set(e.value, '{serviceId}', to_jsonb(p_to::text))
                           else jsonb_set(e.value, '{serviceId}', to_jsonb(p_to::text)) - 'customLabel' end
                    else e.value
                  end as pref,
                  e.ord
           from jsonb_array_elements(ma.service_preferences) with ordinality as e(value, ord)
           where not (
             e.value->>'serviceId' = p_from::text
             and ma.service_preferences @> jsonb_build_array(jsonb_build_object('serviceId', p_to::text))
           )
         ) swapped
       ) x
     )
   where ma.service_preferences @> jsonb_build_array(jsonb_build_object('serviceId', p_from::text));
  get diagnostics v_applications = row_count;

  -- Consultation requests keep pointing at a real service.
  update consultation_requests
     set service_id = p_to,
         custom_service_label = case when v_to_custom then custom_service_label else null end
   where service_id = p_from;
  get diagnostics v_consultations = row_count;

  return jsonb_build_object(
    'members', v_members,
    'articles', v_articles,
    'applications', v_applications,
    'peerConnect', v_peer,
    'consultations', v_consultations
  );
end;
$$;

revoke execute on function public.admin_reassign_service(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_reassign_service(uuid, uuid) to service_role;

-- Moving a service to another category re-indexes its members and articles (was rename-only).
drop trigger if exists search_sync_services on public.services;
create trigger search_sync_services after update of name, category_id on public.services
  for each row execute function public.search_trg();

commit;

notify pgrst, 'reload schema';
