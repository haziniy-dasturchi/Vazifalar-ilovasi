-- =============================================================
-- Topshiriqlar: o'chirish → ARXIV, arxivdan o'chirish → butunlay
-- =============================================================
-- Yangi tartib (20261121090600_topshiriq_ochirish.sql o'rniga):
--
--   1. "O'chirish" topshiriqni ro'yxatdan ARXIVga olib o'tadi
--      (`*_ochirgan_at`). Arxivdagi topshiriq hisobotda qoladi —
--      boshliq xodimga qancha ish berilganini baribir ko'radi.
--   2. O'chirayotgan odam xohlasa, qarshi tomon uchun ham o'chiradi
--      ("Falonchi uchun ham o'chirilsin"). Bu ham faqat arxivga
--      olib o'tadi — ikkinchi tomonning izi yo'qolmaydi.
--   3. Arxivdan o'chirish — butunlay (`*_yoqotgan_at`): o'sha odamga
--      topshiriq endi hech qayerda ko'rinmaydi. Ikkala tomon ham
--      butunlay o'chirsa, qator bazadan ketadi.
--   4. Arxivdan qaytarish mumkin (butunlay o'chirilmagan bo'lsa).
--
-- Avval o'chirilgan (bir tomon) topshiriqlar shu tomonning arxivida
-- paydo bo'ladi. Qayta ishga tushirishga chidamli.

alter table public.topshiriqlar
  add column if not exists yuboruvchi_yoqotgan_at timestamptz,
  add column if not exists qabul_yoqotgan_at      timestamptz;

comment on column public.topshiriqlar.yuboruvchi_ochirgan_at is
  'Yuboruvchi arxivga olib o''tgan payt (ro''yxatda yo''q, hisobotda bor).';
comment on column public.topshiriqlar.qabul_ochirgan_at is
  'Qabul qiluvchi arxivga olib o''tgan payt (ro''yxatda yo''q, hisobotda bor).';
comment on column public.topshiriqlar.yuboruvchi_yoqotgan_at is
  'Yuboruvchi arxivdan ham o''chirgan payt — unga endi ko''rinmaydi.';
comment on column public.topshiriqlar.qabul_yoqotgan_at is
  'Qabul qiluvchi arxivdan ham o''chirgan payt — unga endi ko''rinmaydi.';

-- -------------------------------------------------------------
-- Ko'rish: arxivdagisi ko'rinadi (arxiv va hisobot uchun),
-- butunlay o'chirilgani — yo'q. Ro'yxatdan arxivni ilova ajratadi.
-- -------------------------------------------------------------
drop policy if exists topshiriqlar_select on public.topshiriqlar;
create policy topshiriqlar_select on public.topshiriqlar
  for select to authenticated
  using (
    (yuboruvchi_id = (select auth.uid()) and yuboruvchi_yoqotgan_at is null)
    or (
      qabul_qiluvchi_email = (select public.joriy_email())
      and qabul_yoqotgan_at is null
    )
  );

-- -------------------------------------------------------------
-- Arxivga olib o'tish (o'chirish)
-- -------------------------------------------------------------
-- Eski bir argumentli imzo olib tashlanadi: aks holda
-- `topshiriqlarni_ochirish(p_idlar => ...)` ikki funksiyadan qaysi
-- biri ekanini Postgres ajrata olmasdi.
drop function if exists public.topshiriqlarni_ochirish(uuid[]);

create or replace function public.topshiriqlarni_ochirish(
  p_idlar    uuid[],
  p_ikkalasi boolean default false
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid   uuid := auth.uid();
  v_email text := public.joriy_email();
  v_soni  integer;
begin
  if v_uid is null then
    raise exception 'Avtorizatsiya talab qilinadi' using errcode = '42501';
  end if;

  -- Faqat o'zi ishtirok etgan topshiriqlar. `p_ikkalasi` bo'lsa
  -- qarshi tomon ham arxivga o'tadi (agar u butunlay o'chirmagan bo'lsa).
  update public.topshiriqlar t
     set yuboruvchi_ochirgan_at = case
           when t.yuboruvchi_id = v_uid or p_ikkalasi
             then coalesce(t.yuboruvchi_ochirgan_at, now())
           else t.yuboruvchi_ochirgan_at
         end,
         qabul_ochirgan_at = case
           when t.qabul_qiluvchi_email = v_email or p_ikkalasi
             then coalesce(t.qabul_ochirgan_at, now())
           else t.qabul_ochirgan_at
         end
   where t.id = any(p_idlar)
     and (
       (t.yuboruvchi_id = v_uid and t.yuboruvchi_yoqotgan_at is null)
       or (t.qabul_qiluvchi_email = v_email and t.qabul_yoqotgan_at is null)
     );

  get diagnostics v_soni = row_count;
  return v_soni;
end;
$$;

comment on function public.topshiriqlarni_ochirish(uuid[], boolean) is
  'Topshiriqlarni arxivga olib o''tadi; p_ikkalasi — qarshi tomon uchun ham.';

revoke all on function public.topshiriqlarni_ochirish(uuid[], boolean) from public, anon;
grant execute on function public.topshiriqlarni_ochirish(uuid[], boolean) to authenticated;

-- -------------------------------------------------------------
-- Arxivdan qaytarish
-- -------------------------------------------------------------
create or replace function public.topshiriqlarni_qaytarish(p_idlar uuid[])
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid   uuid := auth.uid();
  v_email text := public.joriy_email();
  v_soni  integer;
begin
  if v_uid is null then
    raise exception 'Avtorizatsiya talab qilinadi' using errcode = '42501';
  end if;

  update public.topshiriqlar t
     set yuboruvchi_ochirgan_at = case
           when t.yuboruvchi_id = v_uid then null else t.yuboruvchi_ochirgan_at
         end,
         qabul_ochirgan_at = case
           when t.qabul_qiluvchi_email = v_email then null else t.qabul_ochirgan_at
         end
   where t.id = any(p_idlar)
     and (
       (t.yuboruvchi_id = v_uid and t.yuboruvchi_yoqotgan_at is null)
       or (t.qabul_qiluvchi_email = v_email and t.qabul_yoqotgan_at is null)
     );

  get diagnostics v_soni = row_count;
  return v_soni;
end;
$$;

revoke all on function public.topshiriqlarni_qaytarish(uuid[]) from public, anon;
grant execute on function public.topshiriqlarni_qaytarish(uuid[]) to authenticated;

-- -------------------------------------------------------------
-- Arxivdan butunlay o'chirish
-- -------------------------------------------------------------
-- Faqat arxivdagini (avval arxivga o'tmagan topshiriq to'g'ridan-
-- to'g'ri yo'qolmaydi). Ikkala tomon ham butunlay o'chirsa — qator
-- (va unga bog'liq suhbat) bazadan ketadi.
create or replace function public.topshiriqlarni_butunlay_ochirish(p_idlar uuid[])
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid   uuid := auth.uid();
  v_email text := public.joriy_email();
  v_soni  integer;
begin
  if v_uid is null then
    raise exception 'Avtorizatsiya talab qilinadi' using errcode = '42501';
  end if;

  update public.topshiriqlar t
     set yuboruvchi_yoqotgan_at = case
           when t.yuboruvchi_id = v_uid and t.yuboruvchi_ochirgan_at is not null
             then coalesce(t.yuboruvchi_yoqotgan_at, now())
           else t.yuboruvchi_yoqotgan_at
         end,
         qabul_yoqotgan_at = case
           when t.qabul_qiluvchi_email = v_email and t.qabul_ochirgan_at is not null
             then coalesce(t.qabul_yoqotgan_at, now())
           else t.qabul_yoqotgan_at
         end
   where t.id = any(p_idlar)
     and (
       (t.yuboruvchi_id = v_uid and t.yuboruvchi_ochirgan_at is not null)
       or (t.qabul_qiluvchi_email = v_email and t.qabul_ochirgan_at is not null)
     );

  get diagnostics v_soni = row_count;

  delete from public.topshiriqlar t
   where t.id = any(p_idlar)
     and t.yuboruvchi_yoqotgan_at is not null
     and t.qabul_yoqotgan_at is not null;

  return v_soni;
end;
$$;

revoke all on function public.topshiriqlarni_butunlay_ochirish(uuid[]) from public, anon;
grant execute on function public.topshiriqlarni_butunlay_ochirish(uuid[]) to authenticated;
