begin;
create or replace function public.datakip_create_site(p_owner uuid,p_name text,p_domain text,p_free_limit integer,p_pro_limit integer) returns jsonb language plpgsql security invoker set search_path='' as $$
declare n integer; lim integer; s public.datakip_sites%rowtype;
begin
perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
lim:=p_free_limit;
if exists(select 1 from public.datakip_subscriptions where user_id=p_owner and valid_until>now()) then lim:=p_pro_limit;end if;
select count(*) into n from public.datakip_sites where owner_id=p_owner;
if lim>0 and n>=lim then return jsonb_build_object('error','Website limit reached. Renew or upgrade your plan.');end if;
insert into public.datakip_sites(owner_id,name,domain) values(p_owner,p_name,p_domain) returning * into s;
return to_jsonb(s);
exception when unique_violation then return jsonb_build_object('error','This website is already registered.');when check_violation then return jsonb_build_object('error','Invalid website details.');
end;$$;
revoke insert on public.datakip_sites from authenticated;
revoke insert(name,domain) on public.datakip_sites from authenticated;
revoke all on function public.datakip_create_site(uuid,text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.datakip_create_site(uuid,text,text,integer,integer) to service_role;
commit;