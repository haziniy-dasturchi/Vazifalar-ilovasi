// =============================================================
// Click Shop API — ishlab turgan `click` funksiyasini uchidan-uchiga sinash
// =============================================================
// Click to'lov paytida yuboradigan Prepare (action=0) va Complete
// (action=1) so'rovlarini AYNAN Click kabi imzolab yuboradi:
//
//   1. Bazada 1 000 so'mlik "kutilmoqda" holatidagi sinov xayriyasi ochiladi;
//   2. noto'g'ri imzo va noto'g'ri summa rad etilishi tekshiriladi;
//   3. Prepare → Complete o'tadi, xayriya "tolandi" bo'ladi;
//   4. takroriy Complete "Already paid" qaytaradi;
//   5. sinov yozuvi o'chiriladi (haqiqiy pul yechilmaydi).
//
// Maxfiy kalit CLICK_SECRET_KEY muhit o'zgaruvchisidan olinadi — uni
// `scripts/click-kalit.ps1` beradi, ekranga chiqmaydi.
//
//   node tools/click-sinov.mjs

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const REF = 'eypmgzfccyesfbcsqahw'
const BASE = `https://${REF}.supabase.co`
const FUNKSIYA = `${BASE}/functions/v1/click`
const SERVICE_ID = process.env.CLICK_SERVICE_ID ?? '117128'
const SIR = process.env.CLICK_SECRET_KEY

if (!SIR) {
  console.error('CLICK_SECRET_KEY berilmagan. scripts\\click-kalit.ps1 orqali ishga tushiring.')
  process.exit(1)
}

const ildiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const TOKEN = readFileSync(join(ildiz, '.secrets', 'supabase-token.txt'), 'utf8').trim()

const md5 = (s) => createHash('md5').update(s).digest('hex')

async function mgmt(yol) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${REF}${yol}`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  })
  if (!r.ok) throw new Error(`${yol}: ${r.status} ${(await r.text()).slice(0, 200)}`)
  return r.json()
}

const kalitlar = await mgmt('/api-keys?reveal=true')
const SERVICE = kalitlar.find((k) => k.name === 'service_role')?.api_key
if (!SERVICE) throw new Error('service_role kaliti olinmadi')

async function rest(yol, options = {}) {
  const r = await fetch(`${BASE}/rest/v1${yol}`, {
    ...options,
    headers: {
      apikey: SERVICE,
      Authorization: `Bearer ${SERVICE}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...options.headers,
    },
  })
  const t = await r.text()
  if (!r.ok) throw new Error(`${yol}: ${r.status} ${t.slice(0, 200)}`)
  return t ? JSON.parse(t) : null
}

function imzola(p) {
  return md5(
    p.click_trans_id +
      p.service_id +
      SIR +
      p.merchant_trans_id +
      (p.action === '1' ? p.merchant_prepare_id : '') +
      p.amount +
      p.action +
      p.sign_time
  )
}

async function click(p, { imzoBuzilsin = false } = {}) {
  const tana = { ...p, sign_string: imzoBuzilsin ? 'a'.repeat(32) : imzola(p) }
  const r = await fetch(FUNKSIYA, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(tana),
  })
  return r.json()
}

let xato = 0
function tekshir(nom, shart, javob) {
  if (shart) console.log(`  ✓ ${nom}`)
  else {
    xato++
    console.log(`  ✗ ${nom}\n    javob: ${JSON.stringify(javob)}`)
  }
}

const [x] = await rest('/xayriyalar', {
  method: 'POST',
  body: JSON.stringify({ summa_tiyin: 100000, tizim: 'click' }),
})
console.log(`\nSinov xayriyasi: ${x.id} (raqam ${x.raqam}, 1 000 so'm)\n`)

try {
  const transId = String(Date.now())
  const vaqt = new Date().toISOString().replace('T', ' ').slice(0, 19)
  const asos = {
    click_trans_id: transId,
    service_id: SERVICE_ID,
    click_paydoc_id: transId,
    merchant_trans_id: x.id,
    amount: '1000',
    action: '0',
    error: '0',
    error_note: 'Success',
    sign_time: vaqt,
  }

  let j = await click(asos, { imzoBuzilsin: true })
  tekshir('Soxta imzo rad etiladi (-1)', j.error === -1, j)

  j = await click({ ...asos, amount: '999' })
  tekshir("Noto'g'ri summa rad etiladi (-2)", j.error === -2, j)

  j = await click(asos)
  tekshir('Prepare muvaffaqiyatli (0)', j.error === 0 && j.merchant_prepare_id == x.raqam, j)

  const complete = { ...asos, action: '1', merchant_prepare_id: String(x.raqam) }
  j = await click(complete)
  tekshir('Complete muvaffaqiyatli (0)', j.error === 0 && j.merchant_confirm_id == x.raqam, j)

  const [holat] = await rest(`/xayriyalar?id=eq.${x.id}&select=holat`)
  tekshir('Xayriya "tolandi" holatida', holat?.holat === 'tolandi', holat)

  j = await click(complete)
  tekshir('Takroriy Complete — "Already paid" (-4)', j.error === -4, j)
} finally {
  await rest(`/xayriyalar?id=eq.${x.id}`, { method: 'DELETE' })
  console.log('\nSinov yozuvi o‘chirildi.')
}

if (xato) {
  console.log(`\n${xato} ta tekshiruv o'tmadi.`)
  process.exit(1)
}
console.log('\nHammasi o‘tdi — Click funksiyasi to‘lovni qabul qilishga tayyor.')
