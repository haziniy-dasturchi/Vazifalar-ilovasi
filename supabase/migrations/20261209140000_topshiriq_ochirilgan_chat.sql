-- =============================================================
-- O'chirilgan topshiriq chatiga yozib bo'lmaydi
-- =============================================================
-- Bir tomon topshiriqni o'z ro'yxatidan o'chirsa, unga topshiriq ham,
-- suhbat ham ko'rinmaydi. Ikkinchi tomon esa unda "O'chirilgan"
-- holatini ko'radi — u yerga yozilgan xabar hech kimga yetib
-- bormasdi. Shuning uchun yangi xabar bazada ham qabul qilinmaydi.

drop policy if exists izohlar_insert on public.topshiriq_izohlari;
create policy izohlar_insert on public.topshiriq_izohlari
  for insert to authenticated
  with check (
    muallif_id = (select auth.uid())
    and public.topshiriq_ishtirokchisimi(topshiriq_id)
    and not exists (
      select 1
        from public.topshiriqlar t
       where t.id = topshiriq_id
         and (t.yuboruvchi_ochirgan_at is not null or t.qabul_ochirgan_at is not null)
    ));
