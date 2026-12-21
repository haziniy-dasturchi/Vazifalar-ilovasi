-- =============================================================
-- Ulashilgan papkada bitta vazifa — BIR NECHTA ijrochiga
-- =============================================================
-- Muammo (20261216090000_vazifa_masuli.sql dan keyin):
--   * `masul_id` bitta — vazifani ikki kishiga berib bo'lmasdi;
--   * mas'ul tanlanmasa, vazifa hammada ko'rinar va birinchi bajargan
--     odam uni IKKALASI uchun ham yopardi;
--   * kim bajargani hech qayerda saqlanmasdi.
--
-- Yechim ("har biri bajaradi" rejimi):
--   * `tasks.ijrochilar` — ijrochilar ro'yxati (tartib bilan);
--   * `tasks.ijro_holati` — kim qachon bajargani: {"<user_id>": "<vaqt>"};
--   * har ijrochi faqat O'Z qismini belgilaydi (`ijrochi_bajardi`);
--     hammasi bajargach vazifa o'zi "done" bo'ladi (`complete_task`);
--   * birortasi belgini olib tashlasa — vazifa yana ochiladi.
--
-- Ziddiyatsiz: har odam faqat o'z kalitini yozadi, `jsonb` birlashtirish
-- serverda atomar — offlayn navbatdagi yozuvlar bir-birini bosib ketmaydi.
--
-- Eski ilova versiyalari bilan moslik: `masul_id` = birinchi ijrochi
-- (trigger saqlab turadi). Eski ilova mas'ulni o'zgartirsa — ijrochilar
-- ro'yxati shu bitta odamga tushadi.
--
-- Qayta ishga tushirishga chidamli. 20261216090000_vazifa_masuli.sql
-- va 20261217120000_ish_vaqti.sql dan KEYIN bajariladi.

alter table public.tasks
  add column if not exists ijrochilar  uuid[] not null default '{}',
  add column if not exists ijro_holati jsonb  not null default '{}'::jsonb;

comment on column public.tasks.ijrochilar is
  'Ulashilgan papkada vazifani bajaradiganlar (2+ bo''lsa — har biri bajarishi kerak). masul_id = birinchisi.';
comment on column public.tasks.ijro_holati is
  'Har ijrochi qachon bajargani: {"<user_id>": "<timestamptz>"}';

-- "Menga tegishli" filtri uchun (Bugun/Kelgusi: ijrochilar @> {men})
create index if not exists tasks_ijrochilar_idx on public.tasks using gin (ijrochilar)
  where cardinality(ijrochilar) > 0;

-- Mavjud mas'ullar ijrochilar ro'yxatiga ko'chiriladi
update public.tasks
   set ijrochilar = array[masul_id]
 where masul_id is not null
   and cardinality(ijrochilar) = 0;

-- -------------------------------------------------------------
-- Tekshiruv va masul_id bilan sinxron
-- -------------------------------------------------------------
create or replace function public.tasks_ijrochilar_tekshir()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_toza uuid[];
  v_odam uuid;
begin
  -- Faqat masul_id bilan yaratildi (eski ilova) → ro'yxat shu odamdan
  if tg_op = 'INSERT' and cardinality(new.ijrochilar) = 0 and new.masul_id is not null then
    new.ijrochilar := array[new.masul_id];
  end if;

  -- Eski ilova faqat masul_id ni o'zgartirdi → ro'yxat shu odamga tushadi
  if tg_op = 'UPDATE'
     and new.masul_id is distinct from old.masul_id
     and new.ijrochilar is not distinct from old.ijrochilar then
    new.ijrochilar := case when new.masul_id is null then '{}'::uuid[] else array[new.masul_id] end;
  end if;

  -- Takrorlarsiz, tartib saqlanadi
  select coalesce(array_agg(x order by i), '{}'::uuid[])
    into v_toza
    from (
      select x, min(i) as i
        from unnest(new.ijrochilar) with ordinality as u(x, i)
       where x is not null
       group by x
    ) s;

  if tg_op = 'INSERT' or new.ijrochilar is distinct from old.ijrochilar then
    -- Ro'yxat ataylab o'zgartirildi: noto'g'ri odam bo'lsa — rad
    foreach v_odam in array v_toza loop
      if not public.masul_bola_oladimi(new.folder_id, new.section_id, v_odam) then
        raise exception 'Bu odam vazifaga ijrochi bo''la olmaydi (papka a''zosi yoki tahrirlovchi emas)'
          using errcode = '42501';
      end if;
    end loop;
  else
    -- Vazifa ko'chirildi: endi a'zo bo'lmaganlar jim olib tashlanadi
    select coalesce(array_agg(x order by i), '{}'::uuid[])
      into v_toza
      from unnest(v_toza) with ordinality as u(x, i)
     where public.masul_bola_oladimi(new.folder_id, new.section_id, x);
  end if;

  new.ijrochilar := v_toza;
  new.masul_id := v_toza[1];

  -- Ro'yxatdan chiqqanlarning belgisi ham olib tashlanadi
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb)
    into new.ijro_holati
    from jsonb_each(coalesce(new.ijro_holati, '{}'::jsonb)) as h(k, v)
   where k::uuid = any (v_toza);

  return new;
end;
$$;

drop trigger if exists tasks_ijrochilar_tekshir on public.tasks;
-- Nomi "tasks_masul_tekshir" dan OLDIN keladi (alifbo) — masul_id
-- shu yerda to'g'rilangach, eski tekshiruv ham to'g'ri qiymatni ko'radi
create trigger tasks_ijrochilar_tekshir
  before insert or update of ijrochilar, masul_id, folder_id, section_id, ijro_holati on public.tasks
  for each row execute function public.tasks_ijrochilar_tekshir();

-- A'zo chiqarilsa / ko'ruvchiga tushirilsa — ijrochilardan ham olinadi
create or replace function public.ulashish_ijrochilarini_tozala()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if old.azo_id is null then
    return null;
  end if;

  update public.tasks t
     set ijrochilar = array_remove(t.ijrochilar, old.azo_id)
   where old.azo_id = any (t.ijrochilar)
     and (
       (old.section_id is null and t.folder_id = old.folder_id)
       or (old.section_id is not null and t.section_id = old.section_id)
     )
     and not public.masul_bola_oladimi(t.folder_id, t.section_id, old.azo_id);

  return null;
end;
$$;

drop trigger if exists ulashish_ijrochilarini_tozala on public.ulashishlar;
create trigger ulashish_ijrochilarini_tozala
  after delete or update of rol, azo_id on public.ulashishlar
  for each row execute function public.ulashish_ijrochilarini_tozala();

-- -------------------------------------------------------------
-- Ijrochi o'z qismini belgilaydi
-- -------------------------------------------------------------
-- security invoker: ijrochi papkada tahrirlovchi (yoki egasi), shuning
-- uchun `tasks` ning odatiy RLS'i yetarli. Takroriy chaqiruv xavfsiz.
--
-- p_next_due / p_client_computed — `complete_task` ga uzatiladi
-- (takrorlanuvchi vazifaning keyingi sanasi mijozda hisoblanadi).
create or replace function public.ijrochi_bajardi(
  p_task            uuid,
  p_bajardi         boolean,
  p_next_due        date    default null,
  p_client_computed boolean default false
)
returns public.tasks
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_men  uuid := auth.uid();
  v_task public.tasks;
begin
  select * into v_task from public.tasks t where t.id = p_task for update;
  if not found then
    raise exception 'Vazifa topilmadi' using errcode = 'P0002';
  end if;
  if v_men is null or not (v_men = any (v_task.ijrochilar)) then
    -- P0001: mijoz buni "holat ziddiyati" deb qabul qiladi (ro'yxat yangilanadi)
    raise exception 'Siz bu vazifaning ijrochisi emassiz' using errcode = 'P0001';
  end if;

  update public.tasks t
     set ijro_holati = case
           when p_bajardi then t.ijro_holati || jsonb_build_object(v_men::text, now())
           else t.ijro_holati - v_men::text
         end
   where t.id = p_task
  returning t.* into v_task;

  if p_bajardi then
    -- Hamma bajardimi?
    if v_task.status <> 'done'
       and not exists (
         select 1 from unnest(v_task.ijrochilar) x
          where not (v_task.ijro_holati ? x::text)
       ) then
      v_task := public.complete_task(p_task, false, p_next_due, p_client_computed);
      -- Takrorlanuvchi: keyingi galga surildi — hamma yana boshidan
      if v_task.status <> 'done' then
        update public.tasks t set ijro_holati = '{}'::jsonb
         where t.id = p_task
        returning t.* into v_task;
      end if;
    end if;
  elsif v_task.status = 'done' then
    -- Kimdir o'z belgisini olib tashladi — vazifa yana ochiq
    v_task := public.undo_complete_task(p_task);
  end if;

  return v_task;
end;
$$;

revoke execute on function public.ijrochi_bajardi(uuid, boolean, date, boolean) from public, anon;
grant  execute on function public.ijrochi_bajardi(uuid, boolean, date, boolean) to authenticated;

-- -------------------------------------------------------------
-- Eslatma HAR ijrochiga (hali bajarmaganlarga); ijrochi yo'q bo'lsa —
-- avvalgidek mas'ul yoki egasiga
-- -------------------------------------------------------------
create or replace function public.kutilayotgan_eslatmalar()
returns table (
  task_id   uuid,
  user_id   uuid,
  sarlavha  text,
  platform  text,
  endpoint  text,
  p256dh    text,
  auth      text,
  fcm_token text
)
language sql
security definer
set search_path = public, pg_temp
as $$
  select t.id, q.kim, t.title,
         s.platform, s.endpoint, s.p256dh, s.auth, s.fcm_token
  from public.tasks t
  cross join lateral unnest(
    case when cardinality(t.ijrochilar) > 0 then t.ijrochilar
         else array[coalesce(t.masul_id, t.user_id)] end
  ) as q(kim)
  join public.profiles p on p.id = q.kim
  join public.push_subscriptions s on s.user_id = q.kim
  where t.status <> 'done'
    and t.deleted_at is null
    and t.due_date is not null
    and t.due_time is not null
    and t.notified_at is null
    and not (t.ijro_holati ? q.kim::text)
    and ((t.due_date + t.due_time) at time zone p.timezone) <= now()
    and ((t.due_date + t.due_time) at time zone p.timezone) > now() - interval '1 hour'
$$;

revoke all on function public.kutilayotgan_eslatmalar() from public, anon, authenticated;
grant execute on function public.kutilayotgan_eslatmalar() to service_role;
