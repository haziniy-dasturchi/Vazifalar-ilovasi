-- =============================================================
-- Admin statistikasi — QO'LDA solishtirish (Supabase SQL Editor)
-- =============================================================
-- admin_statistika() bilan bir xil ta'riflar, lekin mustaqil
-- yozilgan. Natijani /admin/stats sahifasidagi (yoki CSV'dagi)
-- raqamlar bilan solishtiring — mos kelishi shart.
-- Faqat o'qiydi, hech narsani o'zgartirmaydi.

with b as (select (now() at time zone 'Asia/Tashkent')::date as bugun)
select
  (select count(*) from auth.users)                                                   as foydalanuvchilar_jami,
  (select count(*) from auth.users, b
    where (created_at at time zone 'Asia/Tashkent')::date = b.bugun)                  as yangi_bugun,
  (select count(*) from auth.users, b
    where (created_at at time zone 'Asia/Tashkent')::date >= date_trunc('week', b.bugun)::date)  as yangi_shu_hafta,
  (select count(*) from auth.users, b
    where (created_at at time zone 'Asia/Tashkent')::date >= date_trunc('month', b.bugun)::date) as yangi_shu_oy,
  (select count(distinct user_id) from public.foydalanuvchi_faolligi, b where kun = b.bugun)       as dau,
  (select count(distinct user_id) from public.foydalanuvchi_faolligi, b where kun >= b.bugun - 6)  as wau,
  (select count(distinct user_id) from public.foydalanuvchi_faolligi, b where kun >= b.bugun - 29) as mau,
  (select count(*) from public.tasks where deleted_at is null)                          as vazifalar_jami,
  (select count(*) from public.tasks where deleted_at is null and status = 'done')      as vazifalar_bajarilgan;

-- Kunlik faol foydalanuvchilar (oxirgi 30 kun)
select kun, count(distinct user_id) as faol
from public.foydalanuvchi_faolligi
where kun >= (now() at time zone 'Asia/Tashkent')::date - 29
group by kun
order by kun desc;

-- Til taqsimoti
select case when p.lang in ('uz', 'en', 'ru') then p.lang else 'uz' end as til, count(*)
from public.profiles p join auth.users u on u.id = p.id
group by 1 order by 2 desc;

-- Admin va bog'langan loyiha (SQL Editor service role'da ishlaydi)
select a.user_id, a.stats_section_id, s.name as loyiha_nomi
from public.admins a left join public.sections s on s.id = a.stats_section_id;
