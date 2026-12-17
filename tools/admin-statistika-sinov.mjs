// =============================================================
// Admin statistikasi — lokal tekshiruv (PGlite, bulutga tegmaydi)
// =============================================================
// Barcha migratsiyalarni qo'llaydi, sinov foydalanuvchilari va
// vazifalarini yaratadi, so'ng:
//   * oddiy foydalanuvchi statistika RPC'sini chaqira olmasligini,
//     jadvallarni to'g'ridan-to'g'ri o'qiy olmasligini;
//   * admin uchun raqamlar QO'LDA yozilgan SQL natijalari bilan
//     mos kelishini;
//   * javobda email/vazifa matni yo'qligini;
//   * loyiha nomi o'zgarganda bog'lanish saqlanishini, o'chganda
//     esa xatosiz yo'qolishini tekshiradi.
//
//   cd tools && node admin-statistika-sinov.mjs

import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const tools = dirname(fileURLToPath(import.meta.url))
const root = join(tools, '..')
const migr = join(root, 'supabase', 'migrations')
const STAT_MIGR = '20261129090000_admin_statistika.sql'

const db = await PGlite.create()
await db.exec(readFileSync(join(tools, 'auth-stub.sql'), 'utf8'))
await db.exec(`
  create or replace function auth.jwt()
  returns jsonb language sql stable as $$
    select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
  $$;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  create schema if not exists storage;
  create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
  create table if not exists storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
  alter table storage.objects enable row level security;
  create or replace function storage.foldername(p text) returns text[] language sql immutable as $$ select string_to_array(p, '/') $$;
`)

for (const f of readdirSync(migr).filter((f) => f.endsWith('.sql')).sort()) {
  try {
    await db.exec(readFileSync(join(migr, f), 'utf8'))
  } catch (e) {
    if (f === '20261113090000_sozlamalar.sql') continue
    console.log('XATO migratsiya', f, e.message)
    process.exit(1)
  }
}

let xato = 0
function tekshir(nom, shart, tafsilot = '') {
  if (!shart) xato += 1
  console.log(` ${shart ? 'OK  ' : 'XATO'} ${nom}${!shart && tafsilot ? ' — ' + tafsilot : ''}`)
}

const ADMIN = 'aaaaaaaa-0000-4000-8000-000000000001'
const U1 = 'aaaaaaaa-0000-4000-8000-000000000002'
const U2 = 'aaaaaaaa-0000-4000-8000-000000000003'
const U3 = 'aaaaaaaa-0000-4000-8000-000000000004'

// Foydalanuvchilar: har xil kunlarda ro'yxatdan o'tgan
// (trigger ularga profil, Kiruvchi va Loyihalar papkasini yaratadi)
await db.exec(`
  insert into auth.users (id, email, created_at) values
    ('${ADMIN}', 'HaziniyIlmMaskani2025@gmail.com', now() - interval '40 days'),
    ('${U1}', 'bir@sinov.uz',  now() - interval '10 days'),
    ('${U2}', 'ikki@sinov.uz', now() - interval '2 days'),
    ('${U3}', 'uch@sinov.uz',  now());
  update public.profiles set lang = 'en' where id = '${U1}';
  update public.profiles set lang = 'ru' where id = '${U2}';
  update public.profiles set lang = 'xx' where id = '${U3}';
  -- Statistika ta'rif cheklovlarini emas, sanashni sinaydi: hamma Samarali kunda
  insert into public.obunalar (user_id, tugash)
    select id, now() + interval '1 year' from auth.users on conflict (user_id) do nothing;
`)

const loyihalar = (uid) =>
  db.query(`select id from public.folders where user_id = $1 and is_projects`, [uid]).then((r) => r.rows[0].id)
const kiruvchi = (uid) =>
  db.query(`select id from public.folders where user_id = $1 and is_inbox`, [uid]).then((r) => r.rows[0].id)

const adminLoyihalar = await loyihalar(ADMIN)
const STAT_BOLIM = 'bbbbbbbb-0000-4000-8000-000000000001'
await db.exec(`
  insert into public.sections (id, user_id, folder_id, name)
  values ('${STAT_BOLIM}', '${ADMIN}', '${adminLoyihalar}',
          'Samara ilovasini real proyekt qilib ommaga taqdim qilish'),
         (gen_random_uuid(), '${ADMIN}', '${adminLoyihalar}', 'Boshqa loyiha');
`)

// Seed qismi foydalanuvchilar mavjud bo'lgandagina ishlaydi —
// migratsiya idempotent, shu sababli qayta qo'llaymiz
await db.exec(readFileSync(join(migr, STAT_MIGR), 'utf8'))

/** Foydalanuvchi nomidan (PostgREST kabi) SQL bajarish */
async function sifatida(uid, platforma, sql, params) {
  await db.exec(`reset role`)
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [
    uid ? JSON.stringify({ sub: uid, role: 'authenticated' }) : '',
  ])
  await db.query(`select set_config('request.headers', $1, false)`, [
    platforma ? JSON.stringify({ 'x-samara-platforma': platforma }) : '{}',
  ])
  await db.exec(`set role ${uid ? 'authenticated' : 'anon'}`)
  try {
    return await db.query(sql, params)
  } finally {
    await db.exec(`reset role`)
  }
}

async function xatomi(fn) {
  try {
    await fn()
    return null
  } catch (e) {
    return e
  }
}

// -------------------------------------------------------------
console.log('\n== faollik triggeri ==')
const u1Inbox = await kiruvchi(U1)
const u2Inbox = await kiruvchi(U2)
await sifatida(U1, 'android', `insert into public.tasks (user_id, folder_id, title) values ($1, $2, 'Maxfiy matn 1')`, [U1, u1Inbox])
await sifatida(U1, 'web', `insert into public.tasks (user_id, folder_id, title) values ($1, $2, 'Maxfiy matn 2')`, [U1, u1Inbox])
await sifatida(U2, 'android', `insert into public.tasks (user_id, folder_id, title, status) values ($1, $2, 'Bajarilgan', 'done')`, [U2, u2Inbox])
// Buzuq platforma qiymati vazifani to'smaydi, "nomalum" bo'ladi
await sifatida(U2, 'windows<script>', `update public.tasks set title = 'Tahrir' where user_id = $1`, [U2])

const faollik = await db.query(`select user_id, platforma from public.foydalanuvchi_faolligi
  where kun = (now() at time zone 'Asia/Tashkent')::date order by user_id, platforma`)
const juftlar = faollik.rows.map((r) => `${r.user_id.slice(-1)}:${r.platforma}`)
tekshir('bugungi faollik platforma bilan yozildi', JSON.stringify(juftlar) === JSON.stringify(['2:android', '2:web', '3:android', '3:nomalum']), JSON.stringify(juftlar))

// Tizim (auth.uid() yo'q) o'zgarishi faollik emas
await db.exec(`insert into public.tasks (user_id, folder_id, title) values ('${U3}', '${await kiruvchi(U3)}', 'Tizim')`)
const u3Faol = await db.query(`select count(*)::int n from public.foydalanuvchi_faolligi where user_id = $1`, [U3])
tekshir('tizim yozuvi faollik hisoblanmaydi', u3Faol.rows[0].n === 0)

// O'tgan kunlar: U1 ro'yxatdan 10 kun oldin o'tgan, 8 kun keyin qaytgan
await db.exec(`
  insert into public.foydalanuvchi_faolligi (user_id, kun, platforma) values
    ('${U1}', (now() at time zone 'Asia/Tashkent')::date - 10, 'web'),
    ('${U1}', (now() at time zone 'Asia/Tashkent')::date - 2, 'web'),
    ('${ADMIN}', (now() at time zone 'Asia/Tashkent')::date - 39, 'nomalum'),
    ('${ADMIN}', (now() at time zone 'Asia/Tashkent')::date - 5, 'web')
  on conflict do nothing;
`)

// -------------------------------------------------------------
console.log('\n== himoya: oddiy foydalanuvchi ==')
const e1 = await xatomi(() => sifatida(U1, 'web', `select public.admin_statistika(30)`))
tekshir('admin_statistika oddiy foydalanuvchiga XATO (42501)', e1?.code === '42501', e1?.message)
const e2 = await xatomi(() => sifatida(null, null, `select public.admin_statistika(30)`))
tekshir('anon admin_statistika chaqira olmaydi', e2 !== null)
const holat1 = (await sifatida(U1, 'web', `select public.admin_holati() j`)).rows[0].j
tekshir('admin_holati oddiyga {admin:false}, loyiha yo\'q', holat1.admin === false && holat1.stats_loyiha_id === null, JSON.stringify(holat1))
const e3 = await xatomi(() => sifatida(U1, 'web', `select * from public.admins`))
tekshir('admins jadvalini to\'g\'ridan-to\'g\'ri o\'qib bo\'lmaydi', e3 !== null)
const e4 = await xatomi(() => sifatida(U1, 'web', `select * from public.foydalanuvchi_faolligi`))
tekshir('faollik jadvalini to\'g\'ridan-to\'g\'ri o\'qib bo\'lmaydi', e4 !== null)
const e5 = await xatomi(() => sifatida(U1, 'web', `insert into public.admins (user_id) values ($1)`, [U1]))
tekshir('o\'zini admin qilib bo\'lmaydi', e5 !== null)

// -------------------------------------------------------------
console.log('\n== admin: raqamlar qo\'lda yozilgan so\'rov bilan ==')
const holatA = (await sifatida(ADMIN, 'web', `select public.admin_holati() j`)).rows[0].j
tekshir('admin_holati: admin, loyiha ID bo\'yicha topildi', holatA.admin === true && holatA.stats_loyiha_id === STAT_BOLIM, JSON.stringify(holatA))

for (const davr of [7, 30, 90, null]) {
  const s = (await sifatida(ADMIN, 'web', `select public.admin_statistika($1) j`, [davr])).rows[0].j
  const qol = (
    await db.query(`
      with b as (select (now() at time zone 'Asia/Tashkent')::date as bugun)
      select
        (select count(*)::int from auth.users) jami,
        (select count(*)::int from auth.users, b where (created_at at time zone 'Asia/Tashkent')::date = b.bugun) bugun,
        (select count(*)::int from auth.users, b where (created_at at time zone 'Asia/Tashkent')::date >= date_trunc('week', b.bugun)::date) hafta,
        (select count(*)::int from auth.users, b where (created_at at time zone 'Asia/Tashkent')::date >= date_trunc('month', b.bugun)::date) oy,
        (select count(distinct user_id)::int from public.foydalanuvchi_faolligi, b where kun = b.bugun) dau,
        (select count(distinct user_id)::int from public.foydalanuvchi_faolligi, b where kun >= b.bugun - 6) wau,
        (select count(distinct user_id)::int from public.foydalanuvchi_faolligi, b where kun >= b.bugun - 29) mau,
        (select count(*)::int from public.tasks where deleted_at is null) vjami,
        (select count(*)::int from public.tasks where deleted_at is null and status = 'done') vbaj
    `)
  ).rows[0]
  const ok =
    s.foydalanuvchilar.jami === qol.jami &&
    s.foydalanuvchilar.bugun === qol.bugun &&
    s.foydalanuvchilar.hafta === qol.hafta &&
    s.foydalanuvchilar.oy === qol.oy &&
    s.faollik.dau === qol.dau &&
    s.faollik.wau === qol.wau &&
    s.faollik.mau === qol.mau &&
    s.vazifalar.jami === qol.vjami &&
    s.vazifalar.bajarilgan === qol.vbaj
  tekshir(`davr=${davr ?? 'hammasi'}: KPI qo'lda hisob bilan teng`, ok, JSON.stringify({ s: [s.foydalanuvchilar, s.faollik, s.vazifalar], qol }))

  const kunSoni = davr ?? null
  if (kunSoni) tekshir(`davr=${davr}: grafikda ${davr} kun`, s.kunlik.length === davr, String(s.kunlik.length))
  const yigindiYangi = s.kunlik.reduce((a, k) => a + k.yangi, 0)
  tekshir(`davr=${davr ?? 'hammasi'}: kunlik yangi yig'indisi = davrdagi yangi`, yigindiYangi === s.foydalanuvchilar.davrda, `${yigindiYangi} vs ${s.foydalanuvchilar.davrda}`)

  const matn = JSON.stringify(s)
  tekshir(`davr=${davr ?? 'hammasi'}: javobda email/vazifa matni yo'q`, !matn.includes('@') && !matn.includes('Maxfiy') && !matn.includes(ADMIN))
}

const s30 = (await sifatida(ADMIN, 'web', `select public.admin_statistika(30) j`)).rows[0].j
const r = Object.fromEntries(s30.retention.map((x) => [x.kun, x]))
// Kogorta (oxirgi 30 kun): U1 (-10), U2 (-2), U3 (0). ADMIN -40 — kirmaydi.
// D1: asos U1,U2 (2); qaytgan: U1 (oxirgi faolligi bugun >= -9), U2 (bugun >= -1) → 2
// D7: asos U1 (1); qaytgan U1 → 1.  D30: asos 0.
tekshir('retention D1 = 2/2', r[1].asos === 2 && r[1].qaytgan === 2, JSON.stringify(r[1]))
tekshir('retention D7 = 1/1', r[7].asos === 1 && r[7].qaytgan === 1, JSON.stringify(r[7]))
tekshir('retention D30 = 0/0', r[30].asos === 0 && r[30].qaytgan === 0, JSON.stringify(r[30]))
tekshir('tillar: uz 2 (admin + noma\'lum), en 1, ru 1', JSON.stringify(s30.tillar) === JSON.stringify({ en: 1, ru: 1, uz: 2 }), JSON.stringify(s30.tillar))
tekshir('platformalar: web 2, android 2, nomalum 1', s30.platformalar.web === 2 && s30.platformalar.android === 2 && s30.platformalar.nomalum === 1, JSON.stringify(s30.platformalar))

const e6 = await xatomi(() => sifatida(ADMIN, 'web', `select public.admin_statistika(13)`))
tekshir('noto\'g\'ri davr rad etiladi', e6?.code === '22023')

// -------------------------------------------------------------
console.log('\n== loyiha bog\'lanishi ==')
await sifatida(ADMIN, 'web', `update public.sections set name = 'Yangi nom' where id = $1`, [STAT_BOLIM])
const h2 = (await sifatida(ADMIN, 'web', `select public.admin_holati() j`)).rows[0].j
tekshir('nomi o\'zgargach ham bog\'lanish saqlandi', h2.stats_loyiha_id === STAT_BOLIM)
await sifatida(ADMIN, 'web', `delete from public.sections where id = $1`, [STAT_BOLIM])
const h3 = (await sifatida(ADMIN, 'web', `select public.admin_holati() j`)).rows[0].j
tekshir('loyiha o\'chgach bog\'lanish xatosiz yo\'qoldi', h3.admin === true && h3.stats_loyiha_id === null, JSON.stringify(h3))

console.log(xato === 0 ? '\nHAMMASI JOYIDA' : `\n${xato} TA XATO`)
process.exit(xato === 0 ? 0 : 1)
