/**
 * Vazifa "Jarayonda" bo'lgan vaqt.
 *
 * Bazada ikki maydon bor (`20261217120000_ish_vaqti.sql`):
 *   * `spent_seconds` — oldingi davrlarda jamlangan soniyalar
 *     (vazifa jarayondan chiqqanda trigger qo'shib boradi);
 *   * `started_at` — vazifa hozir jarayonda bo'lsa, shu davr boshi.
 *
 * Jami = jamg'arma + (jarayonda bo'lsa: hozir - boshlangan payt).
 */
export function ishSoniyalari(
  jamgarma: number | null | undefined,
  boshlangan: string | null | undefined,
  jarayonda: boolean,
  hozir: number = Date.now()
): number {
  let jami = Math.max(0, jamgarma ?? 0)
  if (jarayonda && boshlangan) {
    const bosh = Date.parse(boshlangan)
    if (!Number.isNaN(bosh)) jami += Math.max(0, Math.floor((hozir - bosh) / 1000))
  }
  return jami
}

/** Taymer ko'rinishi: "4:07", "12:45", "1:05:09" */
export function taymerMatni(soniya: number): string {
  const s = Math.max(0, Math.floor(soniya))
  const soat = Math.floor(s / 3600)
  const daq = Math.floor((s % 3600) / 60)
  const son = s % 60
  const ikki = (n: number) => String(n).padStart(2, '0')
  return soat > 0 ? `${soat}:${ikki(daq)}:${ikki(son)}` : `${daq}:${ikki(son)}`
}

/**
 * Hisobot uchun qisqa davomiylik: "45 daq", "1 soat 20 daq".
 * Bir daqiqadan kam ish ham "1 daq" ko'rinadi — nol emas.
 */
export function davomiylikQismlari(soniya: number): { soat: number; daqiqa: number } {
  const daqJami = Math.max(1, Math.round(soniya / 60))
  return { soat: Math.floor(daqJami / 60), daqiqa: daqJami % 60 }
}
