import type { MatnKaliti } from '@/lib/i18n'

/**
 * Bo'limlar bo'ylab ovozli tur — yangi foydalanuvchiga ilovaning har
 * bir bo'limini navbatma-navbat yoritib, ovoz bilan tushuntiradi.
 *
 * `nishon` — sahifadagi `data-tur="..."` belgisi (yon panel, pastki
 * menyu va h.k.). Bir nechta element bo'lsa (kompyuter + telefon),
 * ko'rinib turgani tanlanadi; hech biri ko'rinmasa, karta ekran
 * o'rtasida chiqadi.
 *
 * `ovoz` — `lib/ovoz-matnlari.json` dagi kalit (o'zbekcha audio
 * `public/ovoz/uz/<ovoz>.mp3`). Fayl hali yo'q bo'lsa tur jim ishlaydi.
 */
export type TurQadami = {
  ovoz: string
  nishon?: string
  sarlavha: MatnKaliti
  matn: MatnKaliti
}

export const TUR_QADAMLARI: TurQadami[] = [
  { ovoz: 'tur-salom', sarlavha: 'tur.salom.s', matn: 'tur.salom.m' },
  { ovoz: 'tur-bugun', nishon: '/bugun', sarlavha: 'tur.bugun.s', matn: 'tur.bugun.m' },
  { ovoz: 'tur-jarayonda', nishon: '/jarayonda', sarlavha: 'tur.jarayonda.s', matn: 'tur.jarayonda.m' },
  { ovoz: 'tur-kelgusi', nishon: '/kelgusi', sarlavha: 'tur.kelgusi.s', matn: 'tur.kelgusi.m' },
  { ovoz: 'tur-korish', nishon: '/korish', sarlavha: 'tur.korish.s', matn: 'tur.korish.m' },
  { ovoz: 'tur-topshiriqlar', nishon: '/topshiriqlar', sarlavha: 'tur.topshiriqlar.s', matn: 'tur.topshiriqlar.m' },
  { ovoz: 'tur-loyihalar', nishon: 'loyihalar', sarlavha: 'tur.loyihalar.s', matn: 'tur.loyihalar.m' },
  { ovoz: 'tur-papkalar', nishon: 'papkalar', sarlavha: 'tur.papkalar.s', matn: 'tur.papkalar.m' },
  { ovoz: 'tur-qoshish', nishon: 'qoshish', sarlavha: 'tur.qoshish.s', matn: 'tur.qoshish.m' },
  { ovoz: 'tur-profil', nishon: 'profil', sarlavha: 'tur.profil.s', matn: 'tur.profil.m' },
  { ovoz: 'tur-yakun', sarlavha: 'tur.yakun.s', matn: 'tur.yakun.m' },
]

/** Sahifadagi ko'rinib turgan nishon elementi (yo'q bo'lsa — null) */
export function nishonniTop(nishon: string | undefined): HTMLElement | null {
  if (!nishon || typeof document === 'undefined') return null
  const elementlar = document.querySelectorAll<HTMLElement>(`[data-tur="${CSS.escape(nishon)}"]`)
  for (const el of elementlar) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) return el
  }
  return null
}
