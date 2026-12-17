-- =============================================================
-- Ta'riflar: "Oddiy kun" (bepul) va "Samarali kun" (obuna)
-- =============================================================
-- Samarali kun ochadi: Hisobot, Loyihalar, Topshiriq yuborish va
-- cheksiz papka. Oddiy kunda — Kiruvchi + 3 ta o'z papkasi.
--
-- To'lov mavjud Payme/Click oqimi orqali: `xayriyalar` qatoriga
-- `maqsad = 'obuna'` belgisi qo'yiladi. To'lov "tolandi" bo'lishi
-- bilan trigger obunani uzaytiradi — Payme/Click kodiga tegilmaydi.
-- Qo'llab-quvvatlash (xayriya) alohida, ixtiyoriy bo'lib qoladi.
--
-- Sinov muddati: ro'yxatdan o'tgandan keyin 14 kun Samarali kun.
-- Mavjud foydalanuvchilarga ham shu migratsiya paytidan 14 kun sovg'a.
--
-- Cheklovlar BAZADA tekshiriladi (ilova, MCP yoki to'g'ridan-to'g'ri
-- API — farqi yo'q). Xato matni 'TARIF:<sabab>' bilan boshlanadi —
-- ilova uni taniydi va ta'rif oynasini ko'rsatadi.
--
-- Qayta ishga tushirishga chidamli.

-- -------------------------------------------------------------
-- Narx va muddatlar (bitta joyda)
-- -------------------------------------------------------------
create or replace function public.tarif_oylik_narx_tiyin()
returns bigint language sql immutable as $$ select 490000::bigint $$;  -- 4 900 so'm

create or replace function public.tarif_bepul_papka_soni()
returns integer language sql immutable as $$ select 3 $$;

-- -------------------------------------------------------------
-- Obunalar
-- -------------------------------------------------------------
create table if not exists public.obunalar (
  user_id     uuid        primary key references auth.users (id) on delete cascade,
  tugash      timestamptz not null,
  updated_at  timestamptz not null default now()
);

comment on table public.obunalar is
  'Samarali kun obunasi: tugash vaqtigacha amal qiladi. Faqat trigger/funksiyalar yozadi.';

alter table public.obunalar enable row level security;
revoke all on public.obunalar from anon, authenticated;
grant select on public.obunalar to authenticated;
drop policy if exists obunalar_select_own on public.obunalar;
create policy obunalar_select_own on public.obunalar
  for select to authenticated using (user_id = auth.uid());

-- Mavjud foydalanuvchilarga 14 kun sovg'a
insert into public.obunalar (user_id, tugash)
select u.id, now() + interval '14 days' from auth.users u
on conflict (user_id) do nothing;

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
    exists (select 1 from public.obunalar o where o.user_id = p_user and o.tugash > now())
    -- Yangi foydalanuvchi: ro'yxatdan o'tgandan keyin 14 kun
    or exists (select 1 from auth.users u where u.id = p_user and u.created_at > now() - interval '14 days')
  );
$$;

revoke all on function public.samaralimi(uuid) from public, anon;
grant execute on function public.samaralimi(uuid) to authenticated;

/** Ilova uchun: ta'rif va qachongacha */
create or replace function public.mening_tarifim()
returns table (samarali boolean, tugash timestamptz, sinov boolean)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with o as (select tugash from public.obunalar where user_id = auth.uid()),
       s as (select created_at + interval '14 days' as tugash from auth.users where id = auth.uid())
  select public.samaralimi(auth.uid()),
         greatest((select tugash from o), (select tugash from s)),
         -- Faqat ro'yxatdan o'tish sinovi tufayli (hali to'lanmagan)
         coalesce((select tugash from o), '-infinity'::timestamptz) <= now()
           and (select tugash from s) > now();
$$;

revoke all on function public.mening_tarifim() from public, anon;
grant execute on function public.mening_tarifim() to authenticated;

-- -------------------------------------------------------------
-- To'lov → obuna
-- -------------------------------------------------------------
alter table public.xayriyalar add column if not exists maqsad text not null default 'xayriya';
alter table public.xayriyalar drop constraint if exists xayriya_maqsad_chk;
alter table public.xayriyalar add constraint xayriya_maqsad_chk check (maqsad in ('xayriya', 'obuna'));
-- Necha kunlik obuna (to'lov paytida belgilanadi). null — summadan hisoblanadi
alter table public.xayriyalar add column if not exists obuna_kun integer;
alter table public.xayriyalar add column if not exists obuna_berildi boolean not null default false;

-- Payme jamg'armali hisobining keyingi to'lovlari birinchisining maqsadini oladi
create or replace function public.xayriya_maqsadini_meros()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.hisob_id is not null then
    select x.maqsad into new.maqsad from public.xayriyalar x where x.id = new.hisob_id;
    new.maqsad := coalesce(new.maqsad, 'xayriya');
    new.obuna_kun := null;  -- summadan hisoblanadi
  end if;
  return new;
end;
$$;

drop trigger if exists xayriya_maqsadini_meros on public.xayriyalar;
create trigger xayriya_maqsadini_meros
  before insert on public.xayriyalar
  for each row execute function public.xayriya_maqsadini_meros();

create or replace function public.obunani_uzaytir()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_kun integer;
begin
  if new.maqsad <> 'obuna' or new.holat <> 'tolandi' or new.obuna_berildi
     or new.foydalanuvchi_id is null then
    return null;
  end if;

  v_kun := coalesce(new.obuna_kun, floor(new.summa_tiyin * 30.0 / public.tarif_oylik_narx_tiyin())::integer);

  -- Bir to'lov — bir marta (Payme/Click so'rovni takrorlashi mumkin)
  update public.xayriyalar set obuna_berildi = true
   where id = new.id and not obuna_berildi;
  if not found or v_kun <= 0 then
    return null;
  end if;

  insert into public.obunalar as o (user_id, tugash)
  values (new.foydalanuvchi_id, now() + make_interval(days => v_kun))
  on conflict (user_id) do update
    set tugash = greatest(o.tugash, now()) + make_interval(days => v_kun),
        updated_at = now();

  return null;
end;
$$;

drop trigger if exists obunani_uzaytir on public.xayriyalar;
create trigger obunani_uzaytir
  after insert or update of holat on public.xayriyalar
  for each row execute function public.obunani_uzaytir();

/*
  Obuna to'lovini boshlash. Davr: 1 oy yoki 12 oy (12 oy — 10 oy
  narxida). Qaytgan ID bilan ilova Payme/Click havolasini yasaydi.
*/
create or replace function public.obuna_yarat(p_tizim text, p_oylar integer default 1)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_summa bigint;
  v_kun integer;
begin
  if auth.uid() is null then
    raise exception 'Kirish kerak' using errcode = '42501';
  end if;
  if p_tizim not in ('payme', 'click') then
    raise exception 'Noma''lum to''lov tizimi: %', p_tizim using errcode = '22023';
  end if;
  if p_oylar = 1 then
    v_summa := public.tarif_oylik_narx_tiyin();
    v_kun := 30;
  elsif p_oylar = 12 then
    v_summa := public.tarif_oylik_narx_tiyin() * 10;
    v_kun := 365;
  else
    raise exception 'Davr 1 yoki 12 oy bo''lishi kerak' using errcode = '22023';
  end if;

  insert into public.xayriyalar (foydalanuvchi_id, summa_tiyin, tizim, maqsad, obuna_kun)
  values (auth.uid(), v_summa, p_tizim, 'obuna', v_kun)
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.obuna_yarat(text, integer) from public, anon;
grant execute on function public.obuna_yarat(text, integer) to authenticated;

-- -------------------------------------------------------------
-- Cheklovlar
-- -------------------------------------------------------------

-- 1. Papkalar soni. Kiruvchi, Loyihalar, arxivdagilar va tanishuv
--    mashq papkasi (belgisi 'goya') sanalmaydi.
create or replace function public.tarif_papka_chegarasi()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.is_inbox or new.is_projects or new.icon = 'goya' then
    return new;
  end if;
  if public.samaralimi(new.user_id) then
    return new;
  end if;
  if (select count(*) from public.folders f
       where f.user_id = new.user_id
         and not f.is_inbox and not f.is_projects and not f.is_archived
         and f.icon is distinct from 'goya') >= public.tarif_bepul_papka_soni() then
    raise exception 'TARIF:papka' using errcode = 'P0001',
      hint = 'Oddiy kunda papkalar soni cheklangan. Samarali kunda — cheksiz.';
  end if;
  return new;
end;
$$;

drop trigger if exists tarif_papka_chegarasi on public.folders;
create trigger tarif_papka_chegarasi
  before insert on public.folders
  for each row execute function public.tarif_papka_chegarasi();

-- Arxivdan qaytarish ham yangi papka ochish bilan teng
drop trigger if exists tarif_papka_arxivdan on public.folders;
create trigger tarif_papka_arxivdan
  before update of is_archived on public.folders
  for each row
  when (old.is_archived and not new.is_archived)
  execute function public.tarif_papka_chegarasi();

-- 2. Loyihalar: Loyihalar papkasida yangi loyiha (bo'lim) ochish.
--    Papka EGASINING ta'rifi tekshiriladi (ulashilgan loyihada ham).
create or replace function public.tarif_loyiha_chegarasi()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_egasi uuid;
begin
  select f.user_id into v_egasi from public.folders f
   where f.id = new.folder_id and f.is_projects;
  if v_egasi is not null and not public.samaralimi(v_egasi) then
    raise exception 'TARIF:loyiha' using errcode = 'P0001',
      hint = 'Loyihalar Samarali kunda.';
  end if;
  return new;
end;
$$;

drop trigger if exists tarif_loyiha_chegarasi on public.sections;
create trigger tarif_loyiha_chegarasi
  before insert on public.sections
  for each row execute function public.tarif_loyiha_chegarasi();

-- 3. Topshiriq YUBORISH. Kelgan topshiriqni qabul qilish, bajarish va
--    topshirish bepul ta'rifda ham ishlaydi — aks holda yuboruvchining
--    (to'lagan odamning) ishi to'xtab qolardi.
create or replace function public.tarif_topshiriq_chegarasi()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.samaralimi(new.yuboruvchi_id) then
    raise exception 'TARIF:topshiriq' using errcode = 'P0001',
      hint = 'Topshiriq yuborish Samarali kunda.';
  end if;
  return new;
end;
$$;

drop trigger if exists tarif_topshiriq_chegarasi on public.topshiriqlar;
create trigger tarif_topshiriq_chegarasi
  before insert on public.topshiriqlar
  for each row execute function public.tarif_topshiriq_chegarasi();
