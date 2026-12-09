-- "Aqlli" ro'yxatlar (Bugun, Kelgusi...) tartibi yangi qoidaga o'tdi.
--
-- Avval bitta vazifa surilsa, ro'yxatdagi HAMMA vazifaga `kun_tartibi`
-- yozilardi va ro'yxat butunlay qo'lda tartiblanganga aylanardi —
-- vaqt bo'yicha tartib qaytib kelmasdi. Endi faqat surilgan vazifaning
-- o'zi "qadaladi", qolganlari vaqt bo'yicha turadi.
--
-- Eski qoida bilan yozilgan qiymatlar qaysi biri haqiqatan qo'lda
-- surilganini bildirmaydi, shuning uchun bir marta tozalanadi:
-- hamma ro'yxat vaqt tartibiga qaytadi.
update public.tasks
   set kun_tartibi = null
 where kun_tartibi is not null;
