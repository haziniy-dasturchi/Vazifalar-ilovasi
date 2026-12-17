-- =============================================================
-- Obuna to'lovlari: har to'lov QAYSI DAVR uchun ekani
-- =============================================================
-- Talab: odam to'lovlar tarixini ko'rsin — qachon, qancha, qaysi
-- tizim orqali va qaysi oylar uchun to'lagan. Obuna faol bo'lsa,
-- yangi to'lov keyingi oylar uchun ekani oldindan ko'rinsin.
--
-- Davr to'lov tasdiqlangan paytda (trigger) yoziladi:
--   boshi = max(obuna tugashi, hozir), oxiri = boshi + kun.
-- Mijoz uni o'zi hisoblamaydi — sinov va sovg'a kunlari bazada.
--
-- Qayta ishga tushirishga chidamli.

alter table public.xayriyalar
  add column if not exists obuna_boshi timestamptz,
  add column if not exists obuna_oxiri timestamptz;

comment on column public.xayriyalar.obuna_boshi is 'Obuna to''lovi: shu to''lov qoplagan davr boshi.';
comment on column public.xayriyalar.obuna_oxiri is 'Obuna to''lovi: shu to''lov qoplagan davr oxiri.';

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

  -- Bir vaqtda kelgan ikki to'lov bir xil davrni olmasin
  perform 1 from public.obunalar where user_id = new.foydalanuvchi_id for update;
  select greatest(o.tugash, now()) into v_boshi
    from public.obunalar o where o.user_id = new.foydalanuvchi_id;
  v_boshi := coalesce(v_boshi, now());
  v_oxiri := v_boshi + make_interval(days => v_kun);

  -- Bir to'lov — bir marta (Payme/Click so'rovni takrorlashi mumkin)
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

-- -------------------------------------------------------------
-- Mavjud to'lovlar: davrni joriy tugash sanasidan orqaga hisoblash
-- -------------------------------------------------------------
do $$
declare
  r       record;
  v_oxiri timestamptz;
  v_user  uuid;
  v_kun   integer;
begin
  for r in
    select x.id, x.foydalanuvchi_id, x.obuna_kun, x.summa_tiyin, o.tugash
      from public.xayriyalar x
      join public.obunalar o on o.user_id = x.foydalanuvchi_id
     where x.maqsad = 'obuna' and x.holat = 'tolandi' and x.obuna_berildi
       and x.obuna_oxiri is null
     order by x.foydalanuvchi_id, x.tolandi_at desc nulls last
  loop
    if v_user is distinct from r.foydalanuvchi_id then
      v_user := r.foydalanuvchi_id;
      v_oxiri := r.tugash;
    end if;
    v_kun := coalesce(r.obuna_kun, floor(r.summa_tiyin * 30.0 / public.tarif_oylik_narx_tiyin())::integer);
    update public.xayriyalar
       set obuna_oxiri = v_oxiri,
           obuna_boshi = v_oxiri - make_interval(days => v_kun)
     where id = r.id;
    v_oxiri := v_oxiri - make_interval(days => v_kun);
  end loop;
end;
$$;
