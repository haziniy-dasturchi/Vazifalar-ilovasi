-- =============================================================
-- Ulashish: rollar (Ko'ruvchi / Tahrirlovchi) va email tavsiyalari
-- =============================================================
-- * Har bir ulashishda rol: 'tahrirlovchi' (ko'radi, qo'shadi,
--   o'zgartiradi, bajaradi) yoki 'koruvchi' (faqat ko'radi).
--   Ko'rish siyosatlari o'zgarmaydi; yozish siyosatlari endi faqat
--   tahrirlovchiga ruxsat beradi.
-- * Email tavsiyalari: men avval taklif qilgan emaillar alohida
--   jadvalda saqlanadi (ulashish olib tashlansa ham tarix qoladi) va
--   menga papka ulashgan odamlarning emaillari bilan birga qaytariladi.
--
-- Qayta ishga tushirishga chidamli.

alter table public.ulashishlar
  add column if not exists rol text not null default 'tahrirlovchi';

alter table public.ulashishlar drop constraint if exists ulashishlar_rol_chk;
alter table public.ulashishlar
  add constraint ulashishlar_rol_chk check (rol in ('koruvchi', 'tahrirlovchi'));

comment on column public.ulashishlar.rol is
  'koruvchi — faqat ko''radi; tahrirlovchi — ko''radi, qo''shadi, o''zgartiradi, bajaradi.';

-- -------------------------------------------------------------
-- Tahrirlash huquqi tekshiruvlari
-- -------------------------------------------------------------
create or replace function public.papka_tahrirlovchisimi(p_folder uuid)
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
       and u.rol = 'tahrirlovchi'
  );
$$;

create or replace function public.loyiha_tahrirlovchisimi(p_section uuid)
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
       and u.rol = 'tahrirlovchi'
  );
$$;

revoke all on function public.papka_tahrirlovchisimi(uuid)  from public, anon;
revoke all on function public.loyiha_tahrirlovchisimi(uuid) from public, anon;
grant execute on function public.papka_tahrirlovchisimi(uuid)  to authenticated;
grant execute on function public.loyiha_tahrirlovchisimi(uuid) to authenticated;

-- -------------------------------------------------------------
-- Yozish siyosatlari — faqat tahrirlovchi (ko'rish o'zgarmaydi)
-- -------------------------------------------------------------
drop policy if exists folders_update_ulashilgan on public.folders;
create policy folders_update_ulashilgan on public.folders
  for update to authenticated
  using (public.papka_tahrirlovchisimi(id))
  with check (public.papka_tahrirlovchisimi(id));

drop policy if exists sections_insert_ulashilgan on public.sections;
create policy sections_insert_ulashilgan on public.sections
  for insert to authenticated
  with check (public.papka_tahrirlovchisimi(folder_id));

drop policy if exists sections_update_ulashilgan on public.sections;
create policy sections_update_ulashilgan on public.sections
  for update to authenticated
  using (public.papka_tahrirlovchisimi(folder_id) or public.loyiha_tahrirlovchisimi(id))
  with check (public.papka_tahrirlovchisimi(folder_id) or public.loyiha_tahrirlovchisimi(id));

drop policy if exists sections_delete_ulashilgan on public.sections;
create policy sections_delete_ulashilgan on public.sections
  for delete to authenticated
  using (public.papka_tahrirlovchisimi(folder_id));

drop policy if exists tasks_insert_ulashilgan on public.tasks;
create policy tasks_insert_ulashilgan on public.tasks
  for insert to authenticated
  with check (public.papka_tahrirlovchisimi(folder_id) or public.loyiha_tahrirlovchisimi(section_id));

drop policy if exists tasks_update_ulashilgan on public.tasks;
create policy tasks_update_ulashilgan on public.tasks
  for update to authenticated
  using (public.papka_tahrirlovchisimi(folder_id) or public.loyiha_tahrirlovchisimi(section_id))
  with check (public.papka_tahrirlovchisimi(folder_id) or public.loyiha_tahrirlovchisimi(section_id));

drop policy if exists tasks_delete_ulashilgan on public.tasks;
create policy tasks_delete_ulashilgan on public.tasks
  for delete to authenticated
  using (public.papka_tahrirlovchisimi(folder_id) or public.loyiha_tahrirlovchisimi(section_id));

-- -------------------------------------------------------------
-- Taklif qilingan emaillar tarixi (tavsiyalar uchun)
-- -------------------------------------------------------------
create table if not exists public.ulashish_emaillari (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  email      text        not null,
  oxirgi_marta timestamptz not null default now(),
  primary key (user_id, email)
);

alter table public.ulashish_emaillari enable row level security;
revoke all on public.ulashish_emaillari from anon, authenticated;

-- Mavjud ulashishlardan to'ldirish
insert into public.ulashish_emaillari (user_id, email, oxirgi_marta)
select coalesce(u.qoshgan_id, u.egasi_id), lower(u.email), max(u.created_at)
  from public.ulashishlar u
 where coalesce(u.qoshgan_id, u.egasi_id) is not null
 group by 1, 2
on conflict (user_id, email) do nothing;

-- -------------------------------------------------------------
-- ulashishlar_royxati: rol ham qaytadi (qaytish turi o'zgargani uchun qayta yaratiladi)
-- -------------------------------------------------------------
drop function if exists public.ulashishlar_royxati();
create function public.ulashishlar_royxati()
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
  rol         text,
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
         u.rol,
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
-- Email tavsiyalari: men taklif qilganlar + menga ulashganlar + hamkorlar
-- -------------------------------------------------------------
create or replace function public.ulashish_tavsiyalari()
returns table (email text, ismi text)
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  with royxat as (
    select e.email, e.oxirgi_marta as vaqt
      from public.ulashish_emaillari e
     where e.user_id = auth.uid()
    union all
    -- Menga papka/loyiha ulashgan egalar
    select lower(au.email), u.created_at
      from public.ulashishlar u
      join auth.users au on au.id = u.egasi_id
     where u.azo_id = auth.uid() and au.email is not null
    union all
    -- Men a'zo bo'lgan joylardagi boshqa ishtirokchilar
    select lower(u2.email), u2.created_at
      from public.ulashishlar u
      join public.ulashishlar u2
        on u2.folder_id = u.folder_id
       and u2.section_id is not distinct from u.section_id
     where u.azo_id = auth.uid()
       and u2.azo_id is distinct from auth.uid()
  ),
  yagona as (
    select r.email, max(r.vaqt) as vaqt
      from royxat r
     where r.email <> lower(coalesce((select email from auth.users where id = auth.uid()), ''))
     group by r.email
  )
  select y.email,
         nullif(btrim(p.full_name), '')
    from yagona y
    left join auth.users au on lower(au.email) = y.email
    left join public.profiles p on p.id = au.id
   order by y.vaqt desc
   limit 50;
$$;

revoke all on function public.ulashish_tavsiyalari() from public, anon;
grant execute on function public.ulashish_tavsiyalari() to authenticated;

-- -------------------------------------------------------------
-- Taklif qilish: rol bilan (eski 3 argumentli shakl o'rniga)
-- -------------------------------------------------------------
drop function if exists public.ulashish_qosh(uuid, uuid, text);
create or replace function public.ulashish_qosh(
  p_folder  uuid,
  p_section uuid,
  p_email   text,
  p_rol     text default 'tahrirlovchi'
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
  v_rol    text := coalesce(p_rol, 'tahrirlovchi');
  v_azo    uuid;
  v_id     uuid;
begin
  if v_men is null then
    raise exception 'Kirish talab qilinadi' using errcode = '28000';
  end if;

  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Email noto''g''ri' using errcode = '22023';
  end if;

  if v_rol not in ('koruvchi', 'tahrirlovchi') then
    raise exception 'Rol noto''g''ri' using errcode = '22023';
  end if;

  select * into v_papka from public.folders where id = p_folder;
  if not found then
    raise exception 'Papka topilmadi' using errcode = 'P0002';
  end if;

  -- Kim taklif qila oladi: egasi yoki shu papka/loyihaning TAHRIRLOVCHISI
  if v_papka.user_id <> v_men
     and not public.papka_tahrirlovchisimi(p_folder)
     and not (p_section is not null and public.loyiha_tahrirlovchisimi(p_section)) then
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

  insert into public.ulashish_emaillari (user_id, email, oxirgi_marta)
  values (v_men, v_email, now())
  on conflict (user_id, email) do update set oxirgi_marta = excluded.oxirgi_marta;

  select u.id into v_id from public.ulashishlar u
   where u.folder_id = p_folder
     and u.section_id is not distinct from p_section
     and lower(u.email) = v_email;
  if v_id is not null then
    return v_id;
  end if;

  insert into public.ulashishlar (egasi_id, folder_id, section_id, email, azo_id, qoshgan_id, rol)
  values (v_papka.user_id, p_folder, p_section, v_email, v_azo, v_men, v_rol)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.ulashish_qosh(uuid, uuid, text, text) from public, anon;
grant execute on function public.ulashish_qosh(uuid, uuid, text, text) to authenticated;

-- -------------------------------------------------------------
-- Rolni o'zgartirish — faqat egasi
-- -------------------------------------------------------------
create or replace function public.ulashish_rolini_ozgartir(p_id uuid, p_rol text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_rol not in ('koruvchi', 'tahrirlovchi') then
    raise exception 'Rol noto''g''ri' using errcode = '22023';
  end if;

  update public.ulashishlar
     set rol = p_rol
   where id = p_id
     and egasi_id = auth.uid();

  if not found then
    raise exception 'Ruxsat yo''q' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.ulashish_rolini_ozgartir(uuid, text) from public, anon;
grant execute on function public.ulashish_rolini_ozgartir(uuid, text) to authenticated;
