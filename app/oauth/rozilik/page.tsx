import type { Metadata } from 'next'
import { Suspense } from 'react'
import { RozilikOynasi } from '@/components/oauth/rozilik-oynasi'

/**
 * OAuth rozilik sahifasi — Claude (yoki boshqa MCP mijoz) Samara'ga
 * ulanmoqchi bo'lganda foydalanuvchi shu yerda ruxsat beradi.
 *
 * Supabase Dashboard → Authentication → OAuth Server → "Authorization
 * path" aynan shu yo'lga (`/oauth/rozilik`) qo'yilishi kerak. Supabase
 * foydalanuvchini `?authorization_id=...` bilan shu yerga yuboradi.
 * Kirmagan odamni middleware kirish sahifasiga, keyin yana shu yerga
 * qaytaradi (`?keyin=`).
 */
export const metadata: Metadata = {
  title: 'Ulanishga ruxsat',
  robots: { index: false, follow: false },
}

export default function RozilikSahifasi() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-surface px-5 py-10">
      <Suspense fallback={null}>
        <RozilikOynasi />
      </Suspense>
    </main>
  )
}
