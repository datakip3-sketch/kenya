-- Already applied to the production project. For fresh deployments, run once after prior migrations.
begin;
create table if not exists public.datakip_event_receipts(site_id uuid not null references public.datakip_sites(id) on delete cascade,event_id uuid not null,received_at timestamptz not null default now(),primary key(site_id,event_id));
create index if not exists datakip_receipt_expiry on public.datakip_event_receipts(received_at);
alter table public.datakip_event_receipts enable row level security;
revoke all on public.datakip_event_receipts from public,anon,authenticated;
grant select,insert,update,delete on public.datakip_event_receipts to service_role;
create or replace function public.datakip_ingest_once(p_site uuid,p_event uuid,p_host text,p_kind text,p_path text,p_source text,p_campaign text,p_country text,p_region text,p_town text,p_device text)
returns text language plpgsql security invoker set search_path='' as $$
declare inserted uuid;
begin
 if p_event is null or not exists(select 1 from public.datakip_sites where id=p_site and verified_at is not null and (domain=p_host or 'www.'||domain=p_host)) then return 'rejected'; end if;
 insert into public.datakip_event_receipts(site_id,event_id) values(p_site,p_event) on conflict do nothing returning event_id into inserted;
 if inserted is null then return 'duplicate'; end if;
 if not public.datakip_ingest(p_site,p_host,p_kind,p_path,p_source,p_campaign,p_country,p_region,p_town,p_device) then
 delete from public.datakip_event_receipts where site_id=p_site and event_id=p_event;return 'rejected';end if;
 delete from public.datakip_event_receipts r using (select site_id,event_id from public.datakip_event_receipts where received_at<now()-interval '1 day' order by received_at limit 100 for update skip locked) expired where r.site_id=expired.site_id and r.event_id=expired.event_id;
 return 'accepted';
end; $$;
revoke execute on function public.datakip_ingest_once(uuid,uuid,text,text,text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.datakip_ingest_once(uuid,uuid,text,text,text,text,text,text,text,text,text) to service_role;
notify pgrst,'reload schema';
commit;
