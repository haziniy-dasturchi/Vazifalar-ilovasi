/**
 * Oddiy matn ichidan havolalarni topish.
 *
 * Nega qo'lda, kutubxonasiz: bizga faqat ikki narsa kerak — matnni
 * bo'laklarga ajratish va xavfsiz manzilni qaytarish. Tayyor
 * kutubxonalar odatda HTML yasab beradi, bu esa `dangerouslySet…`
 * ni talab qiladi va XSS yo'lini ochadi. Bu yerda HTML umuman
 * yasalmaydi: React o'zi matnni ekranlaydi.
 */

/**
 * Protokolsiz yozilgan manzil ("didox.uz", "t.me/kanal") faqat shu
 * domen zonalari bilan taniladi. Har qanday "so'z.so'z" havola bo'lib
 * qolmasin: "hisobot.pdf", "v1.2", "5.3 soat" oddiy matn bo'lib qoladi.
 */
const ZONALAR =
  'uz|com|ru|org|net|io|me|app|dev|ai|co|info|edu|gov|kz|tj|kg|tm|tr|de|uk|us|eu|online|site|store|shop|tech|pro|biz|tv|gg|ly|link|xyz|page|cloud|academy|school|news|blog|today|live|world'

/**
 * `http(s)://…`, `www.…` yoki yalang'och domen (`didox.uz/yo'l`).
 *
 * Oxiridagi tinish belgilari ataylab havoladan tashqarida qoladi
 * ("sayt.uz/sahifa." dagi nuqta manzilning bir qismi emas).
 * Lookbehind ishlatilmagan: eski iOS Safari uni bilmaydi va butun
 * modul yuklanmay qolardi — oldingi belgi tsikl ichida tekshiriladi.
 */
const HAVOLA = new RegExp(
  String.raw`(https?:\/\/[^\s<]+|www\.[^\s<]+|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:` +
    ZONALAR +
    String.raw`)(?![a-z0-9-])(?:[/?#][^\s<]*)?)`,
  'gi'
)

/** Yalang'och domen oldida shu belgi bo'lsa — u email yoki boshqa so'zning bo'lagi */
const OLDINGI_TAQIQ = /[@\w./-]/

/** Havola oxiridan tushib qoladigan belgilar */
const OXIRGI_BELGILAR = /[.,;:!?)\]}'"»]+$/

export type MatnBolagi =
  | { tur: 'matn'; matn: string }
  | { tur: 'havola'; matn: string; manzil: string }

/**
 * Matnni oddiy bo'laklar va havolalarga ajratadi.
 * Havola topilmasa — bitta matn bo'lagi qaytadi.
 */
export function havolalarniAjrat(matn: string): MatnBolagi[] {
  const natija: MatnBolagi[] = []
  let oxirgi = 0

  for (const moslik of matn.matchAll(HAVOLA)) {
    const boshi = moslik.index ?? 0
    let topilgan = moslik[0]
    const protokolsiz = !/^(https?:\/\/|www\.)/i.test(topilgan)

    // "ali@mail.ru" dagi "mail.ru" havola emas
    if (protokolsiz && boshi > 0 && OLDINGI_TAQIQ.test(matn[boshi - 1])) continue

    // Oxiridagi tinish belgilarini havoladan chiqarib tashlaymiz
    const ortiqcha = topilgan.match(OXIRGI_BELGILAR)?.[0] ?? ''
    if (ortiqcha) topilgan = topilgan.slice(0, -ortiqcha.length)
    if (!topilgan) continue

    if (boshi > oxirgi) {
      natija.push({ tur: 'matn', matn: matn.slice(oxirgi, boshi) })
    }

    natija.push({
      tur: 'havola',
      matn: topilgan,
      // `www.` bilan boshlangan manzilga protokol qo'shiladi, aks
      // holda brauzer uni joriy sahifaga nisbatan yo'l deb o'qiydi
      // (yalang'och domen "didox.uz" ham)
      manzil: protokolsiz || /^www\./i.test(topilgan) ? `https://${topilgan}` : topilgan,
    })

    oxirgi = boshi + topilgan.length
  }

  if (oxirgi < matn.length) {
    natija.push({ tur: 'matn', matn: matn.slice(oxirgi) })
  }

  return natija
}
