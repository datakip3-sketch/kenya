-- Add a distinct welcome-dismissal event while retaining current rate limits,
-- domain verification, aggregate dimensions, and service-role-only execution.
begin;
create or replace function public.datakip_ingest(p_site uuid,p_host text,p_kind text,p_path text,p_source text,p_campaign text,p_country text,p_region text,p_town text,p_device text) returns boolean language plpgsql security invoker set search_path='' as $$
declare m timestamptz:=date_trunc('minute',now()); v integer;
begin
 if not exists(select 1 from public.datakip_sites where id=p_site and verified_at is not null and (domain=p_host or 'www.'||domain=p_host)) then return false;end if;
 if p_kind not in ('pageview','phone_click','whatsapp_click','email_click','outbound_click','download','directions_click','goal','form_submit','quote_request','signup','checkout_start','add_to_cart','booking','not_found','welcome_popup_closed') or length(p_path)>240 or length(p_source)>120 or length(p_campaign)>64 or length(p_country)>80 or length(p_region)>80 or length(p_town)>80 or length(p_device)>30 then return false;end if;
 insert into public.datakip_limits(site_id,minute,n) values(p_site,m,1) on conflict(site_id,minute) do update set n=public.datakip_limits.n+1 where public.datakip_limits.n<600 returning n into v;
 if v is null then return false;end if;
 insert into public.datakip_counts values(p_site,m,p_kind,p_path,p_source,p_campaign,p_country,p_region,p_town,p_device,1) on conflict(site_id,minute,kind,path,source,campaign,country,region,town,device) do update set count=public.datakip_counts.count+1;
 return true;
end;$$;
revoke execute on function public.datakip_ingest(uuid,text,text,text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.datakip_ingest(uuid,text,text,text,text,text,text,text,text,text) to service_role;
notify pgrst,'reload schema';
commit;
