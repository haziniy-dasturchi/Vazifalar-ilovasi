// =============================================================
// Samara — "Fikr va taklif yuboring" formasi
// =============================================================
// Ilova (kirgan foydalanuvchi) chaqiradi. Fikr `fikrlar` jadvaliga
// saqlanadi va Telegram guruhga yuboriladi: kimdan, qachon, nima
// haqida.
//
// JWT tekshiruvi YONIQ (sukut): faqat kirgan odam yubora oladi.
//
// Sirlar (supabase secrets set ...):
//   TELEGRAM_BOT_TOKEN     — @BotFather bergan token
//   TELEGRAM_FIKR_CHAT_ID  — guruh ID'si (-100... bilan boshlanadi)
// Ular hali o'rnatilmagan bo'lsa ham fikr jadvalda saqlanadi.

import { createClient } from 'npm:@supabase/supabase-js@2'
import { SOATLIK_CHEGARA, fikrniTekshir, telegramXabari } from '../_shared/fikr.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const db = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function javob(holat: number, tana: Record<string, unknown>) {
  return new Response(JSON.stringify(tana), {
    status: holat,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

async function telegramgaYubor(matn: string): Promise<boolean> {
  const token = Deno.env.get('TELEGRAM_BOT_TOKEN')
  const chat = Deno.env.get('TELEGRAM_FIKR_CHAT_ID')
  if (!token || !chat) return false
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chat,
        text: matn,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    })
    if (!r.ok) console.error('Telegram xatosi', r.status, await r.text())
    return r.ok
  } catch (e) {
    console.error('Telegram bilan aloqa yo‘q', e)
    return false
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return javob(405, { xato: 'Faqat POST' })

  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return javob(401, { xato: 'Kirish kerak' })
  const { data: auth, error: authXato } = await db.auth.getUser(token)
  if (authXato || !auth.user) return javob(401, { xato: 'Kirish kerak' })
  const user = auth.user

  let tana: unknown
  try {
    tana = await req.json()
  } catch {
    return javob(400, { xato: 'Noto‘g‘ri so‘rov' })
  }
  const fikr = fikrniTekshir(tana)
  if (typeof fikr === 'string') return javob(400, { xato: fikr })

  // Spamdan himoya: bir soatda SOATLIK_CHEGARA tadan ko'p emas
  const birSoatOldin = new Date(Date.now() - 3600_000).toISOString()
  const { count, error: sanashXato } = await db
    .from('fikrlar')
    .select('id', { count: 'exact', head: true })
    .eq('foydalanuvchi_id', user.id)
    .gte('created_at', birSoatOldin)
  if (sanashXato) return javob(500, { xato: 'Server xatosi' })
  if ((count ?? 0) >= SOATLIK_CHEGARA) {
    return javob(429, { xato: 'Juda ko‘p yubordingiz — birozdan keyin urinib ko‘ring' })
  }

  const { data: yozuv, error: yozishXato } = await db
    .from('fikrlar')
    .insert({ foydalanuvchi_id: user.id, mavzu: fikr.mavzu, matn: fikr.matn, platforma: fikr.platforma })
    .select('id, created_at')
    .single()
  if (yozishXato || !yozuv) return javob(500, { xato: 'Server xatosi' })

  const meta = user.user_metadata ?? {}
  const ism = (meta.full_name ?? meta.name ?? null) as string | null
  const yuborildi = await telegramgaYubor(
    telegramXabari(fikr, { ism, email: user.email ?? null }, new Date(yozuv.created_at))
  )
  if (yuborildi) {
    await db.from('fikrlar').update({ telegram_yuborildi: true }).eq('id', yozuv.id)
  }

  return javob(200, { ok: true })
})
