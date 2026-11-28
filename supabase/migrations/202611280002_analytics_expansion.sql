begin;
create or replace function public.datakip_ingest(p_site uuid,p_host text,p_kind text,p_path text,p_source text,p_campaign text,p_country text,p_region text,p_town text,p_device text) returns boolean language plpgsql security invoker set search_path='' as $$
declare m timestamptz:=date_trunc('minute',now()); v integer;
begin
 if not exists(select 1 from public.datakip_sites where id=p_site and verified_at is not null and (domain=p_host or 'www.'||domain=p_host)) then return false;end if;
 if p_kind not in ('pageview','phone_click','whatsapp_click','email_click','outbound_click','download','directions_click','goal','form_submit','quote_request','signup','checkout_start','add_to_cart','booking','not_found') or length(p_path)>240 or length(p_source)>120 or length(p_campaign)>64 or length(p_country)>80 or length(p_region)>80 or length(p_town)>80 or length(p_device)>30 then return false;end if;
 insert into public.datakip_limits(site_id,minute,n) values(p_site,m,1) on conflict(site_id,minute) do update set n=public.datakip_limits.n+1 where public.datakip_limits.n<600 returning n into v;
 if v is null then return false;end if;
 insert into public.datakip_counts values(p_site,m,p_kind,p_path,p_source,p_campaign,p_country,p_region,p_town,p_device,1) on conflict(site_id,minute,kind,path,source,campaign,country,region,town,device) do update set count=public.datakip_counts.count+1;
 return true;
end;$$;
revoke all on function public.datakip_ingest(uuid,text,text,text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.datakip_ingest(uuid,text,text,text,text,text,text,text,text,text) to service_role;

create table public.datakip_leads(
 id uuid primary key default gen_random_uuid(),site_id uuid not null references public.datakip_sites(id) on delete cascade,
 label text not null check(length(label) between 1 and 100),
 channel text not null check(channel in ('Phone','WhatsApp','Form','Email','Other')),
 region text not null default 'Unknown' check(length(region)<=80),
 town text not null default 'Unknown' check(length(town)<=80),
 status text not null default 'New' check(status in ('New','Qualified','Quoted','Won','Lost')),
 value_minor bigint not null default 0 check(value_minor between 0 and 100000000000),
 created_at timestamptz not null default now());
alter table public.datakip_leads enable row level security;
revoke all on public.datakip_leads from anon,authenticated;
grant select,delete on public.datakip_leads to authenticated;
grant insert(site_id,label,channel,region,town,status,value_minor),update(status,value_minor) on public.datakip_leads to authenticated;
grant all on public.datakip_leads to service_role;
create policy lead_read on public.datakip_leads for select to authenticated using(exists(select 1 from public.datakip_sites s where s.id=site_id and s.owner_id=(select auth.uid())));
create policy lead_insert on public.datakip_leads for insert to authenticated with check(exists(select 1 from public.datakip_sites s where s.id=site_id and s.owner_id=(select auth.uid())));
create policy lead_update on public.datakip_leads for update to authenticated using(exists(select 1 from public.datakip_sites s where s.id=site_id and s.owner_id=(select auth.uid()))) with check(exists(select 1 from public.datakip_sites s where s.id=site_id and s.owner_id=(select auth.uid())));
create policy lead_delete on public.datakip_leads for delete to authenticated using(exists(select 1 from public.datakip_sites s where s.id=site_id and s.owner_id=(select auth.uid())));
create index datakip_leads_site_time on public.datakip_leads(site_id,created_at desc);
create or replace function public.datakip_report_v2(p_site uuid,p_days integer default 7,p_kind text default 'all',p_country text default null,p_region text default null,p_town text default null,p_source text default null,p_path text default null) returns jsonb language sql stable security invoker set search_path='' as $$
with base as (
select * from public.datakip_counts where site_id=p_site and minute>=now()-make_interval(days=>greatest(1,least(p_days,90))) and (p_country is null or country=p_country) and (p_region is null or region=p_region) and (p_town is null or town=p_town) and (p_source is null or source=p_source) and (p_path is null or path=p_path)),
filtered as(select * from base where p_kind='all' or kind=p_kind),
totals as(select coalesce(sum(count) filter(where kind='pageview'),0) pageviews,coalesce(sum(count) filter(where kind='phone_click'),0) phone,coalesce(sum(count) filter(where kind='whatsapp_click'),0) whatsapp,coalesce(sum(count) filter(where kind!='pageview'),0) events,coalesce(sum(count) filter(where kind='pageview' and minute>=now()-interval '5 minutes'),0) recent from base),
dims as(select d.dim,d.label,sum(f.count) n from filtered f cross join lateral(values ('source',f.source),('page',f.path),('country',f.country),('region',f.region),('town',f.town),('device',f.device),('campaign',f.campaign),('kind',f.kind)) d(dim,label) group by d.dim,d.label),
ranked as(select *,row_number() over(partition by dim order by n desc,label) rn from dims),
daily as(select (minute at time zone 'Africa/Nairobi')::date as "day",sum(count) n from filtered group by 1),
hourly as(select extract(hour from minute at time zone 'Africa/Nairobi')::int as hour,sum(count) n from filtered group by 1),
previous as(select coalesce(sum(count),0) n from public.datakip_counts where site_id=p_site and minute>=now()-make_interval(days=>2*greatest(1,least(p_days,90))) and minute<now()-make_interval(days=>greatest(1,least(p_days,90))) and (p_kind='all' or kind=p_kind) and (p_country is null or country=p_country) and (p_region is null or region=p_region) and (p_town is null or town=p_town) and (p_source is null or source=p_source) and (p_path is null or path=p_path)),
kenya as(select region label,sum(count) n from filtered where country='KE' group by region)
select jsonb_build_object('totals',(select to_jsonb(totals) from totals),'series',coalesce((select jsonb_agg(to_jsonb(daily) order by "day") from daily),'[]'::jsonb),'hourly',coalesce((select jsonb_agg(to_jsonb(hourly) order by hour) from hourly),'[]'::jsonb),'previous',(select n from previous),'selected_total',(select coalesce(sum(count),0) from filtered),'kenya',coalesce((select jsonb_agg(to_jsonb(kenya) order by n desc) from kenya),'[]'::jsonb),'breakdowns',coalesce((select jsonb_object_agg(dim,items) from (select dim,jsonb_agg(jsonb_build_object('label',label,'n',n) order by n desc,label) items from ranked where rn<=50 group by dim) t),'{}'::jsonb));
$$;
revoke all on function public.datakip_report_v2(uuid,integer,text,text,text,text,text,text) from public,anon;
grant execute on function public.datakip_report_v2(uuid,integer,text,text,text,text,text,text) to authenticated;
commit;