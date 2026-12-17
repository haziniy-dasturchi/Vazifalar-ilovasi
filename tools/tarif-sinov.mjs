// =============================================================
// Ta'riflar: Oddiy kun cheklovlari va to'lov → obuna (PGlite)
//
//   cd tools && node tarif-sinov.mjs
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
    if (f.includes('ulashish') || f.includes('tarif') || f.includes('masul')) throw e
  }
}


const A = '00000000-0000-4000-8000-0000000000a1' // eski foydalanuvchi, sinovi tugagan
const B = '00000000-0000-4000-8000-0000000000b2' // yangi (14 kun sinov)
await db.exec(`insert into auth.users (id, email, created_at) values
  ('${A}', 'a@test.invalid', now() - interval '60 days'),
  ('${B}', 'b@test.invalid', now()) on conflict do nothing;`)
// Migratsiya sovg'asi foydalanuvchilar yaratilishidan oldin ishladi — A da obuna yo'q

async function sifatida(id, sql) {
  await db.exec(`select set_config('request.jwt.claims', '{"sub":"${id}","role":"authenticated"}', false);`)
  await db.exec('set role authenticated')
  try { return await db.query(sql) } finally { await db.exec('reset role') }
}
let xato = 0
function tekshir(nom, ok) { console.log(ok ? ' OK:' : ' XATO:', nom); if (!ok) xato += 1 }
async function xatoMatni(id, sql) {
  try { await sifatida(id, sql); return null } catch (e) { return String(e.message) }
}
const bir = async (id, sql) => (await sifatida(id, sql)).rows[0]

// Umumiy sovg'a muddati (1-fevral 2027) — hozir hamma Samarali kunda
const sv = await bir(A, 'select * from public.mening_tarifim()')
tekshir('Sovg‘a davrida eski foydalanuvchi ham Samarali kun', sv.samarali === true && sv.sovga === true)
// Qolgan tekshiruvlar sovg'a TUGAGAN holat uchun
await db.exec(`create or replace function public.tarif_sovga_tugash() returns timestamptz language sql immutable as $$ select '2000-01-01'::timestamptz $$;`)

tekshir('Eski foydalanuvchi — Oddiy kun', (await bir(A, 'select * from public.mening_tarifim()')).samarali === false)
const bt = await bir(B, 'select * from public.mening_tarifim()')
tekshir('Yangi foydalanuvchi — 14 kun sinov', bt.samarali === true && bt.sinov === true)

for (let i = 1; i <= 3; i++) {
  await sifatida(A, `insert into public.folders (user_id, name) values ('${A}', 'P${i}')`)
}
tekshir('Oddiy kunda 4-papka rad etiladi',
  (await xatoMatni(A, `insert into public.folders (user_id, name) values ('${A}', 'P4')`))?.includes('TARIF:papka'))
tekshir('Mashq papkasi sanalmaydi',
  (await xatoMatni(A, `insert into public.folders (user_id, name, icon) values ('${A}', 'Tanishuv', 'goya')`)) === null)
await sifatida(A, `update public.folders set is_archived = true where name = 'P1' and user_id = '${A}'`)
tekshir('Arxivlangach yangi papka ochiladi',
  (await xatoMatni(A, `insert into public.folders (user_id, name) values ('${A}', 'P5')`)) === null)
tekshir('Arxivdan qaytarish ham chegaraga bo‘ysunadi',
  (await xatoMatni(A, `update public.folders set is_archived = false where name = 'P1' and user_id = '${A}'`))?.includes('TARIF:papka'))
const lp = (await bir(A, `select id from public.folders where user_id = '${A}' and is_projects`)).id
tekshir('Oddiy kunda loyiha ochilmaydi',
  (await xatoMatni(A, `insert into public.sections (user_id, folder_id, name) values ('${A}', '${lp}', 'L')`))?.includes('TARIF:loyiha'))
const p2 = (await bir(A, `select id from public.folders where user_id = '${A}' and name = 'P2'`)).id
tekshir('Oddiy papkada bo‘lim ochiladi',
  (await xatoMatni(A, `insert into public.sections (user_id, folder_id, name) values ('${A}', '${p2}', 'B')`)) === null)
tekshir('Oddiy kunda topshiriq yuborilmaydi',
  (await xatoMatni(A, `insert into public.topshiriqlar (yuboruvchi_id, qabul_qiluvchi_email, sarlavha) values ('${A}', 'b@test.invalid', 'x')`))?.includes('TARIF:topshiriq'))

// ---- To'lov ----
tekshir('Noto‘g‘ri davr rad etiladi', (await xatoMatni(A, `select public.obuna_yarat('click', 5)`)) !== null)
const oy = (await bir(A, `select public.obuna_yarat('click', 1) as id`)).id
const x = (await db.query(`select summa_tiyin, maqsad, obuna_kun from public.xayriyalar where id = '${oy}'`)).rows[0]
tekshir('Oylik obuna: 4 900 so‘m, 30 kun', Number(x.summa_tiyin) === 490000 && x.maqsad === 'obuna' && x.obuna_kun === 30)
tekshir('To‘lanmaguncha hali Oddiy kun', (await bir(A, 'select * from public.mening_tarifim()')).samarali === false)
await db.exec(`update public.xayriyalar set holat = 'tolandi' where id = '${oy}'`)
const t1 = await bir(A, 'select * from public.mening_tarifim()')
tekshir('To‘langach Samarali kun (~30 kun)', t1.samarali === true &&
  Math.round((new Date(t1.tugash) - Date.now()) / 86400000) === 30)
await db.exec(`update public.xayriyalar set holat = 'tolandi' where id = '${oy}'`)
const t2 = await bir(A, 'select * from public.mening_tarifim()')
tekshir('Takroriy tasdiq obunani ikki marta uzaytirmaydi', +new Date(t2.tugash) === +new Date(t1.tugash))
tekshir('Samarali kunda 4-papka ochiladi',
  (await xatoMatni(A, `insert into public.folders (user_id, name) values ('${A}', 'P6')`)) === null)
tekshir('Samarali kunda loyiha ochiladi',
  (await xatoMatni(A, `insert into public.sections (user_id, folder_id, name) values ('${A}', '${lp}', 'L')`)) === null)

const yil = (await bir(A, `select public.obuna_yarat('payme', 12) as id`)).id
await db.exec(`update public.xayriyalar set holat = 'tolandi' where id = '${yil}'`)
const t3 = await bir(A, 'select * from public.mening_tarifim()')
tekshir('Yillik (49 000) qo‘shiladi: 30 + 365 kun', Number((await db.query(`select summa_tiyin from public.xayriyalar where id='${yil}'`)).rows[0].summa_tiyin) === 4900000 &&
  Math.round((new Date(t3.tugash) - Date.now()) / 86400000) === 395)

// Payme jamg'armali hisobining keyingi to'lovi (summadan hisoblanadi)
await db.exec(`insert into public.xayriyalar (foydalanuvchi_id, summa_tiyin, tizim, hisob_id, holat) values ('${A}', 980000, 'payme', '${oy}', 'tolandi')`)
const t4 = await bir(A, 'select * from public.mening_tarifim()')
tekshir('Hisobga keyingi 9 800 so‘m — yana 60 kun', Math.round((new Date(t4.tugash) - Date.now()) / 86400000) === 455)

// Xayriya obuna bermaydi
const xr = (await bir(B, `select public.xayriya_yarat(10000, 'click') as id`)).id
await db.exec(`update public.xayriyalar set holat = 'tolandi' where id = '${xr}'`)
tekshir('Xayriya obunaga aylanmaydi', (await db.query(`select 1 from public.obunalar where user_id = '${B}'`)).rows.length === 0)
tekshir('Begona obunani ko‘rmaydi', (await sifatida(B, `select * from public.obunalar`)).rows.length === 0)

console.log(xato === 0 ? '\nHammasi o‘tdi' : `\n${xato} ta xato`)
process.exit(xato === 0 ? 0 : 1)
