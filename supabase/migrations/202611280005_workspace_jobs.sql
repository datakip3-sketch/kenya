begin;
create or replace function public.datakip_digest_counts(p_site uuid,p_start timestamptz,p_end timestamptz) returns jsonb language sql stable security invoker set search_path='' as $$
select jsonb_build_object('pageviews',coalesce(sum(count) filter(where kind='pageview'),0),'phone',coalesce(sum(count) filter(where kind='phone_click'),0),'whatsapp',coalesce(sum(count) filter(where kind='whatsapp_click'),0)) from public.datakip_counts where site_id=p_site and minute>=p_start and minute<p_end;
$$;
create or replace function public.datakip_vital_ingest(p_site uuid,p_host text,p_metric text,p_bucket integer) returns boolean language plpgsql security invoker set search_path='' as $$
declare m timestamptz:=date_trunc('minute',now()); v integer;
begin
if p_metric not in ('LCP','CLS','INP') or p_bucket not between 0 and 1000 or not exists(select 1 from public.datakip_sites where id=p_site and verified_at is not null and (domain=p_host or 'www.'||domain=p_host)) then return false;end if;
insert into public.datakip_limits(site_id,minute,n) values(p_site,m,1) on conflict(site_id,minute) do update set n=public.datakip_limits.n+1 where public.datakip_limits.n<600 returning n into v;
if v is null then return false;end if;
perform public.datakip_vital_add(p_site,p_metric,p_bucket);
return true;
end;$$;
create or replace function public.datakip_cleanup() returns void language plpgsql security invoker set search_path='' as $$
begin
delete from public.datakip_limits where minute<now()-interval '2 days';
delete from public.datakip_audience_daily where day<(now() at time zone 'Africa/Nairobi')::date-89;
end;$$;
revoke all on function public.datakip_digest_counts(uuid,timestamptz,timestamptz),public.datakip_vital_ingest(uuid,text,text,integer),public.datakip_cleanup() from public,anon,authenticated;
grant execute on function public.datakip_digest_counts(uuid,timestamptz,timestamptz),public.datakip_vital_ingest(uuid,text,text,integer),public.datakip_cleanup() to service_role;
commit;