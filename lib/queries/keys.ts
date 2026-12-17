/** React Query kalitlari — bir joyda turgani invalidatsiyani soddalashtiradi */
export const kalit = {
  /** Sessiyadan olinadigan foydalanuvchi (ism, email, Google avatari) */
  profil: ['profil'] as const,
  /** `profiles` jadvalidagi sozlamalar qatori */
  sozlamalar: ['profil', 'sozlamalar'] as const,
  papkalar: ['papkalar'] as const,
  /** Joriy ta'rif (Oddiy kun / Samarali kun) */
  tarif: ['tarif'] as const,
  /** Barcha bo'lim so'rovlari shu prefiks bilan boshlanadi */
  bolimlarPrefiks: ['bolimlar'] as const,
  bolimlar: (papkaId: string) => ['bolimlar', 'papka', papkaId] as const,
  /** Barcha papkalardagi bo'limlar — vazifa qatorida loyihani ko'rsatish uchun */
  barchaBolimlar: ['bolimlar', 'barchasi'] as const,
  /** Papka/loyiha ulashishlari (men egasi yoki a'zosi) */
  ulashishlar: ['ulashishlar'] as const,
  /** Email maydonidagi tavsiyalar (avval taklif qilinganlar) */
  ulashishTavsiyalari: ['ulashishlar', 'tavsiyalar'] as const,
  /** Menga ulashilgan loyihalar — `bolimlar` prefiksi ostida (birga yangilanadi) */
  ulashilganBolimlar: ['bolimlar', 'ulashilgan'] as const,
  /** Menga ulashilgan loyihalardagi vazifalar — `vazifalar` prefiksi ostida */
  ulashilganVazifalar: ['vazifalar', 'ulashilgan'] as const,
  /** Barcha vazifa ro'yxatlari shu prefiks bilan boshlanadi */
  vazifalar: ['vazifalar'] as const,
  papkaVazifalari: (papkaId: string) => ['vazifalar', 'papka', papkaId] as const,
  bugungi: () => ['vazifalar', 'bugun'] as const,
  jarayondagi: () => ['vazifalar', 'jarayonda'] as const,
  kelgusi: () => ['vazifalar', 'kelgusi'] as const,
  ertangi: () => ['vazifalar', 'ertangi'] as const,
  /** Barcha kichik vazifalar (har qanday sahifadagi qatorda ko'rsatish uchun) */
  subtasklar: () => ['vazifalar', 'subtasklar'] as const,
  /** Barcha topshiriq so'rovlari shu prefiks bilan boshlanadi */
  topshiriqlarPrefiks: ['topshiriqlar'] as const,
  kelganTopshiriqlar: () => ['topshiriqlar', 'kelgan'] as const,
  yuborilganTopshiriqlar: () => ['topshiriqlar', 'yuborilgan'] as const,
  /**
   * Karta uchun: qarshi tomon ismi va ish jarayoni.
   *
   * `v2` ataylab: avvalgi versiya keshga `Map` yozardi va u
   * JSON'da bo'sh `{}` bo'lib saqlanib qolgan. Kalit o'zgarsa,
   * eski (buzuq) yozuv umuman o'qilmaydi va qurilmalar o'zidan
   * o'ziga tuzaladi -- foydalanuvchi hech narsa qilmaydi.
   */
  topshiriqTafsilotlari: () => ['topshiriqlar', 'tafsilotlar', 'v2'] as const,
  /** Kim menga yoza oladi: ruxsat va bloklar */
  topshiriqRuxsatlari: () => ['topshiriqlar', 'ruxsatlar'] as const,
  topshiriqKontaktlari: () => ['topshiriqlar', 'kontaktlar'] as const,
  hisobot: (boshlanish: string, tugash: string) =>
    ['vazifalar', 'hisobot', boshlanish, tugash] as const,
  foizJurnali: (boshlanish: string, tugash: string) =>
    ['vazifalar', 'foiz-jurnali', boshlanish, tugash] as const,
  /** Admin: chaqiruvchi admin-mi + statistika loyihasi ID'si */
  adminHolati: ['admin', 'holat'] as const,
  adminStatistika: (davr: string) => ['admin', 'statistika', davr] as const,
}
