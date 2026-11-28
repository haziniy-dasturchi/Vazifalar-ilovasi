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
  } catch {
    // Platformaga tayanadigan migratsiyalar (masalan, storage limitlari) — bu sinovga aloqasiz
  }
}

const A = '00000000-0000-4000-8000-0000000000a1'
const B = '00000000-0000-4000-8000-0000000000b2'
await db.exec(`insert into auth.users (id, email) values ('${A}', 'a@test.invalid'), ('${B}', 'b@test.invalid') on conflict do nothing;`)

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
async function rad(sql) {
  try {
    const r = await sifatida(B, sql)
    return (r.affectedRows ?? 0) === 0
  } catch {
    return true
  }
}

// A o'z ma'lumotini yaratadi
const papka = (await sifatida(A, `insert into public.folders (user_id, name) values ('${A}', 'A papka') returning id`)).rows[0].id
const bolim = (await sifatida(A, `insert into public.sections (user_id, folder_id, name) values ('${A}', '${papka}', 'A bolim') returning id`)).rows[0].id
const vazifa = (await sifatida(A, `insert into public.tasks (user_id, folder_id, section_id, title) values ('${A}', '${papka}', '${bolim}', 'A maxfiy vazifa') returning id`)).rows[0].id
tekshir('A o‘z vazifasini ko‘radi', (await sifatida(A, `select 1 from public.tasks where id = '${vazifa}'`)).rows.length === 1)

for (const jadval of ['profiles', 'folders', 'sections', 'tasks', 'labels', 'task_labels', 'task_events', 'task_progress_log', 'push_subscriptions']) {
  const r = await sifatida(B, `select count(*)::int as n from public.${jadval} t where ${jadval === 'profiles' ? 't.id' : jadval === 'task_labels' ? '(select user_id from public.tasks where id = t.task_id)' : 't.user_id'} = '${A}'`)
  tekshir(`B ${jadval} jadvalida A ma'lumotini ko'rmaydi`, r.rows[0].n === 0)
}

tekshir('B A vazifasini o‘zgartira olmaydi', await rad(`update public.tasks set title = 'buzildi' where id = '${vazifa}'`))
tekshir('B A vazifasini o‘chira olmaydi', await rad(`delete from public.tasks where id = '${vazifa}'`))
tekshir('B A papkasini o‘chira olmaydi', await rad(`delete from public.folders where id = '${papka}'`))
tekshir('B A profilini o‘zgartira olmaydi', await rad(`update public.profiles set display_name = 'buzildi' where id = '${A}'`))
tekshir('B A nomidan vazifa yarata olmaydi', await rad(`insert into public.tasks (user_id, folder_id, title) values ('${A}', '${papka}', 'begona')`))
tekshir('B o‘z nomidan A papkasiga vazifa qo‘sha olmaydi', await rad(`insert into public.tasks (user_id, folder_id, title) values ('${B}', '${papka}', 'begona')`))
tekshir('B A vazifasini RPC orqali bajara olmaydi', await rad(`select public.complete_task('${vazifa}', false, current_date, false)`) &&
  (await sifatida(A, `select status from public.tasks where id = '${vazifa}'`)).rows[0].status !== 'done')

const a = (await sifatida(A, `select title from public.tasks where id = '${vazifa}'`)).rows[0]
tekshir('A vazifasi o‘zgarmagan', a?.title === 'A maxfiy vazifa')

// Anonim (kirmagan) foydalanuvchi hech narsa ko'rmaydi
await db.exec(`select set_config('request.jwt.claims', '{"role":"anon"}', false); set role anon;`)
const anon = await db.query(`select count(*)::int as n from public.tasks`).catch(() => ({ rows: [{ n: 0 }] }))
await db.exec('reset role')
tekshir('anonim vazifalarni ko‘rmaydi', anon.rows[0].n === 0)

console.log(xato ? `\n${xato} ta XATO` : '\nHAMMASI JOYIDA')
process.exit(xato ? 1 : 0)
