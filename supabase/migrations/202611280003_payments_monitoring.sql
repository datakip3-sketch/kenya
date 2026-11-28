begin;
create table public.datakip_payments(
 site_id uuid not null references public.datakip_sites(id) on delete cascade,
 reference text not null check(length(reference)<=150),amount_minor bigint not null check(amount_minor>=0 and amount_minor<=1000000000000),currency text not null check(currency ~ '^[A-Z]{3}$'),
 paid_at timestamptz not null,source text not null default 'Unattributed' check(length(source)<=80),
 primary key(site_id,reference));
alter table public.datakip_payments enable row level security;
revoke all on public.datakip_payments from anon,authenticated;
grant select on public.datakip_payments to authenticated;
grant all on public.datakip_payments to service_role;
create policy payment_read on public.datakip_payments for select to authenticated using(exists(select 1 from public.datakip_sites s where s.id=site_id and s.owner_id=(select auth.uid())));
create index datakip_payments_time on public.datakip_payments(site_id,paid_at desc);
create or replace function public.datakip_revenue(p_site uuid,p_days integer default 30) returns jsonb language sql stable security invoker set search_path='' as $$
with p as(select currency,source,amount_minor from public.datakip_payments where site_id=p_site and paid_at>=now()-make_interval(days=>greatest(1,least(p_days,90)))),
totals as(select currency,sum(amount_minor) amount_minor,count(*) payments from p group by currency),
sources as(select currency,source,sum(amount_minor) amount_minor,count(*) payments from p group by currency,source)
select jsonb_build_object('totals',coalesce((select jsonb_agg(to_jsonb(totals)) from totals),'[]'::jsonb),'sources',coalesce((select jsonb_agg(to_jsonb(sources) order by amount_minor desc) from sources),'[]'::jsonb));
$$;
revoke all on function public.datakip_revenue(uuid,integer) from public,anon;
grant execute on function public.datakip_revenue(uuid,integer) to authenticated;
create table public.datakip_monitor_checks(site_id uuid not null references public.datakip_sites(id) on delete cascade,checked_at timestamptz not null default now(),ok boolean not null,latency_ms integer check(latency_ms between 0 and 120000),primary key(site_id,checked_at));
alter table public.datakip_monitor_checks enable row level security;
revoke all on public.datakip_monitor_checks from anon,authenticated;
grant select on public.datakip_monitor_checks to authenticated;
grant all on public.datakip_monitor_checks to service_role;
create policy monitor_read on public.datakip_monitor_checks for select to authenticated using(exists(select 1 from public.datakip_sites s where s.id=site_id and s.owner_id=(select auth.uid())));
commit;