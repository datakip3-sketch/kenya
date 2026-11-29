begin;
-- Read-only aggregate details; caller's existing datakip_counts RLS applies.
create or replace function public.datakip_overview_details(
 p_site uuid,p_days integer default 7,p_country text default null,p_region text default null,
 p_town text default null,p_source text default null,p_path text default null
) returns jsonb language sql stable security invoker set search_path='' as $$
with base as (
 select minute,kind,device,count from public.datakip_counts
 where site_id=p_site and minute>=now()-make_interval(days=>greatest(1,least(p_days,90)))
 and (p_country is null or country=p_country) and (p_region is null or region=p_region)
 and (p_town is null or town=p_town) and (p_source is null or source=p_source)
 and (p_path is null or path=p_path)
),
events as (select kind label,sum(count) n from base where kind<>'pageview' group by kind),
platforms as (
 select case when split_part(device,' · ',2) in ('Android','iOS','Windows','macOS','Linux','ChromeOS') then split_part(device,' · ',2) else 'Unknown' end label,sum(count) n
 from base where kind='pageview' group by 1
),
minute_counts as (
 select minute,kind,sum(count) n from base where kind in ('pageview','phone_click','whatsapp_click') group by minute,kind
),
recent as (
 select *,row_number() over(partition by kind order by minute desc) rn from minute_counts
)
select jsonb_build_object(
 'events',coalesce((select jsonb_agg(to_jsonb(events) order by n desc,label) from events),'[]'::jsonb),
 'platforms',coalesce((select jsonb_agg(to_jsonb(platforms) order by n desc,label) from platforms),'[]'::jsonb),
 'recent',coalesce((select jsonb_agg(jsonb_build_object('minute',minute,'kind',kind,'n',n) order by minute desc,kind) from recent where rn<=20),'[]'::jsonb)
);
$$;
revoke execute on function public.datakip_overview_details(uuid,integer,text,text,text,text,text) from public,anon;
grant execute on function public.datakip_overview_details(uuid,integer,text,text,text,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
