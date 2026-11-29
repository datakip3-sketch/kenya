-- Already applied to production; execute after reliability-r32.sql for fresh projects.
begin;
create table if not exists public.datakip_journeys (
 site_id uuid not null references public.datakip_sites(id) on delete cascade,
 session_hash text not null check(session_hash ~ '^[0-9a-f]{64}$'),
 first_at timestamptz not null default now(),last_at timestamptz not null default now(),
 entry_path text,exit_path text,pages text[] not null default '{}',
 pageviews integer not null default 0,events integer not null default 0,event_counts jsonb not null default '{}',
 primary key(site_id,session_hash));
create index if not exists datakip_journeys_site_recent on public.datakip_journeys(site_id,last_at desc);
create index if not exists datakip_journeys_expiry on public.datakip_journeys(last_at);
alter table public.datakip_journeys enable row level security;
revoke all on public.datakip_journeys from public,anon,authenticated;
grant select,insert,update,delete on public.datakip_journeys to service_role;
create or replace function public.datakip_ingest_journey(p_site uuid,p_event uuid,p_host text,p_kind text,p_path text,p_source text,p_campaign text,p_country text,p_region text,p_town text,p_device text,p_session text,p_journey_path text)
returns text language plpgsql security invoker set search_path='' as $$
declare result text; is_page boolean:=p_kind='pageview';
begin
 result:=public.datakip_ingest_once(p_site,p_event,p_host,p_kind,p_path,p_source,p_campaign,p_country,p_region,p_town,p_device);
 if result<>'accepted' or p_session is null or p_session !~ '^[0-9a-f]{64}$' or p_journey_path is null or length(p_journey_path)>240 or p_journey_path !~ '^/[a-z0-9/_-]*$' then return result;end if;
 begin
 insert into public.datakip_journeys as j(site_id,session_hash,entry_path,exit_path,pages,pageviews,events,event_counts)
 values(p_site,p_session,case when is_page then p_journey_path end,case when is_page then p_journey_path end,case when is_page then array[p_journey_path] else array[]::text[] end,case when is_page then 1 else 0 end,case when is_page then 0 else 1 end,case when is_page then '{}'::jsonb else jsonb_build_object(p_kind,1) end)
 on conflict(site_id,session_hash) do update set last_at=now(),entry_path=coalesce(j.entry_path,excluded.entry_path),exit_path=coalesce(excluded.exit_path,j.exit_path),
 pages=case when is_page and cardinality(j.pages)<40 then array_append(j.pages,p_journey_path) else j.pages end,
 pageviews=j.pageviews+excluded.pageviews,events=j.events+excluded.events,
 event_counts=case when is_page then j.event_counts else jsonb_set(j.event_counts,array[p_kind],to_jsonb(coalesce((j.event_counts->>p_kind)::int,0)+1),true) end
 where j.last_at>=now()-interval '30 minutes' and j.first_at>=now()-interval '24 hours';
 delete from public.datakip_journeys j using (select site_id,session_hash from public.datakip_journeys where last_at<now()-interval '7 days' order by last_at limit 100 for update skip locked) expired where j.site_id=expired.site_id and j.session_hash=expired.session_hash;
 exception when others then raise warning 'DataKip journey rollup unavailable';end;
 return result;
end; $$;
revoke execute on function public.datakip_ingest_journey(uuid,uuid,text,text,text,text,text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.datakip_ingest_journey(uuid,uuid,text,text,text,text,text,text,text,text,text,text,text) to service_role;
notify pgrst,'reload schema';
commit;
