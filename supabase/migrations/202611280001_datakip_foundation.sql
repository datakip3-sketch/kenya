begin;
create table public.datakip_sites(
 id uuid primary key default gen_random_uuid(),owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 domain text not null check(domain ~ '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$' and length(domain)<=253 and position('.' in domain)>0),
 name text not null check(length(name) between 1 and 120), verification_token uuid not null default gen_random_uuid(),
 verified_at timestamptz, created_at timestamptz not null default now(),unique(owner_id,domain));
create table public.datakip_counts(
 site_id uuid not null references public.datakip_sites(id) on delete cascade, minute timestamptz not null,
 kind text not null,path text not null,source text not null,campaign text not null,country text not null,region text not null,town text not null,device text not null,
 count bigint not null default 1,primary key(site_id,minute,kind,path,source,campaign,country,region,town,device));
create table public.datakip_limits(site_id uuid references public.datakip_sites(id) on delete cascade,minute timestamptz not null,n integer not null default 1,primary key(site_id,minute));
alter table public.datakip_sites enable row level security;
alter table public.datakip_counts enable row level security;
alter table public.datakip_limits enable row level security;
revoke all on public.datakip_sites,public.datakip_counts,public.datakip_limits from anon,authenticated;
grant select,delete on public.datakip_sites to authenticated;
grant insert(name,domain) on public.datakip_sites to authenticated;
grant select on public.datakip_counts to authenticated;
grant all on public.datakip_sites,public.datakip_counts,public.datakip_limits to service_role;
create policy site_read on public.datakip_sites for select to authenticated using(owner_id=(select auth.uid()));
create policy site_insert on public.datakip_sites for insert to authenticated with check(owner_id=(select auth.uid()) and verified_at is null);
create policy site_delete on public.datakip_sites for delete to authenticated using(owner_id=(select auth.uid()));
create policy count_read on public.datakip_counts for select to authenticated using(exists(select 1 from public.datakip_sites s where s.id=site_id and s.owner_id=(select auth.uid())));
create or replace function public.datakip_ingest(p_site uuid,p_host text,p_kind text,p_path text,p_source text,p_campaign text,p_country text,p_region text,p_town text,p_device text) returns boolean language plpgsql security invoker set search_path='' as $$
declare m timestamptz:=date_trunc('minute',now()); v integer;
begin
 if not exists(select 1 from public.datakip_sites where id=p_site and verified_at is not null and (domain=p_host or 'www.'||domain=p_host)) then return false;end if;
 if p_kind not in ('pageview','phone_click','whatsapp_click','email_click','outbound_click','download','directions_click','goal') or length(p_path)>240 or length(p_source)>120 or length(p_campaign)>64 or length(p_country)>80 or length(p_region)>80 or length(p_town)>80 or length(p_device)>30 then return false;end if;
 insert into public.datakip_limits(site_id,minute,n) values(p_site,m,1) on conflict(site_id,minute) do update set n=public.datakip_limits.n+1 where public.datakip_limits.n<600 returning n into v;
 if v is null then return false;end if;
 insert into public.datakip_counts values(p_site,m,p_kind,p_path,p_source,p_campaign,p_country,p_region,p_town,p_device,1) on conflict(site_id,minute,kind,path,source,campaign,country,region,town,device) do update set count=public.datakip_counts.count+1;
 return true;
end;$$;
revoke all on function public.datakip_ingest(uuid,text,text,text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.datakip_ingest(uuid,text,text,text,text,text,text,text,text,text) to service_role;
create or replace function public.datakip_report(p_site uuid,p_days integer default 7,p_kind text default 'all') returns jsonb language sql stable security invoker set search_path='' as $$
with base as (select * from public.datakip_counts where site_id=p_site and minute>=now()-make_interval(days=>greatest(1,least(p_days,90)))),
filtered as (select * from base where p_kind='all' or kind=p_kind),
totals as(select coalesce(sum(count) filter(where kind='pageview'),0) pageviews,coalesce(sum(count) filter(where kind='phone_click'),0) phone,coalesce(sum(count) filter(where kind='whatsapp_click'),0) whatsapp,coalesce(sum(count) filter(where kind!='pageview'),0) events,coalesce(sum(count) filter(where kind='pageview' and minute>=now()-interval '5 minutes'),0) recent from base),
dims as(select d.dim,d.label,sum(f.count) n from filtered f cross join lateral(values ('source',f.source),('page',f.path),('country',f.country),('region',f.region),('town',f.town),('device',f.device),('campaign',f.campaign),('kind',f.kind)) d(dim,label) group by d.dim,d.label),
ranked as(select *,row_number() over(partition by dim order by n desc,label) rn from dims),
daily as(select (minute at time zone 'Africa/Nairobi')::date as "day",sum(count) n from filtered group by 1)
select jsonb_build_object('totals',(select to_jsonb(totals) from totals),'series',coalesce((select jsonb_agg(to_jsonb(daily) order by "day") from daily),'[]'::jsonb),'breakdowns',coalesce((select jsonb_object_agg(dim,items) from (select dim,jsonb_agg(jsonb_build_object('label',label,'n',n) order by n desc,label) items from ranked where rn<=25 group by dim) t),'{}'::jsonb));
$$;
revoke all on function public.datakip_report(uuid,integer,text) from public,anon;
grant execute on function public.datakip_report(uuid,integer,text) to authenticated;
commit;