-- =============================================================
-- Fikrlar — foydalanuvchilarning taklif va xato xabarlari
--
-- Ilovadagi "Fikr va taklif yuboring" formasi `fikr` Edge
-- funksiyasini chaqiradi. U yozuvni shu jadvalga saqlaydi va
-- Telegram guruhga yuboradi. Telegram ishlamay qolsa ham xabar
-- yo'qolmaydi: `telegram_yuborildi = false` bo'lib shu yerda turadi.
--
-- Mijoz jadvalga to'g'ridan-to'g'ri yoza olmaydi (siyosat yo'q) —
-- faqat Edge funksiya (service role), u esa tezlikni cheklaydi.
-- =============================================================

create table if not exists public.fikrlar (
  id                 uuid        primary key default gen_random_uuid(),
  foydalanuvchi_id   uuid        references auth.users (id) on delete set null,
  mavzu              text        not null,
  matn               text        not null,
  platforma          text,
  telegram_yuborildi boolean     not null default false,
  created_at         timestamptz not null default now(),

  constraint fikrlar_mavzu_check check (mavzu in ('taklif', 'xato', 'savol', 'boshqa')),
  constraint fikrlar_matn_check check (char_length(matn) between 3 and 2000)
);

create index if not exists fikrlar_foydalanuvchi_vaqt_idx
  on public.fikrlar (foydalanuvchi_id, created_at desc);

alter table public.fikrlar enable row level security;
