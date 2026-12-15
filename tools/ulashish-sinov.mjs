// =============================================================
// Asosiy jadvallar RLS'i: bir foydalanuvchi boshqasinikini ko'rmaydi
// va o'zgartira olmaydi (PGlite — bulutga tegmasdan).
//
//   cd tools && node rls-asosiy-sinov.mjs
//
// `migratsiya-sinov.mjs` topshiriq/jamoa jadvallarini sinaydi; bu fayl
// esa har bir foydalanuvchining shaxsiy ma'lumoti — profil, papka,
// bo'lim, vazifa, belgi, jurnal — uchun "begona" holatini tekshiradi.
// =============================================================

import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const tools = dirname(fileURLToPath(import.meta.url))
const migr = join(tools, '..', 'supabase', 'migrations')

const db = await PGlite.create()
await db.exec(readFileSync(join(tools, 'auth-stub.sql'), 'utf8'))
await db.exec(`
  create or replace function auth.jwt() returns jsonb language sql stable as $$
    select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb) $$;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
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
    if (f.includes('ulashish')) throw e
  }
}

// Ulashish: egasi (A) papka va loyihani B bilan ulashadi; C — begona;
// D — hali ro'yxatdan o'tmagan, taklif kutib turadi.
const A = '00000000-0000-4000-8000-0000000000a1'
const B = '00000000-0000-4000-8000-0000000000b2'
const C = '00000000-0000-4000-8000-0000000000c3'
const D = '00000000-0000-4000-8000-0000000000d4'
await db.exec(`insert into auth.users (id, email) values ('${A}', 'a@test.invalid'), ('${B}', 'b@test.invalid'), ('${C}', 'c@test.invalid') on conflict do nothing;`)

async function sifatida(id, sql) {
  await db.exec(`select set_config('request.jwt.claims', '{"sub":"${id}","role":"authenticated"}', false);`)
  await db.exec('set role authenticated')
  try {
    return await db.query(sql)
  } finally {
    await db.exec('reset role')
  }
}
let xato = 0
function tekshir(nom, ok) {
  console.log(ok ? ' OK:' : ' XATO:', nom)
  if (!ok) xato += 1
}
async function radmi(id, sql) {
  try {
    const r = await sifatida(id, sql)
    return (r.affectedRows ?? 0) === 0 && r.rows.length === 0
  } catch {
    return true
  }
}
const bir = async (id, sql) => (await sifatida(id, sql)).rows[0]
const son = async (id, sql) => (await sifatida(id, sql)).rows.length

const papka = (await bir(A, `insert into public.folders (user_id, name) values ('${A}', 'Umumiy') returning id`)).id
const bolim = (await bir(A, `insert into public.sections (user_id, folder_id, name) values ('${A}', '${papka}', 'Bo''lim') returning id`)).id
await sifatida(A, `insert into public.tasks (user_id, folder_id, section_id, title) values ('${A}', '${papka}', '${bolim}', 'A vazifasi')`)
const lp = (await bir(A, `select id from public.folders where user_id = '${A}' and is_projects`)).id
const loyiha1 = (await bir(A, `insert into public.sections (user_id, folder_id, name) values ('${A}', '${lp}', 'Ulashilgan loyiha') returning id`)).id
const loyiha2 = (await bir(A, `insert into public.sections (user_id, folder_id, name) values ('${A}', '${lp}', 'Maxfiy loyiha') returning id`)).id
await sifatida(A, `insert into public.tasks (user_id, folder_id, section_id, title) values ('${A}', '${lp}', '${loyiha1}', 'L1'), ('${A}', '${lp}', '${loyiha2}', 'L2')`)

tekshir('B ulashishgacha papkani ko‘rmaydi', (await son(B, `select 1 from public.folders where id = '${papka}'`)) === 0)
tekshir('B begona papkani ulasha olmaydi', await radmi(B, `select public.ulashish_qosh('${papka}', null, 'c@test.invalid')`))
tekshir('Kiruvchini ulashib bo‘lmaydi', await radmi(A, `select public.ulashish_qosh((select id from public.folders where user_id = '${A}' and is_inbox), null, 'b@test.invalid')`))
tekshir('Loyihalar papkasini butun ulashib bo‘lmaydi', await radmi(A, `select public.ulashish_qosh('${lp}', null, 'b@test.invalid')`))
tekshir('O‘ziga ulashib bo‘lmaydi', await radmi(A, `select public.ulashish_qosh('${papka}', null, 'A@test.invalid')`))

await sifatida(A, `select public.ulashish_qosh('${papka}', null, ' B@Test.invalid ')`)
await sifatida(A, `select public.ulashish_qosh('${papka}', null, 'b@test.invalid')`)
await sifatida(A, `select public.ulashish_qosh('${lp}', '${loyiha1}', 'b@test.invalid')`)
await sifatida(A, `select public.ulashish_qosh('${papka}', null, 'd@test.invalid')`)

tekshir('Takroriy email ikki marta yozilmaydi', (await son(A, `select * from public.ulashishlar_royxati() where section_id is null`)) === 2)
tekshir('B papkani ko‘radi', (await son(B, `select 1 from public.folders where id = '${papka}'`)) === 1)
tekshir('B papka bo‘limi va vazifasini ko‘radi',
  (await son(B, `select 1 from public.sections where folder_id = '${papka}'`)) === 1 &&
  (await son(B, `select 1 from public.tasks where folder_id = '${papka}'`)) === 1)
tekshir('B A ning Loyihalar papkasini ko‘rmaydi', (await son(B, `select 1 from public.folders where id = '${lp}'`)) === 0)
tekshir('B faqat ulashilgan loyihani ko‘radi',
  (await son(B, `select 1 from public.sections where folder_id = '${lp}'`)) === 1 &&
  (await son(B, `select title from public.tasks where folder_id = '${lp}'`)) === 1)

const bv = await bir(B, `insert into public.tasks (user_id, folder_id, section_id, title) values ('${B}', '${papka}', '${bolim}', 'B qo''shdi') returning id, user_id`)
tekshir('B qo‘shgan vazifa egasi — A', bv.user_id === A)
const bl = await bir(B, `insert into public.tasks (user_id, folder_id, section_id, title) values ('${B}', '${lp}', '${loyiha1}', 'B loyihaga') returning user_id`)
tekshir('B ulashilgan loyihaga vazifa qo‘sha oladi', bl.user_id === A)
tekshir('B maxfiy loyihaga qo‘sha olmaydi', await radmi(B, `insert into public.tasks (user_id, folder_id, section_id, title) values ('${B}', '${lp}', '${loyiha2}', 'x') returning id`))
const bb = await bir(B, `insert into public.sections (user_id, folder_id, name) values ('${B}', '${papka}', 'B bo''limi') returning user_id`)
tekshir('B ulashilgan papkaga bo‘lim qo‘sha oladi', bb.user_id === A)
tekshir('B A ning Loyihalar papkasiga bo‘lim qo‘sha olmaydi', await radmi(B, `insert into public.sections (user_id, folder_id, name) values ('${B}', '${lp}', 'x') returning id`))

await sifatida(B, `update public.tasks set status = 'done' where id = '${bv.id}'`)
await sifatida(B, `update public.tasks set progress = 50 where id = '${bv.id}'`)
const l1 = (await bir(B, `select id from public.tasks where title = 'L1'`)).id
await sifatida(B, `select public.complete_task('${l1}')`)
tekshir('B complete_task RPC orqali bajaradi', (await bir(A, `select status from public.tasks where id = '${l1}'`)).status === 'done')
await sifatida(B, `select public.undo_complete_task('${l1}')`)
tekshir('B bajarishni bekor qiladi', (await bir(A, `select status from public.tasks where id = '${l1}'`)).status !== 'done')
tekshir('B foizni o‘zgartira oladi (jurnal egasi nomidan)', (await bir(A, `select progress from public.tasks where id = '${bv.id}'`)).progress === 50)
tekshir('B papkani arxivlay olmaydi', await radmi(B, `update public.folders set is_archived = true where id = '${papka}' returning id`))
tekshir('B papkani o‘chira olmaydi', await radmi(B, `delete from public.folders where id = '${papka}' returning id`))

tekshir('C hech narsani ko‘rmaydi',
  (await son(C, `select 1 from public.folders where id in ('${papka}', '${lp}')`)) === 0 &&
  (await son(C, `select 1 from public.tasks where user_id = '${A}'`)) === 0 &&
  (await son(C, `select * from public.ulashishlar_royxati()`)) === 0)
tekshir('C jadvalni to‘g‘ridan-to‘g‘ri o‘qiy olmaydi', await radmi(C, `select * from public.ulashishlar`))

const kutilgan = (await bir(A, `select id from public.ulashishlar_royxati() where email = 'd@test.invalid'`)).id
tekshir('D taklifi kutilmoqda', (await bir(A, `select azo_id from public.ulashishlar_royxati() where id = '${kutilgan}'`)).azo_id === null)
await db.exec(`insert into auth.users (id, email) values ('${D}', 'D@test.invalid')`)
tekshir('D ro‘yxatdan o‘tgach papkani ko‘radi', (await son(D, `select 1 from public.folders where id = '${papka}'`)) === 1)

const cid = (await bir(A, `select id from public.ulashishlar_royxati() where email = 'd@test.invalid'`)).id
tekshir('B boshqa a‘zoni chiqara olmaydi', await radmi(B, `select public.ulashish_olib_tashla('${cid}')`) && (await son(D, `select 1 from public.folders where id = '${papka}'`)) === 1)
const bid = (await bir(B, `select id from public.ulashishlar_royxati() where azo_id = '${B}' and section_id is null`)).id
await sifatida(B, `select public.ulashish_olib_tashla('${bid}')`)
tekshir('B chiqib ketgach papkani ko‘rmaydi', (await son(B, `select 1 from public.folders where id = '${papka}'`)) === 0)
tekshir('B qo‘shgan vazifa papkada qoladi', (await son(A, `select 1 from public.tasks where id = '${bv.id}'`)) === 1)
await sifatida(A, `select public.ulashish_olib_tashla('${cid}')`)
tekshir('Egasi a‘zoni chiqaradi', (await son(D, `select 1 from public.folders where id = '${papka}'`)) === 0)

console.log(xato === 0 ? '\nHammasi o‘tdi' : `\n${xato} ta xato`)
process.exit(xato === 0 ? 0 : 1)
