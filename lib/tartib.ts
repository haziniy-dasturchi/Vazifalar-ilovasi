/**
 * Qo'lda tartiblash (surib joyini almashtirish) — sof mantiq.
 *
 * Vazifa, bo'lim (loyiha) va papkalarning hammasida `sort_order`
 * butun son ustuni bor. Surilganda ro'yxat 0, 1, 2 ... deb ZICH
 * qayta raqamlanadi va serverga faqat raqami O'ZGARGANLARI
 * yuboriladi.
 *
 * Nega 1024 qadam yoki kasr emas: tanishuv (`tanishuv-provayder`)
 * dars vazifalarini `sort_order` = dars tartibi orqali taniydi. Katta
 * raqamlar u yerda "noma'lum dars" bo'lib, darslar qaytadan
 * yaratilishiga olib kelardi. Zich raqamlar esa doim 0..n-1 oralig'ida
 * qoladi. Ro'yxatlar kichik (o'nlab), shuning uchun bir nechta qatorni
 * qayta yozish arzon.
 */

export type TartibOzgarishi = { id: string; sort_order: number }

/** Elementni `eski` o'rnidan `yangi` o'rniga ko'chiradi (asl massivga tegmaydi) */
export function kochir<T>(royxat: readonly T[], eski: number, yangi: number): T[] {
  const natija = [...royxat]
  if (eski < 0 || eski >= natija.length || yangi < 0 || yangi >= natija.length) {
    return natija
  }
  const [olingan] = natija.splice(eski, 1)
  natija.splice(yangi, 0, olingan)
  return natija
}

/** Yangi tartib bo'yicha 0..n-1 raqamlar — faqat o'zgarganlari */
export function tartibOzgarishlari(
  yangiTartib: readonly { id: string; sort_order: number }[]
): TartibOzgarishi[] {
  return yangiTartib.flatMap((el, i) =>
    el.sort_order === i ? [] : [{ id: el.id, sort_order: i }]
  )
}

/**
 * Bir guruh ichida surilganda butun ro'yxatning yangi tartibi.
 *
 * Loyihalar holat bo'yicha uch guruhda ko'rinadi, lekin `sort_order`
 * bitta umumiy ro'yxatda. Guruh elementlari egallagan o'rinlar
 * joyida qoladi, faqat ular ichida almashadi — boshqa guruhdagilarning
 * nisbiy tartibi buzilmaydi.
 */
export function guruhIchidaKochir<T extends { id: string }>(
  hammasi: readonly T[],
  guruhYangiTartibi: readonly T[]
): T[] {
  const guruhIdlari = new Set(guruhYangiTartibi.map((el) => el.id))
  let i = 0
  return hammasi.map((el) => (guruhIdlari.has(el.id) ? guruhYangiTartibi[i++] : el))
}

/**
 * Yangi qo'shilayotgan element uchun `sort_order`.
 *
 * - Ro'yxat hali qo'lda tartiblanmagan (hammasi 0) — 0 qaytadi va
 *   avvalgi tartib (muhimlik, keyin qo'shilgan vaqt) saqlanadi.
 * - Tartiblangan bo'lsa — eng oxiriga (Todoist'dagidek).
 * - Qardoshlar noma'lum (kesh yuklanmagan) — katta son: oxiriga tushadi,
 *   keyingi surishda baribir zich raqamlanadi.
 */
export const NOMALUM_OXIRI = 1_000_000

export function keyingiTartib(
  qardoshlar: readonly { sort_order: number }[] | undefined
): number {
  if (!qardoshlar) return NOMALUM_OXIRI
  if (!qardoshlar.some((q) => q.sort_order !== 0)) return 0
  return Math.max(...qardoshlar.map((q) => q.sort_order)) + 1
}

export type KunTartibOzgarishi = { id: string; kun_tartibi: number }

/**
 * "Aqlli" ro'yxatlar (Bugun, Kelgusi...) uchun: faqat SURILGAN vazifa
 * va avval qadalganlari (`kun_tartibi` bor) yangi o'rnini oladi.
 * Hali surilmaganlar NULL qoladi — ular vaqt bo'yicha oqishda davom
 * etadi (`kunTartibi`, `lib/vazifa-yordam.ts`).
 */
export function kunTartibOzgarishlari(
  yangiTartib: readonly { id: string; kun_tartibi: number | null }[],
  surilganId?: string
): KunTartibOzgarishi[] {
  return yangiTartib.flatMap((el, i) => {
    const qadalsin = el.id === surilganId || el.kun_tartibi !== null
    return qadalsin && el.kun_tartibi !== i ? [{ id: el.id, kun_tartibi: i }] : []
  })
}
