-- =============================================================
-- Papka va loyihalarni email orqali ulashish (Todoist'dagidek)
-- =============================================================
-- Egasi papkasini (butunligicha) yoki bitta loyihasini (Loyihalar
-- papkasidagi bo'lim) boshqa odamga email orqali ulashadi. A'zo:
--   * ulashilgan papkani yon panelda o'z papkalari qatorida ko'radi;
--   * ulashilgan loyihani o'z Loyihalar sahifasida ko'radi;
--   * ichidagi vazifalarni ko'radi, qo'shadi, o'zgartiradi, bajaradi.
--
-- Ma'lumot EGASINIKI bo'lib qoladi: a'zo qo'shgan vazifa/bo'limning
-- `user_id` si trigger orqali papka egasiga almashtiriladi (kompozit
-- FK'lar shuni talab qiladi), shuning uchun a'zo chiqib ketsa ham
-- ish loyihada qoladi.
--
-- Email hali ro'yxatdan o'tmagan bo'lsa, taklif "kutilmoqda" holatida
-- turadi va o'sha email bilan hisob ochilishi bilan avtomatik faollashadi.
--
-- Jadvalga to'g'ridan-to'g'ri kirish yo'q: hamma o'qish/yozish
-- SECURITY DEFINER funksiyalar orqali, har birida huquq tekshiriladi.

create table if not exists public.ulashishlar (
  id          uuid primary key default gen_random_uuid(),
  egasi_id    uuid        not null references auth.users (id) on delete cascade,
  folder_id   uuid        not null references public.folders (id) on delete cascade,
  -- null — butun papka; to'lgan — faqat shu loyiha (bo'lim)
  section_id  uuid        references public.sections (id) on delete cascade,
  email       text        not null,
  -- Email egasi ro'yxatdan o'tgan bo'lsa — uning ID'si; aks holda null (kutilmoqda)
  azo_id      uuid        references auth.users (id) on delete cascade,
  qoshgan_id  uuid        references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),

  constraint ulashishlar_email_chk
    check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 320),
  constraint ulashishlar_ozi_emas_chk
    check (azo_id is null or azo_id <> egasi_id)
);

comment on table public.ulashishlar is
  'Papka (section_id null) yoki loyiha (section_id) ulashishlari. Faqat funksiyalar orqali ishlatiladi.';

create unique index if not exists ulashishlar_yagona
  on public.ulashishlar (folder_id, coalesce(section_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(email));
create index if not exists ulashishlar_azo_idx   on public.ulashishlar (azo_id) where azo_id is not null;
create index if not exists ulashishlar_egasi_idx on public.ulashishlar (egasi_id);
create index if not exists ulashishlar_email_idx on public.ulashishlar (lower(email)) where azo_id is null;

alter table public.ulashishlar enable row level security;
-- Siyosat yo'q: jadval faqat SECURITY DEFINER funksiyalar orqali o'qiladi
revoke all on public.ulashishlar from anon, authenticated;

-- -------------------------------------------------------------
-- Huquq tekshiruvlari (RLS siyosatlarida ishlatiladi)
-- -------------------------------------------------------------
-- SECURITY DEFINER: ulashishlar jadvalida siyosat yo'q, shuning uchun
-- chaqiruvchi uni o'zi o'qiy olmaydi.

create or replace function public.papka_azosimi(p_folder uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.ulashishlar u
     where u.folder_id = p_folder
       and u.section_id is null
       and u.azo_id = auth.uid()
  );
$$;

create or replace function public.loyiha_azosimi(p_section uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_section is not null and exists (
    select 1 from public.ulashishlar u
     where u.section_id = p_section
       and u.azo_id = auth.uid()
  );
$$;

revoke all on function public.papka_azosimi(uuid)  from public, anon;
revoke all on function public.loyiha_azosimi(uuid) from public, anon;
grant execute on function public.papka_azosimi(uuid)  to authenticated;
grant execute on function public.loyiha_azosimi(uuid) to authenticated;

-- -------------------------------------------------------------
-- Qo'shimcha RLS siyosatlari (eskilari bilan OR bo'lib birlashadi)
-- -------------------------------------------------------------
drop policy if exists folders_select_ulashilgan on public.folders;
create policy folders_select_ulashilgan on public.folders
  for select to authenticated using (public.papka_azosimi(id));

-- A'zo papka nomi/rangini o'zgartira oladi (arxivlash va o'chirish — faqat egasi;
-- o'chirish siyosati qo'shilmagan, arxivlash triggerda to'siladi)
drop policy if exists folders_update_ulashilgan on public.folders;
create policy folders_update_ulashilgan on public.folders
  for update to authenticated
  using (public.papka_azosimi(id))
  with check (public.papka_azosimi(id));

drop policy if exists sections_select_ulashilgan on public.sections;
create policy sections_select_ulashilgan on public.sections
  for select to authenticated
  using (public.papka_azosimi(folder_id) or public.loyiha_azosimi(id));

drop policy if exists sections_insert_ulashilgan on public.sections;
create policy sections_insert_ulashilgan on public.sections
  for insert to authenticated
  with check (public.papka_azosimi(folder_id));

drop policy if exists sections_update_ulashilgan on public.sections;
create policy sections_update_ulashilgan on public.sections
  for update to authenticated
  using (public.papka_azosimi(folder_id) or public.loyiha_azosimi(id))
  with check (public.papka_azosimi(folder_id) or public.loyiha_azosimi(id));

drop policy if exists sections_delete_ulashilgan on public.sections;
create policy sections_delete_ulashilgan on public.sections
  for delete to authenticated
  using (public.papka_azosimi(folder_id));

drop policy if exists tasks_select_ulashilgan on public.tasks;
create policy tasks_select_ulashilgan on public.tasks
  for select to authenticated
  using (public.papka_azosimi(folder_id) or public.loyiha_azosimi(section_id));

drop policy if exists tasks_insert_ulashilgan on public.tasks;
create policy tasks_insert_ulashilgan on public.tasks
  for insert to authenticated
  with check (public.papka_azosimi(folder_id) or public.loyiha_azosimi(section_id));

drop policy if exists tasks_update_ulashilgan on public.tasks;
create policy tasks_update_ulashilgan on public.tasks
  for update to authenticated
  using (public.papka_azosimi(folder_id) or public.loyiha_azosimi(section_id))
  with check (public.papka_azosimi(folder_id) or public.loyiha_azosimi(section_id));

drop policy if exists tasks_delete_ulashilgan on public.tasks;
create policy tasks_delete_ulashilgan on public.tasks
  for delete to authenticated
  using (public.papka_azosimi(folder_id) or public.loyiha_azosimi(section_id));

-- -------------------------------------------------------------
-- A'zo yozgan qatorning egasi — papka egasi
-- -------------------------------------------------------------
-- Nomi ataylab "aa_" bilan: BEFORE triggerlar alifbo tartibida ishlaydi,
-- `tasks_hierarchy` (ota-vazifa egasini solishtiradi) bundan KEYIN
-- ishlashi kerak. RLS WITH CHECK triggerdan keyin tekshiriladi: begona
-- papkaga yozishga urinish baribir rad etiladi.
create or replace function public.tg_ulashilgan_egasi()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_egasi uuid;
begin
  select f.user_id into v_egasi from public.folders f where f.id = new.folder_id;
  if v_egasi is not null and v_egasi is distinct from new.user_id then
    new.user_id := v_egasi;
  end if;
  return new;
end;
$$;

drop trigger if exists tasks_aa_ulashilgan_egasi on public.tasks;
create trigger tasks_aa_ulashilgan_egasi
  before insert on public.tasks
  for each row execute function public.tg_ulashilgan_egasi();

drop trigger if exists sections_aa_ulashilgan_egasi on public.sections;
create trigger sections_aa_ulashilgan_egasi
  before insert on public.sections
  for each row execute function public.tg_ulashilgan_egasi();

-- Foiz jurnali qatori vazifa EGASI nomidan yoziladi. A'zo o'zgartirganda
-- invoker huquqi bilan bu RLS'ga urilardi (user_id = egasi <> auth.uid()).
-- Trigger faqat tasks qatoridan olingan qiymatlarni yozadi — definer xavfsiz.
alter function public.tg_tasks_log_progress() security definer;
alter function public.tg_tasks_log_progress() set search_path = public, pg_temp;

-- A'zo papkani arxivlay olmaydi (bu hamma uchun yo'qolishi degani)
create or replace function public.tg_folders_azo_arxivlamaydi()
returns trigger
language plpgsql
as $$
begin
  if new.is_archived is distinct from old.is_archived
     and auth.uid() is not null
     and old.user_id <> auth.uid() then
    raise exception 'Ulashilgan papkani faqat egasi arxivlay oladi'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists folders_azo_arxivlamaydi on public.folders;
create trigger folders_azo_arxivlamaydi
  before update on public.folders
  for each row execute function public.tg_folders_azo_arxivlamaydi();

-- -------------------------------------------------------------
-- Yangi hisob ochilsa — kutilayotgan takliflar faollashadi
-- -------------------------------------------------------------
create or replace function public.tg_ulashish_hisob_ochildi()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.email is not null then
    update public.ulashishlar u
       set azo_id = new.id
     where u.azo_id is null
       and lower(u.email) = lower(new.email)
       and u.egasi_id <> new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists ulashish_hisob_ochildi on auth.users;
create trigger ulashish_hisob_ochildi
  after insert or update of email on auth.users
  for each row execute function public.tg_ulashish_hisob_ochildi();

-- -------------------------------------------------------------
-- Ulashishlar ro'yxati: men egasi bo'lgan yoki a'zosi bo'lgan
-- papka/loyihalarning BARCHA ishtirokchilari
-- -------------------------------------------------------------
create or replace function public.ulashishlar_royxati()
returns table (
  id          uuid,
  folder_id   uuid,
  section_id  uuid,
  egasi_id    uuid,
  egasi_ismi  text,
  egasi_email text,
  azo_id      uuid,
  email       text,
  ismi        text,
  avatar_url  text,
  created_at  timestamptz
)
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  with meniki as (
    select u.folder_id, u.section_id
      from public.ulashishlar u
     where u.azo_id = auth.uid() or u.egasi_id = auth.uid()
  )
  select u.id, u.folder_id, u.section_id, u.egasi_id,
         public.foydalanuvchi_ismi(u.egasi_id),
         (select e.email from auth.users e where e.id = u.egasi_id)::text,
         u.azo_id, u.email,
         case when u.azo_id is null then null
              else nullif(btrim(p.full_name), '') end,
         p.avatar_url,
         u.created_at
    from public.ulashishlar u
    left join public.profiles p on p.id = u.azo_id
   where exists (
     select 1 from meniki m
      where m.folder_id = u.folder_id
        and m.section_id is not distinct from u.section_id
   )
   order by u.created_at;
$$;

revoke all on function public.ulashishlar_royxati() from public, anon;
grant execute on function public.ulashishlar_royxati() to authenticated;

-- -------------------------------------------------------------
-- Email orqali qo'shish
-- -------------------------------------------------------------
create or replace function public.ulashish_qosh(
  p_folder  uuid,
  p_section uuid,
  p_email   text
)
returns uuid
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_men    uuid := auth.uid();
  v_papka  public.folders%rowtype;
  v_email  text := lower(btrim(coalesce(p_email, '')));
  v_azo    uuid;
  v_id     uuid;
begin
  if v_men is null then
    raise exception 'Kirish talab qilinadi' using errcode = '28000';
  end if;

  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Email noto''g''ri' using errcode = '22023';
  end if;

  select * into v_papka from public.folders where id = p_folder;
  if not found then
    raise exception 'Papka topilmadi' using errcode = 'P0002';
  end if;

  -- Kim taklif qila oladi: egasi yoki shu papka/loyihaning a'zosi
  if v_papka.user_id <> v_men
     and not public.papka_azosimi(p_folder)
     and not (p_section is not null and public.loyiha_azosimi(p_section)) then
    raise exception 'Bu papkani ulashishga ruxsat yo''q' using errcode = '42501';
  end if;

  if v_papka.is_inbox then
    raise exception 'Kiruvchi papkani ulashib bo''lmaydi' using errcode = 'P0001';
  end if;

  if p_section is null and v_papka.is_projects then
    raise exception 'Loyihalar papkasini butunligicha ulashib bo''lmaydi — har bir loyihani alohida ulashing'
      using errcode = 'P0001';
  end if;

  if p_section is not null and not exists (
    select 1 from public.sections s where s.id = p_section and s.folder_id = p_folder
  ) then
    raise exception 'Loyiha topilmadi' using errcode = 'P0002';
  end if;

  v_azo := public.email_egasi(v_email);

  if v_azo = v_papka.user_id then
    raise exception 'Bu email papka egasiniki' using errcode = 'P0001';
  end if;

  if (select count(*) from public.ulashishlar u
       where u.folder_id = p_folder
         and u.section_id is not distinct from p_section) >= 50 then
    raise exception 'Ko''pi bilan 50 kishi bilan ulashish mumkin' using errcode = 'P0001';
  end if;

  select u.id into v_id from public.ulashishlar u
   where u.folder_id = p_folder
     and u.section_id is not distinct from p_section
     and lower(u.email) = v_email;
  if v_id is not null then
    return v_id;
  end if;

  insert into public.ulashishlar (egasi_id, folder_id, section_id, email, azo_id, qoshgan_id)
  values (v_papka.user_id, p_folder, p_section, v_email, v_azo, v_men)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.ulashish_qosh(uuid, uuid, text) from public, anon;
grant execute on function public.ulashish_qosh(uuid, uuid, text) to authenticated;

-- -------------------------------------------------------------
-- Olib tashlash: egasi istalganini, a'zo — faqat o'zini (chiqish)
-- -------------------------------------------------------------
create or replace function public.ulashish_olib_tashla(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_u public.ulashishlar%rowtype;
begin
  select * into v_u from public.ulashishlar where id = p_id;
  if not found then
    return;
  end if;

  if v_u.egasi_id <> auth.uid() and v_u.azo_id is distinct from auth.uid() then
    raise exception 'Ruxsat yo''q' using errcode = '42501';
  end if;

  delete from public.ulashishlar where id = p_id;
end;
$$;

revoke all on function public.ulashish_olib_tashla(uuid) from public, anon;
grant execute on function public.ulashish_olib_tashla(uuid) to authenticated;
