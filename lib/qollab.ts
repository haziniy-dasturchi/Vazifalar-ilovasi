/**
 * "Loyihani qo'llab-quvvatlash" sahifasidagi o'zgaruvchan ma'lumotlar.
 *
 * To'lov tizimlari (Payme/Click) sozlamasi bu yerda emas — muhit
 * o'zgaruvchilarida (`lib/xayriya.ts`, `.env.example`).
 *
 * Summalar ataylab yo'q: maqsad — odamga qanday xarajatlar borligini
 * tushuntirish, hisobot berish emas. Kurs va tariflar o'zgarganda
 * eskirib qoladigan raqamlarni kuzatib borish ham shart bo'lmaydi.
 */

export type Xarajat = {
  /** Odam tushunadigan nom: "Server", "Domen" */
  nom: string
  /** Bir necha so'zda — nima uchun kerak */
  izoh: string
}

export const XARAJATLAR: Xarajat[] = [
  { nom: 'Server', izoh: 'ma’lumotlaringiz saqlanadigan joy' },
  { nom: 'Domen', izoh: 'samarali-kun.uz manzili' },
  { nom: 'Xosting', izoh: 'sayt kecha-kunduz ishlashi uchun' },
  { nom: 'Play Market va App Store', izoh: 'ilovani do‘konlarga joylash' },
]

/**
 * VAQTINCHA: karta raqami orqali qo'llab-quvvatlash.
 *
 * Payme/Click merchant ulanguncha. Odam raqamni nusxalab, o'z bank
 * ilovasidan o'tkazadi. `raqam` bo'sh bo'lsa bo'lim ko'rinmaydi.
 *
 * TO'LDIRILSIN (o'zingiz, chatga yozmasdan):
 *   raqam: '9860 0000 0000 0000'   — 16 raqam, bo'sh joy ixtiyoriy
 *   egasi: 'AZIZBEK X.'            — kartadagi ism, odam to'g'ri
 *                                    kartaga o'tkazayotganini bilsin
 *
 * DIQQAT: bu raqam saytda hammaga ko'rinadi.
 */
export const KARTA: { raqam: string; egasi: string } = {
  raqam: '9860 1901 1281 9346',
  egasi: 'XOLDAROV AZIZBEK',
}

/**
 * Android/iOS ilovasi ichida to'lov usullari ko'rsatilsinmi.
 *
 * Sukut bo'yicha YO'Q: Google Play va App Store qoidalariga ko'ra
 * ilova ichida dasturchiga pul o'tkazish (xayriya/"tip") ularning
 * o'z to'lov tizimi orqali bo'lishi kerak, tashqi kartaga yoki
 * Payme'ga yo'naltirish ilovani do'kondan olib tashlashga sabab
 * bo'lishi mumkin. Ilovada xarajatlar va pulsiz yordam usullari
 * ko'rinadi, to'lov esa faqat saytda.
 */
export const ILOVADA_TOLOV_KORSATILSIN = false

/**
 * Payme/Click orqali onlayn xayriya bo'limi ko'rsatilsinmi.
 *
 * Payme kassasi 2026-yil 5-dekabrda ishga tushdi. Tizim tugmasi faqat
 * muhit o'zgaruvchisi (`NEXT_PUBLIC_PAYME_MERCHANT_ID`) sozlangan
 * bo'lsa ko'rinadi. Karta raqami bo'limi bunga bog'liq emas.
 */
export const ONLAYN_XAYRIYA_YOQILGAN = true
