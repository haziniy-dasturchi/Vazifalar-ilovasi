-- =============================================================
-- Samara — 2-dekabr yangilanishi
--   1. Papka va bo'lim (loyiha) izohi, loyiha havolasi
--   2. Ichma-ich kichik vazifalar (4 darajagacha, Todoist kabi)
--   3. Xayriya: izoh, e'tirofga rozilik, Payme "jamg'armali" hisob
-- =============================================================

-- -------------------------------------------------------------
-- 1. Izohlar va loyiha havolasi
-- -------------------------------------------------------------
alter table public.folders  add column if not exists izoh text;
alter table public.sections add column if not exists izoh text;
-- Loyihaga ulangan manzil (Telegram kanal, sayt...). Mijoz "@kanal" yoki
-- "t.me/kanal" ni to'liq https manzilga aylantirib yozadi.
alter table public.sections add column if not exists havola text;

alter table public.folders  drop constraint if exists folders_izoh_chk;
alter table public.folders  add  constraint folders_izoh_chk
  check (izoh is null or char_length(izoh) <= 2000);
alter table public.sections drop constraint if exists sections_izoh_chk;
alter table public.sections add  constraint sections_izoh_chk
  check (izoh is null or char_length(izoh) <= 2000);
-- Faqat http(s): "javascript:" kabi manzil bosilganda kod ishga tushmasin
alter table public.sections drop constraint if exists sections_havola_chk;
alter table public.sections add  constraint sections_havola_chk
  check (havola is null or (char_length(havola) <= 500 and havola ~* '^https?://[^\s]+$'));

comment on column public.folders.izoh  is 'Papka nima haqida — sarlavha ostida ko''rinadi.';
comment on column public.sections.izoh is 'Bo''lim/loyiha nima haqida — sarlavha ostida ko''rinadi.';
comment on column public.sections.havola is 'Loyihaga ulangan manzil (faqat http/https).';

-- -------------------------------------------------------------
-- 2. Ichma-ich kichik vazifalar
-- -------------------------------------------------------------
-- Avval: faqat 1 daraja. Endi: asosiy vazifa + 4 daraja ichma-ich.
-- Chegara bor, chunki telefonda 5-6 darajali ro'yxat o'qib bo'lmas
-- darajada torayib ketadi.

/** Vazifaning o'zi va barcha avlodlari (bolasi, nevarasi ...) */
create or replace function public.vazifa_avlodlari(p_id uuid)
returns table (id uuid)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with recursive a as (
    select t.id, 0 as d from public.tasks t where t.id = p_id
    union all
    select c.id, a.d + 1 from public.tasks c join a on c.parent_id = a.id
    where a.d < 20
  )
  select a.id from a where a.id <> p_id
$$;

create or replace function public.tg_tasks_hierarchy()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_parent    public.tasks;
  v_chuqurlik integer;  -- otaning darajasi (asosiy vazifa = 1)
  v_balandlik integer;  -- shu vazifa ostidagi darajalar soni
begin
  if new.parent_id is null then
    return new;
  end if;

  select * into v_parent from public.tasks t where t.id = new.parent_id;
  if not found then
    raise exception 'Ota-vazifa topilmadi: %', new.parent_id using errcode = 'P0002';
  end if;

  if v_parent.user_id <> new.user_id then
    raise exception 'Kichik vazifa ota-vazifa bilan bir foydalanuvchiga tegishli bo''lishi kerak'
      using errcode = 'P0001';
  end if;

  -- O'zini o'z avlodi ichiga qo'yib bo'lmaydi (aylana)
  if new.parent_id = new.id
     or exists (select 1 from public.vazifa_avlodlari(new.id) a where a.id = new.parent_id) then
    raise exception 'Vazifani o''z kichik vazifasi ichiga qo''yib bo''lmaydi' using errcode = 'P0001';
  end if;

  with recursive z as (
    select t.id, t.parent_id, 1 as d from public.tasks t where t.id = new.parent_id
    union all
    select t.id, t.parent_id, z.d + 1 from public.tasks t join z on t.id = z.parent_id
    where z.d < 20
  )
  select max(d) into v_chuqurlik from z;

  with recursive b as (
    select t.id, 0 as d from public.tasks t where t.id = new.id
    union all
    select c.id, b.d + 1 from public.tasks c join b on c.parent_id = b.id
    where b.d < 20
  )
  select coalesce(max(d), 0) into v_balandlik from b;

  if v_chuqurlik + 1 + v_balandlik > 5 then
    raise exception 'Kichik vazifalar eng ko''pi 4 daraja ichma-ich bo''ladi' using errcode = 'P0001';
  end if;

  -- Kichik vazifa doim ota-vazifa papkasi va bo'limida bo'ladi
  new.folder_id  := v_parent.folder_id;
  new.section_id := v_parent.section_id;
  return new;
end;
$$;

-- Ota ko'chirilsa — butun avlodi ko'chadi. Avval kichik vazifa uchun
-- darhol chiqib ketardi (1 daraja edi); endi har daraja o'z bolalarini
-- yangilaydi (trigger o'zi zanjir bo'lib pastga tushadi).
create or replace function public.tg_tasks_sync_children()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.tasks c
     set folder_id  = new.folder_id,
         section_id = new.section_id
   where c.parent_id = new.id
     and (c.folder_id, c.section_id) is distinct from (new.folder_id, new.section_id);
  return null;
end;
$$;

-- Yumshoq o'chirish avlodlarga ham tarqaladi. Busiz o'chirilgan otaning
-- kichik vazifalari "egasiz" qolib, papkada oddiy vazifa bo'lib chiqardi.
create or replace function public.tg_tasks_ochirish_avlodga()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  update public.tasks c
     set deleted_at = new.deleted_at
   where c.parent_id = new.id
     and c.deleted_at is null;
  return null;
end;
$$;

drop trigger if exists tasks_ochirish_avlodga on public.tasks;
create trigger tasks_ochirish_avlodga
  after update of deleted_at on public.tasks
  for each row
  when (old.deleted_at is null and new.deleted_at is not null)
  execute function public.tg_tasks_ochirish_avlodga();

-- complete_task: kichik vazifalar BARCHA darajada bajariladi / qayta
-- ochiladi. Qolgani 20261124090000 dagi variant bilan bir xil.
create or replace function public.complete_task(
  task_id           uuid,
  include_subtasks  boolean default false,
  p_next_due        date    default null,
  p_client_computed boolean default false
)
returns public.tasks
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_id    uuid := task_id;
  v_task  public.tasks;
  v_tz    text;
  v_today date;
  v_next  date;
  v_shift integer;
begin
  select * into v_task from public.tasks t where t.id = v_id for update;
  if not found then
    raise exception 'Vazifa topilmadi' using errcode = 'P0002';
  end if;

  -- Ochiq kichik vazifalar — barcha darajada
  if include_subtasks then
    update public.tasks c
       set status = 'done'
     where c.id in (select a.id from public.vazifa_avlodlari(v_id) a)
       and c.status <> 'done';
  end if;

  if v_task.status <> 'done' then
    update public.tasks t
       set status = 'done'
     where t.id = v_id
    returning t.* into v_task;
  end if;

  v_tz    := public.user_timezone(v_task.user_id);
  v_today := (now() at time zone v_tz)::date;

  if p_client_computed then
    v_next := p_next_due;
  elsif v_task.recurrence is not null then
    v_next := public.next_occurrence(v_task.due_date, v_task.recurrence, v_today);
  else
    v_next := null;
  end if;

  if v_next is not null then
    v_shift := v_next - coalesce(v_task.due_date, v_today);

    perform set_config('vazifalar.skip_events', 'on', true);

    update public.tasks t
       set status        = 'planned',
           due_date      = v_next,
           prev_due_date = coalesce(v_task.due_date, v_today),
           deadline      = case when t.deadline is null then null else t.deadline + v_shift end,
           started_at    = null,
           completed_at  = null
     where t.id = v_id
    returning t.* into v_task;

    -- Yangi takrorlanish uchun kichik vazifalar (barcha darajada) qayta ochiladi
    update public.tasks c
       set status       = 'planned',
           started_at   = null,
           completed_at = null
     where c.id in (select a.id from public.vazifa_avlodlari(v_id) a)
       and c.status <> 'planned';

    perform set_config('vazifalar.skip_events', 'off', true);
  end if;

  return v_task;
end;
$$;

revoke execute on function public.complete_task(uuid, boolean, date, boolean) from public;
grant  execute on function public.complete_task(uuid, boolean, date, boolean) to authenticated;
revoke execute on function public.vazifa_avlodlari(uuid) from public, anon;
grant  execute on function public.vazifa_avlodlari(uuid) to authenticated;

-- -------------------------------------------------------------
-- 3. Xayriya: izoh, e'tirof, jamg'armali hisob
-- -------------------------------------------------------------
-- Izoh — "nima uchun qo'llab-quvvatlayapsiz". To'lov tasdiqlangach
-- Samara fikrlar guruhiga boradi. `etirof` — odam ismi Samara
-- kanalida minnatdorchilik bilan tilga olinishiga rozimi.
alter table public.xayriyalar add column if not exists izoh text;
alter table public.xayriyalar add column if not exists etirof boolean not null default false;
alter table public.xayriyalar drop constraint if exists xayriya_izoh_chk;
alter table public.xayriyalar add  constraint xayriya_izoh_chk
  check (izoh is null or char_length(izoh) <= 500);

-- Payme kassasi "jamg'armali" hisob turida: bitta hisobga istalgan
-- summada, istalgancha to'lov kelishi mumkin. Har bir to'lov — alohida
-- qator; ikkinchi va keyingilari birinchisiga `hisob_id` bilan bog'lanadi.
alter table public.xayriyalar add column if not exists
  hisob_id uuid references public.xayriyalar (id) on delete set null;
-- Summa chegarasi yumshatildi: jamg'armali hisobda Payme o'zi tekshiradi.
-- Ilovadagi tanlov baribir 1 000 — 10 000 000 so'm (xayriya_yarat).
alter table public.xayriyalar drop constraint if exists xayriya_summa_chk;
alter table public.xayriyalar add  constraint xayriya_summa_chk check (summa_tiyin > 0);

-- Yangi imzo (izoh, e'tirof). Eskisini O'CHIRIB yaratamiz: ikkala
-- variant birga tursa, 2 argumentli chaqiruv "noaniq funksiya" bo'lardi.
-- Eski ilova 2 argument bilan chaqiradi — standart qiymatlar ishlaydi.
drop function if exists public.xayriya_yarat(integer, text);
create or replace function public.xayriya_yarat(
  p_summa_som integer,
  p_tizim     text,
  p_izoh      text    default null,
  p_etirof    boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if p_summa_som is null or p_summa_som < 1000 or p_summa_som > 10000000 then
    raise exception 'Summa 1 000 dan 10 000 000 so''mgacha bo''lishi kerak'
      using errcode = '22023';
  end if;
  if p_tizim not in ('payme', 'click') then
    raise exception 'Noma''lum to''lov tizimi: %', p_tizim using errcode = '22023';
  end if;

  insert into public.xayriyalar (foydalanuvchi_id, summa_tiyin, tizim, izoh, etirof)
  values (
    auth.uid(),
    p_summa_som::bigint * 100,
    p_tizim,
    nullif(left(btrim(coalesce(p_izoh, '')), 500), ''),
    coalesce(p_etirof, false)
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.xayriya_yarat(integer, text, text, boolean) from public, anon;
grant execute on function public.xayriya_yarat(integer, text, text, boolean) to authenticated;
