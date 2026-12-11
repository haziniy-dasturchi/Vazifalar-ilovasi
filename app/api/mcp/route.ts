/**
 * Samara MCP serveri — Claude va boshqa MCP mijozlar shu manzilga ulanadi:
 *
 *   https://samarali-kun.uz/api/mcp
 *
 * Transport: Streamable HTTP, holatsiz (stateless). Har POST — bitta
 * JSON-RPC xabar (yoki ro'yxat), javob oddiy JSON. SSE oqimi yo'q,
 * shu sababli GET 405 qaytaradi (spetsifikatsiya shunga ruxsat beradi).
 *
 * Kirish: OAuth 2.1. Token yo'q yoki yaroqsiz bo'lsa 401 va
 * `WWW-Authenticate` sarlavhasida himoyalangan resurs metama'lumoti
 * manzili qaytadi — Claude shu orqali Supabase'ning avtorizatsiya
 * serverini topadi, o'zini ro'yxatdan o'tkazadi (DCR) va foydalanuvchini
 * `/oauth/rozilik` sahifasiga yuboradi.
 *
 * Capacitor (statik) build'ida bu fayl chetga olinadi.
 */

import { createClient } from '@supabase/supabase-js'
import type { NextRequest } from 'next/server'
import type { Database } from '@/types/database'
import { supabaseAnonKey, supabaseUrl } from '@/lib/env'
import { asboblarniYarat } from '@/lib/mcp/asboblar'
import { XATO, xabarniQaytaIshla, xatoJavob } from '@/lib/mcp/protokol'
import { bearerOl, tokenniTekshir } from '@/lib/mcp/token'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS',
  'Access-Control-Allow-Headers':
    'Authorization, Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version',
  'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
}

function json(malumot: unknown, status = 200, qoshimcha: Record<string, string> = {}) {
  return new Response(JSON.stringify(malumot), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS, ...qoshimcha },
  })
}

function kirishKerak(request: NextRequest, xato?: 'invalid_token') {
  const origin = new URL(request.url).origin
  const parametrlar = [
    `resource_metadata="${origin}/.well-known/oauth-protected-resource/api/mcp"`,
    ...(xato ? [`error="${xato}"`, 'error_description="Token yaroqsiz yoki muddati o\'tgan"'] : []),
  ]
  return json(
    { error: xato ?? 'unauthorized', error_description: 'Samara hisobiga kirish talab qilinadi' },
    401,
    { 'WWW-Authenticate': `Bearer ${parametrlar.join(', ')}` }
  )
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS })
}

export function GET() {
  return json(xatoJavob(null, XATO.usulYoq, 'SSE oqimi qo\'llab-quvvatlanmaydi'), 405, {
    Allow: 'POST, OPTIONS',
  })
}

export function DELETE() {
  // Holatsiz server — yopiladigan sessiya yo'q
  return json(xatoJavob(null, XATO.usulYoq, 'Sessiya yo\'q'), 405, { Allow: 'POST, OPTIONS' })
}

export async function POST(request: NextRequest) {
  const token = bearerOl(request.headers.get('authorization'))
  if (!token) return kirishKerak(request)
  const egasi = await tokenniTekshir(token)
  if (!egasi) return kirishKerak(request, 'invalid_token')

  let tana: unknown
  try {
    tana = await request.json()
  } catch {
    return json(xatoJavob(null, XATO.tahlil, 'JSON tahlil xatosi'), 400)
  }

  // Har so'rov uchun yangi mijoz — foydalanuvchi tokeni bilan, RLS ishlaydi
  const asboblar = () =>
    asboblarniYarat(
      createClient<Database>(supabaseUrl(), supabaseAnonKey(), {
        global: { headers: { Authorization: `Bearer ${egasi.token}` } },
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      }),
      egasi.foydalanuvchiId
    )

  let bajaruvchi: ReturnType<typeof asboblar> | undefined
  const birMarta = () => (bajaruvchi ??= asboblar())

  if (Array.isArray(tana)) {
    if (tana.length === 0) return json(xatoJavob(null, XATO.sorov, "Bo'sh ro'yxat"), 400)
    const javoblar = (
      await Promise.all(tana.map((x) => xabarniQaytaIshla(x, birMarta)))
    ).filter((x) => x !== null)
    return javoblar.length ? json(javoblar) : new Response(null, { status: 202, headers: CORS })
  }

  const javob = await xabarniQaytaIshla(tana, birMarta)
  return javob ? json(javob) : new Response(null, { status: 202, headers: CORS })
}
