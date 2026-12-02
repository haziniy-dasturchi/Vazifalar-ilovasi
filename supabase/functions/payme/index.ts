// =============================================================
// Samara — Payme Merchant API (xayriyalar)
// =============================================================
// Payme kassasining "Endpoint URL" maydoniga shu funksiya manzili
// yoziladi: https://<loyiha>.supabase.co/functions/v1/payme
//
// JWT tekshiruvi O'CHIRILGAN (config.toml: verify_jwt = false) —
// Payme Supabase tokeni yubormaydi. O'rniga Basic auth kassa kaliti
// bilan tekshiriladi.
//
// Sirlar (supabase secrets set ...):
//   PAYME_KEY       — kassaning ishlab turgan kaliti
//   PAYME_TEST_KEY  — test kaliti (ixtiyoriy, sandbox uchun)

import { createClient } from 'npm:@supabase/supabase-js@2'
import {
  paymeRuxsatTogrimi,
  paymeRuxsatXatosi,
  paymeSorovi,
  paymeTahlilXatosi,
} from '../_shared/payme.ts'
import { supabaseOmbor } from '../_shared/supabase-ombor.ts'
import { telegramgaYubor, xayriyaXabari } from '../_shared/xayriya-xabari.ts'
import type { Xayriya } from '../_shared/xayriya-ombori.ts'

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined

const db = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false } }
)
const ombor = supabaseOmbor(db)

/**
 * To'lov tasdiqlangach "Samara fikrlar" guruhiga xabar: summa, kimdan,
 * izoh va kanalda e'tirofga rozimi. Payme javobini KUTDIRMAYDI
 * (`waitUntil`) va yiqilsa ham to'lovga ta'sir qilmaydi.
 * Sirlar `fikr` funksiyasi bilan umumiy: TELEGRAM_BOT_TOKEN, TELEGRAM_FIKR_CHAT_ID.
 */
async function guruhgaXabar(x: Xayriya) {
  let kimdan: { ism: string | null; email: string | null } = { ism: null, email: null }
  try {
    const { data } = await db
      .from('xayriyalar')
      .select('foydalanuvchi_id')
      .eq('id', x.id)
      .maybeSingle()
    const uid = (data as { foydalanuvchi_id: string | null } | null)?.foydalanuvchi_id
    if (uid) {
      const { data: u } = await db.auth.admin.getUserById(uid)
      const meta = (u.user?.user_metadata ?? {}) as Record<string, string | undefined>
      kimdan = { ism: meta.full_name ?? meta.name ?? null, email: u.user?.email ?? null }
    }
  } catch (e) {
    console.error('xayriya egasi', e)
  }
  await telegramgaYubor(
    xayriyaXabari(x, kimdan, new Date()),
    Deno.env.get('TELEGRAM_BOT_TOKEN'),
    Deno.env.get('TELEGRAM_FIKR_CHAT_ID')
  )
}

const hodisalar = {
  tolandi(x: Xayriya) {
    const ish = guruhgaXabar(x).catch((e) => console.error('xayriya xabari', e))
    if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(ish)
  },
}

const KALITLAR = [Deno.env.get('PAYME_KEY') ?? '', Deno.env.get('PAYME_TEST_KEY') ?? '']

// Payme har doim HTTP 200 kutadi — xato ham `error` ichida
const json = (tana: unknown) =>
  new Response(JSON.stringify(tana), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return json({ jsonrpc: '2.0', id: null, error: { code: -32300, message: 'POST only' } })
  }

  let tana: { id?: string | number } | null
  try {
    tana = await req.json()
  } catch {
    return json(paymeTahlilXatosi())
  }

  if (!paymeRuxsatTogrimi(req.headers.get('Authorization'), KALITLAR)) {
    return json(paymeRuxsatXatosi(tana?.id ?? null))
  }

  try {
    return json(await paymeSorovi(tana, ombor, Date.now(), hodisalar))
  } catch (e) {
    console.error('payme', e)
    // Kutilmagan xato (masalan, baza) — Payme keyinroq qayta urinadi
    return json({
      jsonrpc: '2.0',
      id: tana?.id ?? null,
      error: { code: -32400, message: { uz: 'Ichki xato', ru: 'Системная ошибка', en: 'System error' } },
    })
  }
})
