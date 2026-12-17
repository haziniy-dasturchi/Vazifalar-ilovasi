-- =============================================================
-- Sovg'a muddati 1-fevralgacha + obuna tugashi eslatmalari
-- =============================================================
-- 1. Hamma foydalanuvchi (yangi va eski) 2027-yil 1-fevral 00:00
--    (Toshkent) gacha Samarali kunda. Bitta joyda:
--    `tarif_sovga_tugash()`.
-- 2. Sovg'a davrida qilingan to'lov sovg'a TUGAGACH boshlanadi —
--    odam to'lagan kunlarini sovg'a ichida yo'qotmaydi. Mavjud
--    to'lovlar davri ham shunga ko'ra suriladi.
-- 3. Samarali kun tugashiga 10, 5 va 1 kun qolganda push eslatma
--    (sovg'a, sinov va to'langan obuna — hammasi uchun). Ertalab
--    10:00 dan keyin (Toshkent), har kun/muddat uchun bir marta.
--    Yuborishni `eslatma-yuborish` funksiyasi qiladi.
--
-- Qayta ishga tushirishga chidamli.

create or replace function public.tarif_sovga_tugash()
returns timestamptz language sql immutable as $$ select '2027-02-01 00:00:00+05'::timestamptz $$;

-- -------------------------------------------------------------
-- Holat
-- -------------------------------------------------------------
create or replace function public.samaralimi(p_user uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_user is not null and (
    now() < public.tarif_sovga_tugash()
    or exists (select 1 from public.obunalar o where o.user_id = p_user and o.tugash > now())
    or exists (select 1 from auth.users u where u.id = p_user and u.created_at > now() - interval '14 days')
  );
$$;

/** Samarali kun qachongacha (sovg'a, sinov yoki obuna — eng uzog'i) */
create or replace function public.samarali_tugash(p_user uuid)
returns timestamptz
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select greatest(
    (select o.tugash from public.obunalar o where o.user_id = p_user),
    (select u.created_at + interval '14 days' from auth.users u where u.id = p_user),
    public.tarif_sovga_tugash()
  );
$$;

revoke all on function public.samarali_tugash(uuid) from public, anon, authenticated;

-- Qaytadigan ustunlar o'zgardi (`sovga`) — avval olib tashlanadi
drop function if exists public.mening_tarifim();
create function public.mening_tarifim()
returns table (samarali boolean, tugash timestamptz, sinov boolean, sovga boolean)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with o as (select tugash from public.obunalar where user_id = auth.uid()),
       s as (select created_at + interval '14 days' as tugash from auth.users where id = auth.uid()),
       q as (
         select coalesce((select tugash from o), '-infinity'::timestamptz) as obuna,
                coalesce((select tugash from s), '-infinity'::timestamptz) as sinov,
                public.tarif_sovga_tugash() as sovga
       )
  select public.samaralimi(auth.uid()),
         greatest(q.obuna, q.sinov, q.sovga),
         -- Ro'yxatdan o'tish sinovi eng uzog'i bo'lsa
         q.sinov > now() and q.sinov >= q.obuna and q.sinov >= q.sovga,
         -- Umumiy sovg'a eng uzog'i bo'lsa (obuna ham, sinov ham undan oldin tugaydi)
         q.sovga > now() and q.sovga > q.obuna and q.sovga > q.sinov
    from q;
$$;

revoke all on function public.mening_tarifim() from public, anon;
grant execute on function public.mening_tarifim() to authenticated;

-- -------------------------------------------------------------
-- To'lov → obuna: davr sovg'a tugagandan keyin boshlanadi
-- -------------------------------------------------------------
create or replace function public.obunani_uzaytir()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_kun   integer;
  v_boshi timestamptz;
  v_oxiri timestamptz;
begin
  if new.maqsad <> 'obuna' or new.holat <> 'tolandi' or new.obuna_berildi
     or new.foydalanuvchi_id is null then
    return null;
  end if;

  v_kun := coalesce(new.obuna_kun, floor(new.summa_tiyin * 30.0 / public.tarif_oylik_narx_tiyin())::integer);
  if v_kun <= 0 then
    update public.xayriyalar set obuna_berildi = true where id = new.id and not obuna_berildi;
    return null;
  end if;

  perform 1 from public.obunalar where user_id = new.foydalanuvchi_id for update;
  select greatest(o.tugash, now(), public.tarif_sovga_tugash()) into v_boshi
    from public.obunalar o where o.user_id = new.foydalanuvchi_id;
  v_boshi := coalesce(v_boshi, greatest(now(), public.tarif_sovga_tugash()));
  v_oxiri := v_boshi + make_interval(days => v_kun);

  update public.xayriyalar
     set obuna_berildi = true, obuna_boshi = v_boshi, obuna_oxiri = v_oxiri
   where id = new.id and not obuna_berildi;
  if not found then
    return null;
  end if;

  insert into public.obunalar as o (user_id, tugash)
  values (new.foydalanuvchi_id, v_oxiri)
  on conflict (user_id) do update
    set tugash = excluded.tugash, updated_at = now();

  return null;
end;
$$;

-- Mavjud to'lovlar: sovg'a ichiga tushgan davrlar uning oxiridan
-- ketma-ket qayta joylanadi (har bir to'lov o'z kunlarini saqlaydi)
do $$
declare
  r       record;
  v_user  uuid;
  v_oxiri timestamptz;
  v_kun   integer;
begin
  for r in
    select x.id, x.foydalanuvchi_id, x.obuna_kun, x.summa_tiyin, x.obuna_boshi, x.obuna_oxiri
      from public.xayriyalar x
     where x.maqsad = 'obuna' and x.holat = 'tolandi' and x.obuna_berildi
       and x.obuna_oxiri is not null
       and x.obuna_oxiri > now()
     order by x.foydalanuvchi_id, x.obuna_boshi
  loop
    if v_user is distinct from r.foydalanuvchi_id then
      if v_user is not null then
        update public.obunalar set tugash = greatest(tugash, v_oxiri), updated_at = now() where user_id = v_user;
      end if;
      v_user := r.foydalanuvchi_id;
      v_oxiri := public.tarif_sovga_tugash();
    end if;
    v_kun := coalesce(r.obuna_kun, floor(r.summa_tiyin * 30.0 / public.tarif_oylik_narx_tiyin())::integer);
    -- Allaqachon sovg'adan keyin bo'lsa — joyida qoladi
    if r.obuna_boshi >= v_oxiri then
      v_oxiri := r.obuna_oxiri;
    else
      update public.xayriyalar
         set obuna_boshi = v_oxiri, obuna_oxiri = v_oxiri + make_interval(days => v_kun)
       where id = r.id;
      v_oxiri := v_oxiri + make_interval(days => v_kun);
    end if;
  end loop;
  if v_user is not null then
    update public.obunalar set tugash = greatest(tugash, v_oxiri), updated_at = now() where user_id = v_user;
  end if;
end;
$$;

-- -------------------------------------------------------------
-- Eslatmalar
-- -------------------------------------------------------------
create table if not exists public.obuna_eslatmalari (
  user_id    uuid    not null references auth.users (id) on delete cascade,
  tugash     date    not null,  -- qaysi tugash sanasi uchun (Toshkent)
  kun        integer not null,  -- 10, 5 yoki 1
  yuborildi_at timestamptz not null default now(),
  primary key (user_id, tugash, kun)
);

comment on table public.obuna_eslatmalari is
  'Obuna tugashi eslatmasi kimga, qaysi muddat va necha kun qolganda yuborilgan (takrorlanmasin).';

alter table public.obuna_eslatmalari enable row level security;
revoke all on public.obuna_eslatmalari from anon, authenticated;

/*
  Hozir yuborilishi kerak bo'lgan eslatmalar (har qurilma uchun bir
  qator). Faqat Toshkent vaqti bilan 10:00 dan keyin — tunda emas.
  Muddat uzaygan bo'lsa (to'lov qilindi), qolgan kun 10/5/1 ga mos
  kelmaydi va eslatma chiqmaydi.
*/
create or replace function public.kutilayotgan_obuna_eslatmalari()
returns table (
  user_id   uuid,
  tugash    date,
  kun       integer,
  tolagan   boolean,
  platform  text,
  endpoint  text,
  p256dh    text,
  auth      text,
  fcm_token text
)
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  with bugun as (select (now() at time zone 'Asia/Tashkent') as hozir),
  odamlar as (
    select u.id,
           (public.samarali_tugash(u.id) at time zone 'Asia/Tashkent')::date as tugash
      from auth.users u
  ),
  kerak as (
    select o.id, o.tugash, (o.tugash - (b.hozir)::date) as kun
      from odamlar o, bugun b
     where extract(hour from b.hozir) >= 10
       and (o.tugash - (b.hozir)::date) in (10, 5, 1)
  )
  select k.id, k.tugash, k.kun,
         exists (select 1 from public.xayriyalar x
                  where x.foydalanuvchi_id = k.id and x.maqsad = 'obuna' and x.holat = 'tolandi'),
         s.platform, s.endpoint, s.p256dh, s.auth, s.fcm_token
    from kerak k
    join public.push_subscriptions s on s.user_id = k.id
   where not exists (
     select 1 from public.obuna_eslatmalari e
      where e.user_id = k.id and e.tugash = k.tugash and e.kun = k.kun
   );
$$;

revoke all on function public.kutilayotgan_obuna_eslatmalari() from public, anon, authenticated;
grant execute on function public.kutilayotgan_obuna_eslatmalari() to service_role;

create or replace function public.obuna_eslatmasi_yuborildi(p_user uuid, p_tugash date, p_kun integer)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  insert into public.obuna_eslatmalari (user_id, tugash, kun)
  values (p_user, p_tugash, p_kun)
  on conflict do nothing;
$$;

revoke all on function public.obuna_eslatmasi_yuborildi(uuid, date, integer) from public, anon, authenticated;
grant execute on function public.obuna_eslatmasi_yuborildi(uuid, date, integer) to service_role;
