-- "Aqlli" ro'yxatlar: vazifaning sanasi yoki vaqti o'zgarsa, qo'lda
-- qo'yilgan o'rni (`kun_tartibi`) bekor bo'ladi.
--
-- Sabab: odam vaqtni o'zgartirsa, vazifa yangi vaqtiga mos joyga
-- (masalan, 07:00 va 20:00 orasiga) o'tishini kutadi. Avval qo'lda
-- surilgan bo'lsa, u eski joyida "qadalib" qolardi.
--
-- Trigger orqali — sanani o'zgartiradigan har qanday yo'l (vazifa
-- oynasi, kechikkanlarni ko'chirish, takrorlanuvchi vazifaning keyingi
-- sanasi, boshqa qurilma) bir xil ishlaydi.

create or replace function public.tg_tasks_kun_tartibi_vaqt()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.due_date is distinct from old.due_date
     or new.due_time is distinct from old.due_time then
    -- Aynan shu yozuvda tartib ham berilgan bo'lsa (surish) — tegmaymiz
    if new.kun_tartibi is not distinct from old.kun_tartibi then
      new.kun_tartibi := null;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists tasks_kun_tartibi_vaqt on public.tasks;
create trigger tasks_kun_tartibi_vaqt
  before update of due_date, due_time on public.tasks
  for each row execute function public.tg_tasks_kun_tartibi_vaqt();

-- Hozir qadalgan, lekin vaqti bor vazifalar — bugungi holatni ham
-- to'g'rilash uchun bir marta tozalanadi (keyingi surishda qayta qadaladi)
update public.tasks
   set kun_tartibi = null
 where kun_tartibi is not null
   and due_time is not null;
