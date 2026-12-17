/**
 * Click Shop API uchun o'z domenimizdagi manzil:
 *   https://samarali-kun.uz/api/click  (Prepare va Complete URL)
 *
 * Nega: Click kabinetidagi URL tekshiruvi Supabase manzilini
 * (`*.supabase.co/functions/v1/click`) qabul qilmadi — "Сохранить"
 * hech narsa qilmasdi. Bu yo'l so'rovni o'zgartirmasdan Supabase
 * funksiyasiga o'tkazadi; imzo tekshiruvi va butun mantiq o'sha yerda
 * (`supabase/functions/click`), bu yerda hech qanday kalit yo'q.
 */

const MANZIL = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/click`

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  try {
    const javob = await fetch(MANZIL, {
      method: 'POST',
      headers: {
        'Content-Type': req.headers.get('content-type') ?? 'application/x-www-form-urlencoded',
      },
      body: await req.text(),
      cache: 'no-store',
    })
    return new Response(await javob.text(), {
      status: javob.status,
      headers: { 'Content-Type': javob.headers.get('content-type') ?? 'application/json' },
    })
  } catch {
    // Supabase'ga yetib bo'lmadi — Click "so'rovda xato" deb tushunadi va keyin qayta urinadi
    return Response.json({ error: -8, error_note: 'Error in request from click' })
  }
}

/**
 * Click kabineti "Сохранить" bosilganda manzilni oddiy GET/HEAD bilan
 * tekshirishi mumkin — 405 qaytsa, URL "ishlamaydi" deb saqlanmaydi.
 * To'lov so'rovlari baribir faqat POST'da keladi.
 */
export function GET() {
  return Response.json({ ok: true })
}

export function HEAD() {
  return new Response(null, { status: 200 })
}
