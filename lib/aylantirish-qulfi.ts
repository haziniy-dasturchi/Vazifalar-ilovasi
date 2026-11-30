/**
 * Orqa fon sahifasini aylantirishni qotirish — HISOBLAGICH bilan.
 *
 * Nega oddiy "oldingisini saqlab, keyin tiklash" emas: ikki oyna
 * ustma-ust ochilganda (masalan, vazifa oynasi + tasdiq) va ular
 * ochilgan tartibning TESKARISIDA emas, boshqacha yopilganda,
 * ikkinchi oyna "oldingi qiymat" sifatida `hidden` ni eslab qolib,
 * oxirida aynan shuni qaytarardi. Natija: barcha oynalar yopilgan,
 * lekin `body` abadiy `overflow: hidden` — sahifa barmoq bilan
 * surilmaydi, tugmalar esa ishlayveradi. Sinovda telefonda aynan
 * shu "qotib qolish" kuzatildi.
 *
 * Hisoblagich bilan esa tartib ahamiyatsiz: oxirgi qulf ochilganda
 * `overflow` har doim butunlay tozalanadi.
 */
let qulflar = 0

export function aylantirishniQulfla(): () => void {
  qulflar += 1
  document.body.style.overflow = 'hidden'

  let ochildi = false
  return () => {
    // Bir xil tozalash ikki marta chaqirilsa hisob buzilmasin
    if (ochildi) return
    ochildi = true
    qulflar = Math.max(0, qulflar - 1)
    if (qulflar === 0) document.body.style.overflow = ''
  }
}

/**
 * Xavfsizlik tarmog'i: hech bir oyna ochiq bo'lmasa, qolib ketgan
 * qulfni olib tashlaydi (sahifa almashganda chaqiriladi).
 */
export function qolibKetganQulfniTozala() {
  if (qulflar === 0 && document.body.style.overflow === 'hidden') {
    document.body.style.overflow = ''
  }
}
