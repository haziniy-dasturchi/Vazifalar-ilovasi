-- =============================================================
-- Ulashilgan papka/loyihada vazifaning MAS'ULI
-- =============================================================
-- Muammo: ulashilgan papkadagi har bir vazifa barcha a'zolarning
-- Bugun/Kelgusi/Jarayonda ro'yxatiga tushardi — ishni boshqa odam
-- qiladigan bo'lsa ham.
--
-- Yechim:
--   * `tasks.masul_id` — vazifani kim bajaradi (null — hech kimga
--     biriktirilmagan, hamma a'zoda ko'rinadi);
--   * mas'ul faqat papka EGASI yoki shu papka/loyihaning
--     TAHRIRLOVCHISI bo'la oladi (ko'ruvchi vazifani bajara olmaydi);
--   * Bugun/Kelgusi/Jarayonda/Kechki reja/vidjet: mas'uli boshqa
--     odam bo'lgan vazifa ko'rinmaydi (ilova so'rovlarida filtr);
--   * papka sahifasida hamma hamma vazifani ko'radi;
--   * eslatma (push) mas'ulga boradi, mas'ul yo'q bo'lsa — egasiga;
--   * a'zo chiqarilsa yoki ko'ruvchiga tushirilsa, uning
--     mas'ulliklari tozalanadi (vazifa yana hammaga ko'rinadi).
--
-- Qayta ishga tushirishga chidamli. 20261215120000_ulashish_rollar.sql
-- dan KEYIN bajariladi (rol ustuniga tayanadi).

alter table public.tasks
  add column if not exists masul_id uuid references auth.users (id) on delete set null;

comment on column public.tasks.masul_id is
  'Ulashilgan papkada vazifa kimga biriktirilgan. null — hech kimga (hamma a''zoda ko''rinadi).';

create index if not exists tasks_masul_idx on public.tasks (masul_id) where masul_id is not null;

-- -------------------------------------------------------------
-- Kim mas'ul bo'la oladi
-- -------------------------------------------------------------
create or replace function public.masul_bola_oladimi(p_folder uuid, p_section uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.folders f where f.id = p_folder and f.user_id = p_user)
      or exists (
        select 1 from public.ulashishlar u
         where u.azo_id = p_user
           and u.rol = 'tahrirlovchi'
           and (
             (u.folder_id = p_folder and u.section_id is null)
             or (p_section is not null and u.section_id = p_section)
           )
      );
$$;

revoke all on function public.masul_bola_oladimi(uuid, uuid, uuid) from public, anon;
grant execute on function public.masul_bola_oladimi(uuid, uuid, uuid) to authenticated;

-- -------------------------------------------------------------
-- Tekshiruv: noto'g'ri mas'ul yozilmasin; vazifa boshqa papkaga
-- ko'chsa va mas'ul u yerda a'zo bo'lmasa — mas'ul tozalanadi
-- -------------------------------------------------------------
create or replace function public.tasks_masul_tekshir()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.masul_id is null then
    return new;
  end if;

  if public.masul_bola_oladimi(new.folder_id, new.section_id, new.masul_id) then
    return new;
  end if;

  -- Mas'ulning o'zi o'zgarmagan, vazifa ko'chirilgan — jim tozalaymiz
  if tg_op = 'UPDATE' and new.masul_id is not distinct from old.masul_id then
    new.masul_id := null;
    return new;
  end if;

  raise exception 'Bu odam vazifaga mas''ul bo''la olmaydi (papka a''zosi yoki tahrirlovchi emas)'
    using errcode = '42501';
end;
$$;

drop trigger if exists tasks_masul_tekshir on public.tasks;
create trigger tasks_masul_tekshir
  before insert or update of masul_id, folder_id, section_id on public.tasks
  for each row execute function public.tasks_masul_tekshir();

-- -------------------------------------------------------------
-- A'zo chiqarilsa / ko'ruvchiga tushirilsa — mas'ulliklari tozalanadi
-- -------------------------------------------------------------
create or replace function public.ulashish_masullarini_tozala()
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
     set masul_id = null
   where t.masul_id = old.azo_id
     and (
       (old.section_id is null and t.folder_id = old.folder_id)
       or (old.section_id is not null and t.section_id = old.section_id)
     )
     and not public.masul_bola_oladimi(t.folder_id, t.section_id, old.azo_id);

  return null;
end;
$$;

drop trigger if exists ulashish_masullarini_tozala on public.ulashishlar;
create trigger ulashish_masullarini_tozala
  after delete or update of rol, azo_id on public.ulashishlar
  for each row execute function public.ulashish_masullarini_tozala();

-- -------------------------------------------------------------
-- Eslatma mas'ulga boradi (yo'q bo'lsa — egasiga)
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
  select t.id, coalesce(t.masul_id, t.user_id), t.title,
         s.platform, s.endpoint, s.p256dh, s.auth, s.fcm_token
  from public.tasks t
  join public.profiles p on p.id = coalesce(t.masul_id, t.user_id)
  join public.push_subscriptions s on s.user_id = coalesce(t.masul_id, t.user_id)
  where t.status <> 'done'
    and t.deleted_at is null
    and t.due_date is not null
    and t.due_time is not null
    and t.notified_at is null
    and ((t.due_date + t.due_time) at time zone p.timezone) <= now()
    and ((t.due_date + t.due_time) at time zone p.timezone) > now() - interval '1 hour'
$$;

revoke all on function public.kutilayotgan_eslatmalar() from public, anon, authenticated;
grant execute on function public.kutilayotgan_eslatmalar() to service_role;
