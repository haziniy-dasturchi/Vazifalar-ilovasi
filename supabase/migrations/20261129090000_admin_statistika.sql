-- =============================================================
-- Admin statistikasi: adminlar, faollik jurnali, yig'ma RPC'lar
-- =============================================================
-- Nima qo'shiladi:
--
-- 1. `admins` — statistika ko'ra oladigan foydalanuvchilar. Email
--    kodga (mijozga ham, funksiyalarga ham) yozilmaydi: kim admin
--    ekanini faqat shu jadval belgilaydi. Mijoz jadvalni umuman
--    o'qiy olmaydi (RLS yoqilgan, siyosat yo'q) — faqat quyidagi
--    SECURITY DEFINER funksiyalar orqali.
--
-- 2. `foydalanuvchi_faolligi` — kim qaysi kuni (Toshkent vaqti)
--    qaysi platformada vazifa qo'shgan / tahrirlagan / bajargan.
--    DAU/WAU/MAU `last_sign_in_at` bo'yicha EMAS, shu jadval
--    bo'yicha hisoblanadi: kirish — faollik emas (sessiya oylab
--    yangilanmaydi, token esa fonda yangilanadi).
--    Kuniga bitta qator (user × kun × platforma) — har bir amal
--    alohida yozilmaydi, jadval kichik qoladi va shaxsiy
--    ma'lumot (vazifa matni va h.k.) umuman saqlanmaydi.
--
-- 3. `admin_holati()` va `admin_statistika(p_kunlar)` — faqat yig'ma
--    raqamlar qaytaradi. Admin bo'lmagan chaqiruvchiga
--    `admin_statistika` 42501 xatosini beradi.
--
-- Mavjud ma'lumot o'chirilmaydi va o'zgartirilmaydi.

-- -------------------------------------------------------------
-- 1. Adminlar
-- -------------------------------------------------------------
create table if not exists public.admins (
  user_id          uuid        primary key
                     references auth.users (id) on delete cascade,
  -- Statistika sahifasiga kirish nuqtasi bo'lgan loyiha (bo'lim).
  -- NOMI emas, ID'si saqlanadi: loyiha qayta nomlansa ham bog'lanish
  -- buzilmaydi. Loyiha o'chsa — bog'lanish shunchaki yo'qoladi.
  stats_section_id uuid
                     references public.sections (id) on delete set null,
  created_at       timestamptz not null default now()
);

comment on table public.admins is
  'Statistika ko''ra oladigan foydalanuvchilar. Mijoz to''g''ridan-to''g''ri o''qiy olmaydi — faqat admin_* funksiyalari orqali.';
comment on column public.admins.stats_section_id is
  'Loyihalar papkasidagi loyiha: nomi bosilganda /admin/stats ochiladi.';

alter table public.admins enable row level security;
-- Supabase yangi jadvallarga anon/authenticated'ga sukut bo'yicha
-- ruxsat beradi. RLS siyosatsiz ham hammasini to'sadi, lekin ikki
-- qavat himoya — bittasi adashib o'chirilsa ham ochilib qolmaydi.
revoke all on public.admins from anon, authenticated;

-- -------------------------------------------------------------
-- 2. Faollik jurnali
-- -------------------------------------------------------------
create table if not exists public.foydalanuvchi_faolligi (
  user_id   uuid not null references auth.users (id) on delete cascade,
  kun       date not null,
  platforma text not null default 'nomalum',

  constraint foydalanuvchi_faolligi_pk primary key (user_id, kun, platforma),
  constraint foydalanuvchi_faolligi_platforma_chk
    check (platforma in ('web', 'android', 'ios', 'nomalum'))
);

comment on table public.foydalanuvchi_faolligi is
  'Kunlik faollik: vazifa qo''shish/tahrirlash/bajarish. Kun Asia/Tashkent bo''yicha. Faqat statistika uchun.';
comment on column public.foydalanuvchi_faolligi.platforma is
  'web | android | ios — mijoz x-samara-platforma sarlavhasida yuboradi; eski yozuvlar va noma''lum holat — nomalum.';

-- Grafik va DAU/WAU/MAU kun oralig'i bo'yicha so'raladi
create index if not exists foydalanuvchi_faolligi_kun_idx
  on public.foydalanuvchi_faolligi (kun, user_id);

alter table public.foydalanuvchi_faolligi enable row level security;
revoke all on public.foydalanuvchi_faolligi from anon, authenticated;

-- -------------------------------------------------------------
-- Faollikni yozuvchi trigger
-- -------------------------------------------------------------
-- Faqat foydalanuvchi O'ZI qilgan o'zgarish hisoblanadi
-- (auth.uid() = qator egasi). Shunda tizim ishlari (pg_cron
-- eslatmalari `notified_at`ni yangilashi, boshqa odam yuborgan
-- topshiriqning vazifasi) birovni "faol" qilib ko'rsatmaydi.
create or replace function public.tg_faollikni_yoz()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid  uuid := auth.uid();
  v_plat text;
begin
  if v_uid is null or v_uid <> new.user_id then
    return null;
  end if;

  /*
    Statistika yozuvi HECH QACHON foydalanuvchining asosiy amalini
    buzmasligi kerak — sarlavha buzuq bo'lsa ham, jadval qulflangan
    bo'lsa ham vazifa saqlanaveradi. Shuning uchun har qanday xato
    shu yerda yutiladi.
  */
  begin
    v_plat := lower(coalesce(
      nullif(current_setting('request.headers', true), '')::json ->> 'x-samara-platforma',
      ''
    ));
    if v_plat not in ('web', 'android', 'ios') then
      v_plat := 'nomalum';
    end if;

    insert into public.foydalanuvchi_faolligi (user_id, kun, platforma)
    values (v_uid, (now() at time zone 'Asia/Tashkent')::date, v_plat)
    on conflict do nothing;
  exception when others then
    null;
  end;

  return null;
end;
$$;

drop trigger if exists tasks_faollik on public.tasks;
create trigger tasks_faollik
  after insert or update on public.tasks
  for each row execute function public.tg_faollikni_yoz();

-- -------------------------------------------------------------
-- O'tmishni to'ldirish (backfill)
-- -------------------------------------------------------------
-- Tahrirlash tarixi saqlanmagan, shuning uchun eski kunlar faqat
-- `task_events` (qo'shish, boshlash, bajarish, bekor qilish) va
-- vazifaning yaratilgan/bajarilgan vaqtidan tiklanadi. Platforma
-- noma'lum. `updated_at` ATAYLAB ishlatilmaydi: uni tizim ham
-- yangilaydi (eslatma yuborilganda), u odam faolligi emas.
insert into public.foydalanuvchi_faolligi (user_id, kun, platforma)
select distinct x.user_id, x.kun, 'nomalum'
from (
  select e.user_id, (e.created_at at time zone 'Asia/Tashkent')::date as kun
    from public.task_events e
  union
  select t.user_id, (t.created_at at time zone 'Asia/Tashkent')::date
    from public.tasks t
  union
  select t.user_id, (t.completed_at at time zone 'Asia/Tashkent')::date
    from public.tasks t
   where t.completed_at is not null
) x
join auth.users u on u.id = x.user_id
on conflict do nothing;

-- -------------------------------------------------------------
-- Admin yozuvi
-- -------------------------------------------------------------
-- Bu MA'LUMOT (seed), ilova mantiqi emas: funksiyalar va mijoz
-- emailni bilmaydi, faqat `admins` jadvaliga qaraydi. Admin
-- qo'shish/olib tashlash — shu jadvalga qator qo'shish/o'chirish.
--
-- Kirish nuqtasi bo'ladigan loyiha bir marta NOMI bo'yicha topiladi
-- va ID'si saqlanadi; shundan keyin nom ahamiyatsiz.
insert into public.admins (user_id, stats_section_id)
select
  u.id,
  (
    select s.id
      from public.sections s
      join public.folders f on f.id = s.folder_id
     where s.user_id = u.id
       and f.is_projects
       and s.name ilike 'Samara ilovasini real proyekt qilib ommaga taqdim qilish%'
     order by s.created_at
     limit 1
  )
from auth.users u
where lower(u.email) = 'haziniyilmmaskani2025@gmail.com'
on conflict (user_id) do update
  set stats_section_id = coalesce(public.admins.stats_section_id, excluded.stats_section_id);

-- -------------------------------------------------------------
-- 3. RPC: chaqiruvchi admin-mi va qaysi loyiha kirish nuqtasi
-- -------------------------------------------------------------
-- Admin bo'lmaganga XATO emas, `{admin: false}` qaytaradi: bu
-- funksiyani Loyihalar sahifasi chaqiradi va oddiy foydalanuvchida
-- konsolda qizil xato chiqmasligi kerak. Hech qanday boshqa
-- ma'lumot (kim admin, nechta admin) oshkor qilinmaydi.
create or replace function public.admin_holati()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'admin', a.user_id is not null,
    -- Loyiha hali ham shu adminniki va Loyihalar papkasida bo'lsagina
    -- qaytariladi; aks holda bog'lanish "yo'qolgan" hisoblanadi
    'stats_loyiha_id', (
      select s.id
        from public.sections s
        join public.folders f on f.id = s.folder_id
       where s.id = a.stats_section_id
         and s.user_id = a.user_id
         and f.is_projects
    )
  )
  from (select auth.uid() as uid) c
  left join public.admins a on a.user_id = c.uid;
$$;

comment on function public.admin_holati() is
  'Chaqiruvchi admin-mi va statistika loyihasining ID''si. Admin bo''lmasa {admin:false}.';

revoke execute on function public.admin_holati() from public, anon;
grant  execute on function public.admin_holati() to authenticated;

-- -------------------------------------------------------------
-- 4. RPC: yig'ma statistika
-- -------------------------------------------------------------
-- p_kunlar: 7 | 30 | 90 | null (hammasi). Grafik, retention kogortasi
-- va platforma taqsimoti shu davr bo'yicha; KPI kartochkalari esa
-- doim o'z ma'nosi bo'yicha (bugun/hafta/oy, jami).
--
-- Ta'riflar (sahifadagi izohlar shu bilan bir xil):
--   * kun — Asia/Tashkent;
--   * "shu hafta" — dushanbadan beri, "shu oy" — 1-sanadan beri;
--   * DAU — bugun, WAU — oxirgi 7 kun, MAU — oxirgi 30 kun
--     (bugun bilan), faollik jurnali bo'yicha;
--   * vazifalar — o'chirilmagan (deleted_at is null) vazifalar,
--     subtasklar bilan; bajarilgan — status = 'done';
--   * retention N — davrda ro'yxatdan o'tgan va ro'yxatdan
--     o'tganiga kamida N kun bo'lganlar ichidan, ro'yxatdan
--     o'tgan kunidan N kun yoki undan keyin kamida bir marta faol
--     bo'lganlar ulushi.
create or replace function public.admin_statistika(p_kunlar integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_tz     constant text := 'Asia/Tashkent';
  v_bugun  date := (now() at time zone v_tz)::date;
  v_boshi  date;
  v_natija jsonb;
begin
  if auth.uid() is null
     or not exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    raise exception 'Bu ma''lumot faqat admin uchun'
      using errcode = '42501';
  end if;

  if p_kunlar is not null and p_kunlar not in (7, 30, 90) then
    raise exception 'Davr noto''g''ri: %', p_kunlar using errcode = '22023';
  end if;

  if p_kunlar is null then
    -- "Hammasi": birinchi foydalanuvchi yoki birinchi faollik kunidan
    select least(
             coalesce(min((u.created_at at time zone v_tz)::date), v_bugun),
             coalesce((select min(f.kun) from public.foydalanuvchi_faolligi f), v_bugun)
           )
      into v_boshi
      from auth.users u;
    -- Grafik nuqtalari cheksiz o'smasin
    v_boshi := greatest(v_boshi, v_bugun - 3650);
  else
    v_boshi := v_bugun - (p_kunlar - 1);
  end if;

  with
  royxat as (
    select u.id, (u.created_at at time zone v_tz)::date as kun
      from auth.users u
  ),
  -- Har bir foydalanuvchining oxirgi faol kuni — retention uchun
  -- yetarli ("N kundan keyin qaytdimi" = oxirgi faolligi signup+N dan
  -- keyinmi), har kogorta a'zosi uchun alohida qidiruv kerak emas
  oxirgi as (
    select f.user_id, max(f.kun) as kun
      from public.foydalanuvchi_faolligi f
     group by f.user_id
  ),
  kunlar as (
    select g::date as kun
      from generate_series(v_boshi, v_bugun, interval '1 day') g
  ),
  kunlik as (
    select k.kun,
           coalesce(y.n, 0) as yangi,
           coalesce(a.n, 0) as faol
      from kunlar k
      left join (select r.kun, count(*) as n
                   from royxat r
                  where r.kun >= v_boshi
                  group by r.kun) y on y.kun = k.kun
      left join (select f.kun, count(distinct f.user_id) as n
                   from public.foydalanuvchi_faolligi f
                  where f.kun >= v_boshi
                  group by f.kun) a on a.kun = k.kun
  ),
  retention as (
    select n.n,
           count(r.id) filter (where r.kun <= v_bugun - n.n)                       as asos,
           count(r.id) filter (where r.kun <= v_bugun - n.n
                                 and o.kun >= r.kun + n.n)                         as qaytgan
      from (values (1), (7), (30)) n(n)
      left join royxat r on r.kun >= v_boshi
      left join oxirgi o on o.user_id = r.id
     group by n.n
  )
  select jsonb_build_object(
    'yangilangan', now(),
    'davr', jsonb_build_object('kunlar', p_kunlar, 'boshi', v_boshi, 'oxiri', v_bugun),

    'foydalanuvchilar', jsonb_build_object(
      'jami',  (select count(*) from royxat),
      'bugun', (select count(*) from royxat where kun = v_bugun),
      'hafta', (select count(*) from royxat
                 where kun >= date_trunc('week', v_bugun::timestamp)::date),
      'oy',    (select count(*) from royxat
                 where kun >= date_trunc('month', v_bugun::timestamp)::date),
      'davrda', (select count(*) from royxat where kun >= v_boshi)
    ),

    'faollik', jsonb_build_object(
      'dau', (select count(distinct f.user_id) from public.foydalanuvchi_faolligi f
               where f.kun = v_bugun),
      'wau', (select count(distinct f.user_id) from public.foydalanuvchi_faolligi f
               where f.kun > v_bugun - 7),
      'mau', (select count(distinct f.user_id) from public.foydalanuvchi_faolligi f
               where f.kun > v_bugun - 30)
    ),

    'vazifalar', (
      select jsonb_build_object(
               'jami', count(*),
               'bajarilgan', count(*) filter (where t.status = 'done')
             )
        from public.tasks t
       where t.deleted_at is null
    ),

    'kunlik', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'kun', k.kun, 'yangi', k.yangi, 'faol', k.faol) order by k.kun), '[]'::jsonb)
        from kunlik k
    ),

    'retention', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'kun', r.n, 'asos', r.asos, 'qaytgan', r.qaytgan) order by r.n), '[]'::jsonb)
        from retention r
    ),

    -- Davrda faol bo'lgan noyob foydalanuvchilar platforma bo'yicha.
    -- Bir odam ikkala platformada ishlasa, ikkalasida ham sanaladi.
    'platformalar', (
      select coalesce(jsonb_object_agg(p.platforma, p.soni), '{}'::jsonb)
        from (
          select f.platforma, count(distinct f.user_id) as soni
            from public.foydalanuvchi_faolligi f
           where f.kun >= v_boshi
           group by f.platforma
        ) p
    ),

    -- Interfeys tili — barcha foydalanuvchilar, profildagi qiymat.
    -- Noma'lum qiymatda ilova o'zbekchaga qaytadi, shu sababli u ham uz.
    'tillar', (
      select coalesce(jsonb_object_agg(l.til, l.soni), '{}'::jsonb)
        from (
          select case when p.lang in ('uz', 'en', 'ru') then p.lang else 'uz' end as til,
                 count(*) as soni
            from public.profiles p
            join auth.users u on u.id = p.id
           group by 1
        ) l
    )
  )
  into v_natija;

  return v_natija;
end;
$$;

comment on function public.admin_statistika(integer) is
  'Faqat admin: yig''ma statistika (soni, ulush, kunlik qatorlar). Shaxsiy ma''lumot qaytarmaydi.';

revoke execute on function public.admin_statistika(integer) from public, anon;
grant  execute on function public.admin_statistika(integer) to authenticated;
