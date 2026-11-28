create type public.app_role as enum ('admin','user');
create table public.user_roles (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade not null, role app_role not null, unique(user_id, role));
grant select on public.user_roles to authenticated; grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create or replace function public.has_role(_user_id uuid, _role app_role) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from public.user_roles where user_id=_user_id and role=_role) $$;
create policy "own roles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text, coins integer not null default 0,
  referral_code text not null unique, referred_by uuid,
  vip_afro_until timestamptz, vip_general_until timestamptz,
  created_at timestamptz not null default now());
grant select on public.profiles to authenticated; grant update (display_name) on public.profiles to authenticated; grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "own profile read" on public.profiles for select to authenticated using (id=(select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));
create policy "own profile update" on public.profiles for update to authenticated using (id=(select auth.uid())) with check (id=(select auth.uid()));

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id, display_name, referral_code)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.plans (id text primary key, name text not null, scope text not null check (scope in ('afro','general')), days integer not null, price_label text not null default '', is_active boolean not null default true, sort_order integer not null default 0);
grant select on public.plans to anon, authenticated; grant update on public.plans to authenticated; grant all on public.plans to service_role;
alter table public.plans enable row level security;
create policy "plans read" on public.plans for select to anon, authenticated using (true);
create policy "plans admin update" on public.plans for update to authenticated using ((select public.has_role((select auth.uid()),'admin'))) with check ((select public.has_role((select auth.uid()),'admin')));
insert into public.plans values
('afrodrama-semaine','Plan Afro Drama — Semaine','afro',7,'1 500 FCFA',true,1),
('afrodrama-mois','Plan Afro Drama — Mois','afro',30,'5 000 FCFA',true,2),
('general-semaine','Plan Général — Semaine','general',7,'2 500 FCFA',true,3),
('general-mois','Plan Général — Mois','general',30,'8 000 FCFA',true,4);

create table public.referral_settings (id integer primary key default 1 check (id=1), coins_enabled boolean not null default true, coins_per_invite integer not null default 100, vip_enabled boolean not null default true, vip_threshold integer not null default 5, vip_plan_id text not null default 'general-semaine' references public.plans(id));
grant select on public.referral_settings to anon, authenticated; grant update on public.referral_settings to authenticated; grant all on public.referral_settings to service_role;
alter table public.referral_settings enable row level security;
create policy "ref settings read" on public.referral_settings for select to anon, authenticated using (true);
create policy "ref settings admin" on public.referral_settings for update to authenticated using ((select public.has_role((select auth.uid()),'admin'))) with check ((select public.has_role((select auth.uid()),'admin')));
insert into public.referral_settings(id) values (1);

create table public.referrals (id uuid primary key default gen_random_uuid(), referrer_id uuid not null, referred_id uuid not null unique, created_at timestamptz not null default now());
create index referrals_referrer_idx on public.referrals(referrer_id);
grant select on public.referrals to authenticated; grant all on public.referrals to service_role;
alter table public.referrals enable row level security;
create policy "own referrals" on public.referrals for select to authenticated using (referrer_id=(select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));

create table public.vip_subscriptions (id uuid primary key default gen_random_uuid(), user_id uuid not null, plan_id text not null references public.plans(id), source text not null default 'payment', starts_at timestamptz not null default now(), ends_at timestamptz not null, created_at timestamptz not null default now());
create index vip_subs_user_idx on public.vip_subscriptions(user_id, created_at desc);
grant select on public.vip_subscriptions to authenticated; grant all on public.vip_subscriptions to service_role;
alter table public.vip_subscriptions enable row level security;
create policy "own subs" on public.vip_subscriptions for select to authenticated using (user_id=(select auth.uid()) or (select public.has_role((select auth.uid()),'admin')));

create table public.series (id uuid primary key default gen_random_uuid(), source text not null check (source in ('apishort','manual')), provider text, external_id text, title text not null, category text not null default 'Afro Drama', synopsis text not null default '', poster_url text not null default '', has_seasons boolean not null default false, episode_count integer not null default 0, is_published boolean not null default true, created_at timestamptz not null default now(), unique(provider, external_id));
create table public.seasons (id uuid primary key default gen_random_uuid(), series_id uuid not null references public.series(id) on delete cascade, number integer not null, title text not null default '', unique(series_id, number));
create table public.episodes (id uuid primary key default gen_random_uuid(), series_id uuid not null references public.series(id) on delete cascade, season_id uuid references public.seasons(id) on delete cascade, number integer not null, title text not null default '', is_free boolean not null default false, video_url text not null default '', created_at timestamptz not null default now());
create index seasons_series_idx on public.seasons(series_id); create index episodes_series_idx on public.episodes(series_id, number); create index episodes_season_idx on public.episodes(season_id);
grant select on public.series, public.seasons, public.episodes to anon, authenticated;
grant insert, update, delete on public.series, public.seasons, public.episodes to authenticated;
grant all on public.series, public.seasons, public.episodes to service_role;
alter table public.series enable row level security; alter table public.seasons enable row level security; alter table public.episodes enable row level security;
create policy "series read" on public.series for select to anon, authenticated using (is_published or (select public.has_role((select auth.uid()),'admin')));
create policy "series ins" on public.series for insert to authenticated with check ((select public.has_role((select auth.uid()),'admin')));
create policy "series upd" on public.series for update to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "series del" on public.series for delete to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "seasons read" on public.seasons for select to anon, authenticated using (true);
create policy "seasons ins" on public.seasons for insert to authenticated with check ((select public.has_role((select auth.uid()),'admin')));
create policy "seasons upd" on public.seasons for update to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "seasons del" on public.seasons for delete to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "episodes read" on public.episodes for select to anon, authenticated using (true);
create policy "episodes ins" on public.episodes for insert to authenticated with check ((select public.has_role((select auth.uid()),'admin')));
create policy "episodes upd" on public.episodes for update to authenticated using ((select public.has_role((select auth.uid()),'admin')));
create policy "episodes del" on public.episodes for delete to authenticated using ((select public.has_role((select auth.uid()),'admin')));

create or replace function public.grant_plan(_plan_id text) returns timestamptz language plpgsql security definer set search_path=public as $$
declare uid uuid := auth.uid(); p public.plans; cur timestamptz; new_end timestamptz;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select * into p from public.plans where id=_plan_id; if not found then raise exception 'unknown plan'; end if;
  if exists (select 1 from public.vip_subscriptions where user_id=uid and plan_id=_plan_id and source='payment' and created_at > now() - interval '10 minutes') then
    select case when p.scope='afro' then vip_afro_until else vip_general_until end into cur from public.profiles where id=uid; return cur; end if;
  select case when p.scope='afro' then vip_afro_until else vip_general_until end into cur from public.profiles where id=uid;
  new_end := greatest(coalesce(cur, now()), now()) + make_interval(days => p.days);
  insert into public.vip_subscriptions(user_id, plan_id, source, ends_at) values (uid, _plan_id, 'payment', new_end);
  if p.scope='afro' then update public.profiles set vip_afro_until=new_end where id=uid; else update public.profiles set vip_general_until=new_end where id=uid; end if;
  return new_end;
end $$;

create or replace function public.apply_referral(_code text) returns boolean language plpgsql security definer set search_path=public as $$
declare uid uuid := auth.uid(); me public.profiles; ref public.profiles; s public.referral_settings; cnt int; p public.plans; cur timestamptz; new_end timestamptz;
begin
  if uid is null then return false; end if;
  select * into me from public.profiles where id=uid;
  if me.referred_by is not null or me.created_at < now() - interval '1 day' then return false; end if;
  select * into ref from public.profiles where referral_code=upper(trim(_code));
  if not found or ref.id=uid then return false; end if;
  update public.profiles set referred_by=ref.id where id=uid;
  insert into public.referrals(referrer_id, referred_id) values (ref.id, uid) on conflict do nothing;
  select * into s from public.referral_settings where id=1;
  if s.coins_enabled then update public.profiles set coins=coins+s.coins_per_invite where id=ref.id; end if;
  select count(*) into cnt from public.referrals where referrer_id=ref.id;
  if s.vip_enabled and s.vip_threshold>0 and cnt % s.vip_threshold = 0 then
    select * into p from public.plans where id=s.vip_plan_id;
    cur := case when p.scope='afro' then ref.vip_afro_until else ref.vip_general_until end;
    new_end := greatest(coalesce(cur, now()), now()) + make_interval(days => p.days);
    insert into public.vip_subscriptions(user_id, plan_id, source, ends_at) values (ref.id, p.id, 'referral', new_end);
    if p.scope='afro' then update public.profiles set vip_afro_until=new_end where id=ref.id; else update public.profiles set vip_general_until=new_end where id=ref.id; end if;
  end if;
  return true;
end $$;

create or replace function public.spend_coins(_amount int) returns integer language plpgsql security definer set search_path=public as $$
declare left_coins int;
begin
  if _amount <= 0 then raise exception 'bad amount'; end if;
  update public.profiles set coins=coins-_amount where id=auth.uid() and coins>=_amount returning coins into left_coins;
  if left_coins is null then raise exception 'insufficient'; end if;
  return left_coins;
end $$;

create or replace function public.claim_first_admin() returns boolean language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null or exists (select 1 from public.user_roles where role='admin') then return false; end if;
  insert into public.user_roles(user_id, role) values (auth.uid(),'admin'); return true;
end $$;
create or replace function public.admin_exists() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.user_roles where role='admin') $$;

revoke execute on function public.grant_plan(text), public.apply_referral(text), public.spend_coins(int), public.claim_first_admin() from public, anon;
grant execute on function public.grant_plan(text), public.apply_referral(text), public.spend_coins(int), public.claim_first_admin(), public.admin_exists() to authenticated;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, anon;

create policy "media admin read" on storage.objects for select to authenticated using (bucket_id='media' and (select public.has_role((select auth.uid()),'admin')));
create policy "media admin insert" on storage.objects for insert to authenticated with check (bucket_id='media' and (select public.has_role((select auth.uid()),'admin')));
create policy "media admin delete" on storage.objects for delete to authenticated using (bucket_id='media' and (select public.has_role((select auth.uid()),'admin')));
create index on public.vip_subscriptions(plan_id);
create index on public.referral_settings(vip_plan_id);