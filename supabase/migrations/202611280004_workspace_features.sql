begin;
create table public.datakip_members(site_id uuid not null references public.datakip_sites(id) on delete cascade,user_id uuid not null references auth.users(id) on delete cascade,role text not null check(role in ('viewer','analyst')),created_at timestamptz not null default now(),primary key(site_id,user_id));
alter table public.datakip_members enable row level security;
revoke all on public.datakip_members from anon,authenticated;
grant select on public.datakip_members to authenticated; grant all on public.datakip_members to service_role;
create policy member_self on public.datakip_members for select to authenticated using(user_id=(select auth.uid()));
create policy shared_site_read on public.datakip_sites for select to authenticated using(exists(select 1 from public.datakip_members m where m.site_id=id and m.user_id=(select auth.uid())));
create policy shared_counts_read on public.datakip_counts for select to authenticated using(exists(select 1 from public.datakip_members m where m.site_id=datakip_counts.site_id and m.user_id=(select auth.uid())));
create policy shared_payment_read on public.datakip_payments for select to authenticated using(exists(select 1 from public.datakip_members m where m.site_id=datakip_payments.site_id and m.user_id=(select auth.uid())));
create policy shared_monitor_read on public.datakip_monitor_checks for select to authenticated using(exists(select 1 from public.datakip_members m where m.site_id=datakip_monitor_checks.site_id and m.user_id=(select auth.uid())));
create policy analyst_lead_read on public.datakip_leads for select to authenticated using(exists(select 1 from public.datakip_members m where m.site_id=datakip_leads.site_id and m.user_id=(select auth.uid()) and m.role='analyst'));
create policy analyst_lead_insert on public.datakip_leads for insert to authenticated with check(exists(select 1 from public.datakip_members m where m.site_id=datakip_leads.site_id and m.user_id=(select auth.uid()) and m.role='analyst'));
create policy analyst_lead_update on public.datakip_leads for update to authenticated using(exists(select 1 from public.datakip_members m where m.site_id=datakip_leads.site_id and m.user_id=(select auth.uid()) and m.role='analyst')) with check(exists(select 1 from public.datakip_members m where m.site_id=datakip_leads.site_id and m.user_id=(select auth.uid()) and m.role='analyst'));
create table public.datakip_audience_daily(site_id uuid not null references public.datakip_sites(id) on delete cascade,day date not null,visitor_hash text not null check(length(visitor_hash)=64),session_hash text not null check(length(session_hash)=64),first_seen timestamptz not null default now(),last_seen timestamptz not null default now(),pageviews integer not null default 1,primary key(site_id,day,visitor_hash,session_hash));
create table public.datakip_vitals(site_id uuid not null references public.datakip_sites(id) on delete cascade,day date not null,metric text not null check(metric in ('LCP','INP','CLS')),bucket integer not null check(bucket between 0 and 1000),n bigint not null default 1,primary key(site_id,day,metric,bucket));
create table public.datakip_alerts(site_id uuid primary key references public.datakip_sites(id) on delete cascade,enabled boolean not null default false,recipient_user uuid not null references auth.users(id) on delete cascade,min_phone integer not null default 0 check(min_phone between 0 and 1000000),last_sent_day date);
create table public.datakip_subscriptions(user_id uuid primary key references auth.users(id) on delete cascade,plan text not null default 'pro',valid_until timestamptz not null,updated_at timestamptz not null default now());
create table public.datakip_billing_orders(reference text primary key,user_id uuid not null references auth.users(id) on delete cascade,amount_minor bigint not null check(amount_minor>0),currency text not null check(currency='KES'),status text not null default 'pending' check(status in ('pending','paid')),created_at timestamptz not null default now(),paid_at timestamptz);
do $$ declare t text;begin foreach t in array array['datakip_audience_daily','datakip_vitals','datakip_alerts','datakip_subscriptions','datakip_billing_orders'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon,authenticated',t);execute format('grant all on public.%I to service_role',t);end loop;end $$;
create or replace function public.datakip_audience_ping(p_site uuid,p_visitor text,p_session text) returns void language sql security invoker set search_path='' as $$
insert into public.datakip_audience_daily(site_id,day,visitor_hash,session_hash) values(p_site,(now() at time zone 'Africa/Nairobi')::date,p_visitor,p_session) on conflict(site_id,day,visitor_hash,session_hash) do update set last_seen=now(),pageviews=public.datakip_audience_daily.pageviews+1;
$$;
create or replace function public.datakip_vital_add(p_site uuid,p_metric text,p_bucket integer) returns void language sql security invoker set search_path='' as $$
insert into public.datakip_vitals(site_id,day,metric,bucket) values(p_site,(now() at time zone 'Africa/Nairobi')::date,p_metric,p_bucket) on conflict(site_id,day,metric,bucket) do update set n=public.datakip_vitals.n+1;
$$;
create or replace function public.datakip_audience_report(p_site uuid,p_days integer) returns jsonb language sql stable security invoker set search_path='' as $$
with a as(select * from public.datakip_audience_daily where site_id=p_site and day >= (now() at time zone 'Africa/Nairobi')::date-(greatest(1,least(p_days,90))-1)),s as(select session_hash,sum(pageviews) pages,extract(epoch from max(last_seen)-min(first_seen)) seconds from a group by session_hash),
v as(select metric,bucket,sum(n) n from public.datakip_vitals where site_id=p_site and day >= (now() at time zone 'Africa/Nairobi')::date-(greatest(1,least(p_days,90))-1) group by metric,bucket),
ranked as(select *,sum(n) over(partition by metric order by bucket) cumulative,sum(n) over(partition by metric) total from v),
percentiles as(select metric,min(bucket) filter(where cumulative>=total*.75) p75,max(total) samples from ranked group by metric)
select jsonb_build_object('visitors',(select count(distinct visitor_hash) from a),'sessions',(select count(*) from s),'session_pageviews',(select coalesce(sum(pages),0) from s),'single_page_sessions',(select count(*) from s where pages=1),'avg_session_seconds',(select coalesce(round(avg(seconds)),0) from s),'vitals',coalesce((select jsonb_agg(to_jsonb(percentiles)) from percentiles),'[]'::jsonb));
$$;
create or replace function public.datakip_activate_order(p_reference text,p_amount bigint,p_currency text) returns boolean language plpgsql security invoker set search_path='' as $$
declare o public.datakip_billing_orders%rowtype;
begin
 select * into o from public.datakip_billing_orders where reference=p_reference for update;
 if not found or o.amount_minor<>p_amount or o.currency<>p_currency then return false; end if;
 if o.status='paid' then return true;end if;
 update public.datakip_billing_orders set status='paid',paid_at=now() where reference=p_reference;
 insert into public.datakip_subscriptions(user_id,plan,valid_until) values(o.user_id,'pro',now()+interval '30 days') on conflict(user_id) do update set valid_until=greatest(public.datakip_subscriptions.valid_until,now())+interval '30 days',updated_at=now();
 return true;
end;$$;
revoke all on function public.datakip_audience_ping(uuid,text,text),public.datakip_vital_add(uuid,text,integer),public.datakip_audience_report(uuid,integer),public.datakip_activate_order(text,bigint,text) from public,anon,authenticated;
grant execute on function public.datakip_audience_ping(uuid,text,text),public.datakip_vital_add(uuid,text,integer),public.datakip_audience_report(uuid,integer),public.datakip_activate_order(text,bigint,text) to service_role;
commit;