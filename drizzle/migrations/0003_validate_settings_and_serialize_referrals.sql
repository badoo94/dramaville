ALTER TABLE public.plans ADD CONSTRAINT plan_days_positive CHECK(days>0) NOT VALID;
ALTER TABLE public.plans ADD CONSTRAINT payment_link_https CHECK(payment_url='' OR payment_url ~ '^https://[^[:space:]]+$') NOT VALID;
ALTER TABLE public.referral_settings VALIDATE CONSTRAINT referral_reward_nonnegative;
CREATE OR REPLACE FUNCTION public.apply_referral(_code text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
declare uid uuid := auth.uid(); me public.profiles; ref public.profiles; s public.referral_settings; cnt int; p public.plans; cur timestamptz; new_end timestamptz;
begin
 if uid is null then return false; end if;
 select * into me from public.profiles where id=uid FOR UPDATE;
 if NOT FOUND or me.referred_by is not null or me.created_at < now() - interval '1 day' then return false; end if;
 select * into ref from public.profiles where referral_code=upper(trim(_code));
 if not found or ref.id=uid then return false; end if;
 update public.profiles set referred_by=ref.id where id=uid;
 insert into public.referrals(referrer_id,referred_id) values(ref.id,uid) on conflict do nothing;
 select * into s from public.referral_settings where id=1;
 if s.coins_enabled then update public.profiles set coins=coins+s.coins_per_invite where id=ref.id; end if;
 select count(*) into cnt from public.referrals where referrer_id=ref.id;
 if s.vip_enabled and s.vip_threshold>0 and cnt % s.vip_threshold=0 then
 select * into p from public.plans where id=s.vip_plan_id;
 cur:=case when p.scope='afro' then ref.vip_afro_until else ref.vip_general_until end;
 new_end:=greatest(coalesce(cur,now()),now())+make_interval(days=>p.days);
 insert into public.vip_subscriptions(user_id,plan_id,source,ends_at) values(ref.id,p.id,'referral',new_end);
 if p.scope='afro' then update public.profiles set vip_afro_until=new_end where id=ref.id; else update public.profiles set vip_general_until=new_end where id=ref.id; end if;
 end if;
 return true;
end $$;