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
  /** Odam tushunadigan bir-ikki so'z: "Server", "Domen" */
  nom: string
  /** `lucide-react` belgisi nomi — sahifada rasm sifatida chiziladi */
  belgi: 'server' | 'globe' | 'cloud' | 'store'
}

export const XARAJATLAR: Xarajat[] = [
  { nom: 'Server', belgi: 'server' },
  { nom: 'Domen', belgi: 'globe' },
  { nom: 'Xosting', belgi: 'cloud' },
  { nom: 'Do‘konlar', belgi: 'store' },
]

/**
 * Oylik hissa — ataylab kichik summa: har kim "bu arzimagan pul"
 * deb ko'rib, bemalol to'lay olsin. Ehson so'ragandek emas, ilovaning
 * oddiy oylik narxi kabi ko'rinadi. Imkoni yo'qlar esa "bu oy bepul"
 * tugmasini bosib, to'lamasdan foydalanaveradi.
 */
export const OYLIK_HISSA = 4_900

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
 * bo'lsa ko'rinadi. Click ham shu yo'l bilan — o'zgaruvchilari
 * qo'shilishi bilan tugmasi chiqadi.
 */
export const ONLAYN_XAYRIYA_YOQILGAN = true
