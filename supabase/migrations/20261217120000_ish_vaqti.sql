-- =============================================================
-- Ish vaqti: vazifa "Jarayonda" bo'lgan vaqt hisoblanadi
-- =============================================================
-- Vazifa boshlanganda (in_progress) `started_at` yoziladi. Jarayondan
-- chiqqanda (bajarildi yoki rejaga qaytdi) o'tgan vaqt `spent_seconds`
-- ga QO'SHILADI. Shunday qilib vazifani to'xtatib, keyin davom ettirsa
-- ham vaqt yo'qolmaydi va ikki marta sanalmaydi:
--
--   jami ish vaqti = spent_seconds + (jarayonda bo'lsa: now() - started_at)
--
-- Hisobot uchun:
--   * oddiy vazifada vaqt qatorning o'zida (`tasks.spent_seconds`);
--   * takrorlanuvchi vazifa bajarilgach keyingi sanaga suriladi va
--     hisoblagich nolga tushadi — shuning uchun har bajarilishdagi
--     vaqt `task_events.duration_seconds` ga yoziladi;
--   * topshiriq bajarilganda ijrochi sarflagan vaqt
--     `topshiriqlar.sarflangan_soniya` ga ko'chiriladi — vazifa
--     keyin o'chirilsa ham rahbar hisobotida qoladi.
-- =============================================================

alter table public.tasks
  add column if not exists spent_seconds integer not null default 0;

alter table public.task_events
  add column if not exists duration_seconds integer;

alter table public.topshiriqlar
  add column if not exists sarflangan_soniya integer;

-- -------------------------------------------------------------
-- 1. Hisoblagich: jarayonga kirish/chiqishda
-- -------------------------------------------------------------
-- Nomi `tasks_ish_vaqti` — Postgres BEFORE triggerlarni nom bo'yicha
-- tartibda ishlatadi, bu `tasks_touch_timestamps` dan OLDIN ishlaydi.
create or replace function public.tg_tasks_ish_vaqti()
returns trigger
language plpgsql
as $$
declare
  v_oxiri timestamptz;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  -- Jarayondan chiqdi: o'tgan vaqt jamg'armaga qo'shiladi
  if old.status = 'in_progress' and old.started_at is not null then
    v_oxiri := now();
    -- Internetsiz bajarilgan bo'lsa mijoz haqiqiy paytni yuboradi
    if new.status = 'done'
       and new.completed_at is not null
       and new.completed_at between old.started_at and now() then
      v_oxiri := new.completed_at;
    end if;
    new.spent_seconds := coalesce(old.spent_seconds, 0)
      + greatest(0, floor(extract(epoch from (v_oxiri - old.started_at))))::integer;
  end if;

  -- Jarayonga (qayta) kirdi: hisob shu paytdan boshlanadi. Mijoz
  -- o'z vaqtini yuborgan bo'lsa (offline) — o'sha, aks holda now().
  -- Eski `started_at` qoldirilsa, oldingi davr ikki marta sanalardi.
  if new.status = 'in_progress' and old.status is distinct from 'in_progress' then
    if new.started_at is null
       or new.started_at is not distinct from old.started_at
       or new.started_at > now() then
      new.started_at := now();
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists tasks_ish_vaqti on public.tasks;
create trigger tasks_ish_vaqti
  before update of status on public.tasks
  for each row execute function public.tg_tasks_ish_vaqti();

-- -------------------------------------------------------------
-- 2. Hodisalar jurnali: "completed" ga ish vaqti ham yoziladi
-- -------------------------------------------------------------
create or replace function public.tg_tasks_log_event()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event text;
begin
  if public.events_suppressed() then
    return null;
  end if;

  if tg_op = 'INSERT' then
    v_event := 'created';
  elsif new.status is distinct from old.status then
    v_event := case
      when new.status = 'done'        then 'completed'
      when old.status = 'done'        then 'uncompleted'
      when new.status = 'in_progress' then 'started'
      else 'moved_back'
    end;
  else
    return null;
  end if;

  insert into public.task_events (user_id, task_id, folder_id, event, duration_seconds)
  values (
    new.user_id, new.id, new.folder_id, v_event,
    case when v_event = 'completed' and new.spent_seconds > 0 then new.spent_seconds end
  );

  return null;
end;
$$;

-- -------------------------------------------------------------
-- 3. Topshiriq: bajarilganda ijrochi sarflagan vaqt saqlanadi
-- -------------------------------------------------------------
-- 20261124150000 dagi variant + `sarflangan_soniya`.
create or replace function public.tg_topshiriq_holatini_kuzat()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status = 'done' and coalesce(old.status, '') <> 'done' then
    update public.topshiriqlar
       set holat             = case when tekshirish then 'tekshiruvda'
                                    else 'bajarildi' end,
           topshirilgan_at   = now(),
           tasdiqlangan_at   = case when tekshirish then null else now() end,
           qaytarish_sababi  = null,
           sarflangan_soniya = nullif(new.spent_seconds, 0)
     where vazifa_id = new.id and holat = 'qabul';
  elsif new.status <> 'done' and coalesce(old.status, '') = 'done' then
    -- Ijrochi o'zi qaytarsa topshiriq ham ish holatiga qaytadi
    update public.topshiriqlar
       set holat           = 'qabul',
           topshirilgan_at = null,
           tasdiqlangan_at = null
     where vazifa_id = new.id and holat in ('tekshiruvda', 'bajarildi');
  end if;
  return new;
end;
$$;

-- -------------------------------------------------------------
-- 4. complete_task: takrorlanuvchi vazifaning keyingi galida
--    hisoblagich noldan boshlanadi (20261202090000 + spent_seconds)
-- -------------------------------------------------------------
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

    -- Bu galgi ish vaqti 'completed' hodisasida saqlangan
    update public.tasks t
       set status        = 'planned',
           due_date      = v_next,
           prev_due_date = coalesce(v_task.due_date, v_today),
           deadline      = case when t.deadline is null then null else t.deadline + v_shift end,
           started_at    = null,
           completed_at  = null,
           spent_seconds = 0
     where t.id = v_id
    returning t.* into v_task;

    -- Yangi takrorlanish uchun kichik vazifalar (barcha darajada) qayta ochiladi
    update public.tasks c
       set status        = 'planned',
           started_at    = null,
           completed_at  = null,
           spent_seconds = 0
     where c.id in (select a.id from public.vazifa_avlodlari(v_id) a)
       and c.status <> 'planned';

    perform set_config('vazifalar.skip_events', 'off', true);
  end if;

  return v_task;
end;
$$;

revoke execute on function public.complete_task(uuid, boolean, date, boolean) from public;
grant  execute on function public.complete_task(uuid, boolean, date, boolean) to authenticated;

-- -------------------------------------------------------------
-- 5. undo_complete_task: takrorlanuvchi qaytarilsa, o'sha galgi
--    ish vaqti hodisadan tiklanadi (20261124090000 + spent_seconds)
-- -------------------------------------------------------------
create or replace function public.undo_complete_task(task_id uuid)
returns public.tasks
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_id      uuid := task_id;
  v_task    public.tasks;
  v_tz      text;
  v_hodisa  date;
  v_sarf    integer;
  v_tiklash date;
  v_shift   integer;
begin
  select * into v_task from public.tasks t where t.id = v_id for update;
  if not found then
    raise exception 'Vazifa topilmadi' using errcode = 'P0002';
  end if;

  -- Hodisa yozilmaydi, 'completed' yozuvi o'chiriladi (20261124090000 ga qarang)
  perform set_config('vazifalar.skip_events', 'on', true);

  if v_task.status = 'done' then
    -- Oddiy vazifa (yoki takrorlanishi tugagani)
    update public.tasks t
       set status        = 'planned',
           prev_due_date = null
     where t.id = v_id
    returning t.* into v_task;
  else
    -- Takrorlanuvchi: bajarilgandan keyin allaqachon surilgan
    v_tz := public.user_timezone(v_task.user_id);

    select (e.created_at at time zone v_tz)::date, e.duration_seconds
      into v_hodisa, v_sarf
      from public.task_events e
     where e.task_id = v_id
       and e.event = 'completed'
     order by e.created_at desc
     limit 1;

    v_tiklash := coalesce(v_task.prev_due_date, v_hodisa);

    if v_tiklash is null then
      perform set_config('vazifalar.skip_events', 'off', true);
      return v_task;
    end if;

    v_shift := coalesce(v_task.due_date, v_tiklash) - v_tiklash;

    update public.tasks t
       set status        = 'planned',
           due_date      = v_tiklash,
           prev_due_date = null,
           deadline      = case when t.deadline is null then null else t.deadline - v_shift end,
           started_at    = null,
           completed_at  = null,
           spent_seconds = coalesce(v_sarf, t.spent_seconds)
     where t.id = v_id
    returning t.* into v_task;
  end if;

  -- Shu bajarilishga tegishli yozuvni olib tashlaymiz
  delete from public.task_events e
   where e.id = (
     select e2.id
       from public.task_events e2
      where e2.task_id = v_id
        and e2.event = 'completed'
      order by e2.created_at desc
      limit 1
   );

  perform set_config('vazifalar.skip_events', 'off', true);

  return v_task;
end;
$$;

revoke execute on function public.undo_complete_task(uuid) from public;
grant  execute on function public.undo_complete_task(uuid) to authenticated;

-- -------------------------------------------------------------
-- 6. Tafsilotlar: kartadagi taymer uchun boshlangan payt va jamg'arma
-- -------------------------------------------------------------
-- Qaytadigan ustunlar o'zgaradi — `create or replace` bunga yo'l
-- qo'ymaydi, shuning uchun avval o'chiriladi.
drop function if exists public.topshiriq_tafsilotlari();
create function public.topshiriq_tafsilotlari()
returns table (
  topshiriq_id  uuid,
  qarshi_ism    text,
  qarshi_email  text,
  vazifa_holati text,
  foiz          smallint,
  ochirilganmi  boolean,
  boshlangan_at timestamptz,
  sarflangan    integer
)
language sql
security definer
set search_path = public, auth, pg_temp
as $$
  with men as (
    select auth.uid() as id, public.joriy_email() as email
  ),
  meniki as (
    select t.*
      from public.topshiriqlar t, men
     where t.yuboruvchi_id = men.id
        or t.qabul_qiluvchi_email = men.email
  )
  select
    k.id,
    case
      when k.qabul_qiluvchi_email = men.email
        then nullif(btrim(coalesce(p_yub.full_name, u_yub.email, '')), '')
      when k.yuboruvchi_id = men.id
           and k.holat in ('qabul', 'tekshiruvda', 'bajarildi')
        then nullif(btrim(coalesce(p_qab.full_name, u_qab.email, '')), '')
      else null
    end as qarshi_ism,
    case
      when k.qabul_qiluvchi_email = men.email then lower(u_yub.email)
      else k.qabul_qiluvchi_email
    end as qarshi_email,
    case when v.deleted_at is null then v.status end,
    case when v.deleted_at is null then v.progress end,
    case
      when k.holat in ('qabul', 'tekshiruvda', 'bajarildi')
        then (v.id is null or v.deleted_at is not null)
      else false
    end as ochirilganmi,
    case when v.deleted_at is null and v.status = 'in_progress' then v.started_at end,
    case when v.deleted_at is null then v.spent_seconds end
  from meniki k
  cross join men
  left join auth.users     u_yub on u_yub.id = k.yuboruvchi_id
  left join public.profiles p_yub on p_yub.id = k.yuboruvchi_id
  left join auth.users     u_qab on lower(u_qab.email) = k.qabul_qiluvchi_email
  left join public.profiles p_qab on p_qab.id = u_qab.id
  left join public.tasks    v     on v.id = k.vazifa_id;
$$;

revoke all on function public.topshiriq_tafsilotlari() from public, anon;
grant execute on function public.topshiriq_tafsilotlari() to authenticated;
