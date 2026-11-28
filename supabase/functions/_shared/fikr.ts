/**
 * "Fikr va taklif" — Edge funksiyadan ajratilgan sof mantiq
 * (Deno ham, vitest ham ishlata oladi).
 */

export const FIKR_MAVZULARI = {
  taklif: '💡 Taklif',
  xato: '🐞 Xato',
  savol: '❓ Savol',
  boshqa: '💬 Boshqa',
} as const

export type FikrMavzusi = keyof typeof FIKR_MAVZULARI

export const FIKR_ENG_KAM = 3
export const FIKR_ENG_KOP = 2000
/** Bir odam bir soatda nechta fikr yubora oladi */
export const SOATLIK_CHEGARA = 5

export type Fikr = { mavzu: FikrMavzusi; matn: string; platforma: string }

/** So'rov tanasini tekshiradi: to'g'ri bo'lsa Fikr, aks holda xato matni */
export function fikrniTekshir(tana: unknown): Fikr | string {
  if (!tana || typeof tana !== 'object') return 'Noto‘g‘ri so‘rov'
  const t = tana as Record<string, unknown>
  const mavzu = t.mavzu
  if (typeof mavzu !== 'string' || !(mavzu in FIKR_MAVZULARI)) return 'Mavzu noto‘g‘ri'
  if (typeof t.matn !== 'string') return 'Matn yo‘q'
  const matn = t.matn.trim()
  if (matn.length < FIKR_ENG_KAM) return 'Matn juda qisqa'
  if (matn.length > FIKR_ENG_KOP) return 'Matn juda uzun'
  const platforma =
    typeof t.platforma === 'string' && ['web', 'android', 'ios'].includes(t.platforma)
      ? t.platforma
      : 'web'
  return { mavzu: mavzu as FikrMavzusi, matn, platforma }
}

/** Telegram HTML rejimi uchun */
export function htmlQochir(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** 28.11.2026, 20:51 — Toshkent vaqti (O'zbekistonda yozgi vaqt yo'q, doim +5) */
export function toshkentVaqti(sana: Date): string {
  const d = new Date(sana.getTime() + 5 * 3600_000)
  const ik = (n: number) => String(n).padStart(2, '0')
  return `${ik(d.getUTCDate())}.${ik(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}, ${ik(d.getUTCHours())}:${ik(d.getUTCMinutes())}`
}

const PLATFORMA_NOMI: Record<string, string> = {
  web: 'Sayt',
  android: 'Android',
  ios: 'iPhone',
}

export function telegramXabari(
  fikr: Fikr,
  kimdan: { ism: string | null; email: string | null },
  vaqt: Date
): string {
  const ism = kimdan.ism?.trim() || 'Ismsiz'
  const email = kimdan.email ? ` (${htmlQochir(kimdan.email)})` : ''
  return [
    `<b>${FIKR_MAVZULARI[fikr.mavzu]}</b>`,
    '',
    `👤 <b>Kimdan:</b> ${htmlQochir(ism)}${email}`,
    `🕒 <b>Qachon:</b> ${toshkentVaqti(vaqt)}`,
    `📱 <b>Qayerdan:</b> ${PLATFORMA_NOMI[fikr.platforma] ?? fikr.platforma}`,
    '',
    htmlQochir(fikr.matn),
  ].join('\n')
}
