/**
 * Admin statistikasi — sof mantiq (React'siz, vitest bilan sinaladi).
 *
 * Server `admin_statistika` RPC'si faqat yig'ma raqamlar qaytaradi;
 * bu yerda faqat ko'rsatish uchun shakl beriladi (foiz, CSV). Hech
 * qanday hisob-kitob brauzerda QAYTA bajarilmaydi.
 */

export const DAVRLAR = [7, 30, 90, null] as const
export type Davr = (typeof DAVRLAR)[number]

export type KunlikNuqta = { kun: string; yangi: number; faol: number }
export type RetentionNuqta = { kun: number; asos: number; qaytgan: number }

export type AdminStatistika = {
  yangilangan: string
  davr: { kunlar: number | null; boshi: string; oxiri: string }
  foydalanuvchilar: { jami: number; bugun: number; hafta: number; oy: number; davrda: number }
  faollik: { dau: number; wau: number; mau: number }
  vazifalar: { jami: number; bajarilgan: number }
  kunlik: KunlikNuqta[]
  retention: RetentionNuqta[]
  platformalar: Partial<Record<'web' | 'android' | 'ios' | 'nomalum', number>>
  tillar: Partial<Record<'uz' | 'en' | 'ru', number>>
}

export type AdminHolati = { admin: boolean; stats_loyiha_id: string | null }

/** Butun foiz; maxraj 0 bo'lsa — null ("ma'lumot yo'q", 0% emas) */
export function foiz(surat: number, maxraj: number): number | null {
  if (!maxraj) return null
  return Math.round((surat / maxraj) * 100)
}

/** Davr qiymatini URL/kesh kaliti uchun matnga */
export function davrKaliti(davr: Davr): string {
  return davr === null ? 'hammasi' : String(davr)
}

function csvKatak(qiymat: string | number | null): string {
  const s = qiymat === null ? '' : String(qiymat)
  return /[",\n;]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

/**
 * CSV — faqat yig'ma raqamlar (hech qanday foydalanuvchi ma'lumoti
 * yo'q, chunki server ularni umuman qaytarmaydi).
 *
 * Bo'limlar bitta faylda, bo'sh qator bilan ajratilgan: Excel ham,
 * Google Sheets ham shunday faylni muammosiz ochadi. Boshida BOM —
 * aks holda Excel o'zbekcha/ruscha harflarni buzadi.
 */
export function statistikaCsv(s: AdminStatistika, sarlavha: (k: string) => string): string {
  const qatorlar: (string | number | null)[][] = [
    [sarlavha('korsatkich'), sarlavha('qiymat')],
    ['davr_boshi', s.davr.boshi],
    ['davr_oxiri', s.davr.oxiri],
    ['foydalanuvchilar_jami', s.foydalanuvchilar.jami],
    ['yangi_bugun', s.foydalanuvchilar.bugun],
    ['yangi_shu_hafta', s.foydalanuvchilar.hafta],
    ['yangi_shu_oy', s.foydalanuvchilar.oy],
    ['yangi_davrda', s.foydalanuvchilar.davrda],
    ['dau', s.faollik.dau],
    ['wau', s.faollik.wau],
    ['mau', s.faollik.mau],
    ['vazifalar_jami', s.vazifalar.jami],
    ['vazifalar_bajarilgan', s.vazifalar.bajarilgan],
    ['bajarilgan_foiz', foiz(s.vazifalar.bajarilgan, s.vazifalar.jami)],
    [],
    ['kun', 'yangi_foydalanuvchilar', 'faol_foydalanuvchilar'],
    ...s.kunlik.map((k) => [k.kun, k.yangi, k.faol]),
    [],
    ['retention_kun', 'asos', 'qaytgan', 'foiz'],
    ...s.retention.map((r) => [r.kun, r.asos, r.qaytgan, foiz(r.qaytgan, r.asos)]),
    [],
    ['platforma', 'faol_foydalanuvchilar'],
    ...Object.entries(s.platformalar).map(([k, v]) => [k, v ?? 0]),
    [],
    ['til', 'foydalanuvchilar'],
    ...Object.entries(s.tillar).map(([k, v]) => [k, v ?? 0]),
  ]
  return '﻿' + qatorlar.map((q) => q.map(csvKatak).join(',')).join('\r\n') + '\r\n'
}
