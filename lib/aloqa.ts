import { onlineManager } from '@tanstack/react-query'

/**
 * Server bilan aloqa — "telefon internetga ulangan" bilan bir narsa EMAS.
 *
 * Muammo ("N ta amalni internetsiz bajarib bo'lmadi"): Android'ning
 * `ConnectivityManager`i ham, brauzerning `navigator.onLine`i ham faqat
 * "tarmoqqa ulanganmi"ni aytadi. Wi-Fi bor-u internet yo'q (yopiq
 * router, mehmonxona kirish sahifasi), mobil signal juda sust yoki
 * server vaqtincha yetib bo'lmas bo'lsa, ular "onlayn" deyaveradi.
 * TanStack esa "onlayn" paytda yozuvni navbatda TO'XTATMAYDI —
 * yuboradi, 3 marta yiqiladi va uni "xato" deb tashlab yuboradi.
 * Foydalanuvchi qilgan o'zgarish shu bilan yo'qolardi.
 *
 * Yechim: tarmoq xatosi (javob umuman kelmagan) — bu server "yo'q"
 * degani emas, aloqa yo'q degani. Shunday xatoda ilovani o'zimiz
 * "offlayn" deb belgilaymiz: navbatdagi yozuvlar to'xtab turadi
 * (IndexedDB'ga saqlanadi), va serverga haqiqatan yetib borish
 * mumkin bo'lishi bilan o'zi yuboriladi.
 */

/** Javob umuman kelmagan (aloqa yo'q) — server rad etgani emas */
export function tarmoqXatosimi(xato: unknown): boolean {
  if (!xato) return false
  if (xato instanceof TarmoqXatosi) return true
  const x = xato as { name?: unknown; message?: unknown; code?: unknown; status?: unknown }
  const nom = typeof x.name === 'string' ? x.name : ''
  // supabase-js: token yangilash tarmoq sababli yiqilsa
  if (nom === 'AuthRetryableFetchError') return true
  // `fetch` o'zi tashlaydi: brauzerlarda matni har xil
  const matn = typeof x.message === 'string' ? x.message : ''
  if (
    /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_internet_disconnected|err_network|err_name_not_resolved|err_connection|the internet connection appears to be offline|network connection was lost/i.test(
      matn
    )
  ) {
    return true
  }
  // postgrest-js tarmoq xatosini `{ message: 'TypeError: …', code: '' }`
  // ko'rinishida qaytaradi — yuqoridagi matn tekshiruvi uni ushlaydi.
  // Shlyuz (502/503/504) — server vaqtincha yetib bo'lmas
  if (x.status === 502 || x.status === 503 || x.status === 504) return true
  return false
}

/** Mijozda aniqlangan "server bilan aloqa yo'q" holati */
export class TarmoqXatosi extends Error {
  constructor(sabab = 'Server bilan aloqa yo‘q') {
    super(sabab)
    this.name = 'TarmoqXatosi'
  }
}

/** Qanchada bir server qayta tekshiriladi (ms) */
export const TEKSHIRUV_ORALIGI = 10_000

let tekshiruvchi: ReturnType<typeof setInterval> | null = null

/**
 * Serverga hozir yetib borsa bo'ladimi. Istalgan HTTP javob (hatto
 * 401) — "aloqa bor"; faqat javob umuman kelmasa — "yo'q".
 */
export async function serverYetibBoradimi(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const kalit = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || typeof fetch !== 'function') return true
  try {
    const nazorat = new AbortController()
    const vaqt = setTimeout(() => nazorat.abort(), 8_000)
    try {
      await fetch(`${url}/auth/v1/health`, {
        cache: 'no-store',
        headers: kalit ? { apikey: kalit } : undefined,
        signal: nazorat.signal,
      })
    } finally {
      clearTimeout(vaqt)
    }
    return true
  } catch {
    return false
  }
}

/**
 * Tarmoq xatosi bo'ldi: ilovani offlayn deb belgilaymiz va server
 * yana yetib boriladigan bo'lguncha tinch tekshirib turamiz.
 *
 * Qaytadan "onlayn" bo'lishning ikki yo'li bor: tizim o'zi xabar
 * beradi (Wi-Fi almashdi — `networkStatusChange` / `online` hodisasi)
 * yoki shu tekshiruv serverga yetib boradi. Ikkinchisi zarur: "Wi-Fi
 * bor-u internet yo'q" holatida tizim hech qachon xabar bermaydi.
 */
export function aloqaUzildi() {
  if (onlineManager.isOnline()) onlineManager.setOnline(false)
  if (tekshiruvchi || typeof window === 'undefined') return
  tekshiruvchi = setInterval(async () => {
    if (onlineManager.isOnline()) {
      toxtat()
      return
    }
    if (await serverYetibBoradimi()) {
      toxtat()
      onlineManager.setOnline(true)
    }
  }, TEKSHIRUV_ORALIGI)
}

function toxtat() {
  if (tekshiruvchi) clearInterval(tekshiruvchi)
  tekshiruvchi = null
}

/**
 * Navbatdagi (outbox) yozuvlar uchun `retry`.
 *
 * Tarmoq xatosi hech qachon "yakuniy" emas: ilova offlayn deb
 * belgilanadi va TanStack yozuvni to'xtatadi (isPaused) — u saqlanadi
 * va aloqa tiklanganda yana yuboriladi. Server haqiqatan rad etgan
 * bo'lsa (RLS, noto'g'ri ma'lumot) — odatdagidek 2 marta qayta urinib,
 * keyin xato.
 */
export function navbatRetry(urinish: number, xato: unknown): boolean {
  if (tarmoqXatosimi(xato)) {
    aloqaUzildi()
    return true
  }
  return urinish < 2
}

export function navbatRetryDelay(urinish: number, xato: unknown): number {
  // Tarmoq xatosida kutish shart emas: offlayn belgilangani uchun
  // yozuv darhol to'xtaydi va aloqa tiklanishini kutadi
  if (tarmoqXatosimi(xato)) return 0
  return Math.min(1000 * 2 ** urinish, 30_000)
}
