alter table public.datakip_sites add column if not exists verification_method text check (verification_method in ('script','dns')), add column if not exists last_install_check_at timestamptz;
update public.datakip_sites set verification_method='dns' where verified_at is not null and verification_method is null;
revoke update(verification_method,last_install_check_at) on public.datakip_sites from anon,authenticated;
grant update(verification_method,last_install_check_at) on public.datakip_sites to service_role;