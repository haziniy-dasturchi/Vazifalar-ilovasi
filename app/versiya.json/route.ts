/**
 * Joriy deploy'ning versiyasi. Ochiq turgan sahifa o'zidagi
 * `NEXT_PUBLIC_VERSIYA` ni shu bilan solishtiradi — farq bo'lsa,
 * "yangi versiya chiqdi" taklifi ko'rsatiladi
 * (`components/app/yangi-versiya.tsx`).
 *
 * Statik: qiymat build paytida yoziladi, har deploy o'zinikini beradi.
 */
export const dynamic = 'force-static'

export function GET() {
  return Response.json({ v: process.env.NEXT_PUBLIC_VERSIYA ?? '' })
}
