import type { NextConfig } from 'next'
import { execSync } from 'node:child_process'

/**
 * Build belgisi. Vaqt (Date.now) ishlatilmaydi: Next config'ni build
 * davomida bir necha jarayonda qayta o'qiydi va har biri boshqa qiymat
 * olardi — sahifa o'zini doim "eski" deb hisoblardi.
 */
function buildVersiyasi(): string {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return ''
  }
}

/**
 * Capacitor uchun statik eksport FAQAT shu muhit o'zgaruvchisi bilan
 * yoqiladi (`scripts/build-capacitor.mjs` qo'yadi) — veb (Vercel) build'i
 * hech qachon shu shoxobchaga tushmaydi, SSR/middleware o'zgarishsiz qoladi.
 */
const CAPACITOR_UCHUN = process.env.BUILD_TARGET === 'capacitor'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: {
    // Har build'ning o'z belgisi — `app/versiya.json` va
    // `components/app/yangi-versiya.tsx` shu orqali yangi deploy'ni sezadi
    NEXT_PUBLIC_VERSIYA: buildVersiyasi(),
  },
  ...(CAPACITOR_UCHUN
    ? {
        output: 'export',
        // next/image optimallashtirish serveri statik eksportda yo'q
        images: { unoptimized: true },
        /*
          MUHIM: buni o'chirmang. Standart holatda har sahifa yassi
          faylga yoziladi (`bugun.html`). Capacitor WebView'da sahifa
          almashtirish ba'zan to'liq qayta yuklanishga olib keladi —
          o'shanda `/bugun` so'raladi, aniq `bugun.html` fayli emas, va
          natija 404 → kirish oldidagi sahifaga ("index.html") tushib
          qolish bo'ladi. `trailingSlash: true` fayllarni
          `bugun/index.html` qilib yaratadi — bu har qanday statik
          server/WebView uchun universal tushunarli yo'l.
        */
        trailingSlash: true,
      }
    : {}),
}

export default nextConfig
