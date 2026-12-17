  -- =============================================================
  -- Topshiriq: "Kunlik ishlarimga qo'shish" (rejalashtirildi holati)
  -- =============================================================
  -- Kelgan topshiriq avvalgidek ijrochining Kiruvchi papkasiga tushadi.
  -- Ijrochi kartadagi belgini bosib, qaysi kundan boshlashini va qaysi
  -- papka/loyihaga qo'yishini tanlaydi (vazifaning o'zi ilovada,
  -- oddiy vazifa yangilanishi bilan o'zgaradi). Shundan keyin
  -- topshiriq holati "Yangi" emas, "Rejalashtirildi" bo'lib ko'rinadi —
  -- buni yuboruvchi ham ko'radi.
  
  alter table public.topshiriqlar
    add column if not exists rejalashtirildi_at timestamptz;
  
  comment on column public.topshiriqlar.rejalashtirildi_at is
    'Ijrochi topshiriqni kunlik ishlariga qo''shgan payt (holat: Rejalashtirildi).';
  
  create or replace function public.topshiriqni_rejalashtir(p_id uuid)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
  as $$
  begin
    update public.topshiriqlar
       set rejalashtirildi_at = now()
     where id = p_id
       and qabul_qiluvchi_email = public.joriy_email()
       and holat = 'qabul';
    if not found then
      raise exception 'Topshiriq topilmadi' using errcode = 'P0002';
    end if;
  end;
  $$;
  
  revoke all on function public.topshiriqni_rejalashtir(uuid) from public, anon;
  grant execute on function public.topshiriqni_rejalashtir(uuid) to authenticated;
