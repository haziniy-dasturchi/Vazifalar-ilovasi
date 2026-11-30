-- =============================================================
-- Samara — "aqlli" ro'yxatlardagi qo'lda tartib (kun tartibi)
-- =============================================================
-- Bugun, Jarayonda, Kelgusi va Kechki reja sahifalarida vazifani
-- surib joyini o'zgartirish mumkin. Bu tartib papka ichidagi tartibdan
-- (`sort_order`) ALOHIDA saqlanadi: "Bugun"da turli papkalarning ishlari
-- aralash turadi va ularni surish papkalardagi tartibni buzmasligi kerak
-- (Todoist'dagi `day_order` bilan bir xil yondashuv).
--
-- NULL — hali surilmagan: ro'yxat avvalgidek (vaqt/muhimlik bo'yicha)
-- tartiblanadi. Eski ilova versiyalari bu ustunni bilmaydi va unga
-- tegmaydi — hech narsa buzilmaydi.

alter table public.tasks
  add column if not exists kun_tartibi integer;

comment on column public.tasks.kun_tartibi is
  'Bugun/Jarayonda/Kelgusi/Kechki reja ro''yxatlaridagi qo''lda tartib. NULL — surilmagan.';
