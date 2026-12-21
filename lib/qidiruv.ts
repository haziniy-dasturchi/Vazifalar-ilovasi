/**
 * Global qidiruv — vazifalar, bo'limlar (loyihalar) va papkalar
 * bo'yicha. Sof mantiq: UI'siz, tarmoqsiz — shuning uchun internetsiz
 * ham (keshdagi ma'lumot bilan) ishlaydi va testlanadi.
 *
 * Moslik qoidasi: so'rovdagi HAR BIR so'z topilishi kerak (tartibi
 * muhim emas). O'zbekcha apostroflar (o‘ o' oʻ o`) va katta-kichik
 * harf farqi e'tiborga olinmaydi — odam qanday yozsa ham topiladi.
 */

export type QidiruvTuri = 'hammasi' | 'vazifa' | 'bolim' | 'papka'
export type HolatFiltri = 'faol' | 'bajarilgan' | 'hammasi'
export type MuddatFiltri = 'hammasi' | 'bugun' | 'kechikkan' | 'hafta' | 'sanasiz'

export type QidiruvFiltri = {
  tur: QidiruvTuri
  holat: HolatFiltri
  muddat: MuddatFiltri
  /** Bo'sh — hammasi; aks holda faqat shu muhimliklar (1 — eng yuqori) */
  muhimlik: number[]
  /** null — hamma papkalar */
  papkaId: string | null
}

export const BOSHLANGICH_FILTR: QidiruvFiltri = {
  tur: 'hammasi',
  holat: 'faol',
  muddat: 'hammasi',
  muhimlik: [],
  papkaId: null,
}

/** Filtr boshlang'ichdan farq qiladimi ("Tozalash" tugmasi uchun) */
export function filtrFaolmi(f: QidiruvFiltri): boolean {
  return (
    f.tur !== BOSHLANGICH_FILTR.tur ||
    f.holat !== BOSHLANGICH_FILTR.holat ||
    f.muddat !== BOSHLANGICH_FILTR.muddat ||
    f.muhimlik.length > 0 ||
    f.papkaId !== null
  )
}

// Faqat qidiruvga kerakli maydonlar — Task/Folder/Section'ning o'zi ham mos keladi
export type QVazifa = {
  id: string
  title: string
  description: string | null
  folder_id: string
  section_id: string | null
  parent_id: string | null
  status: string
  priority: number
  due_date: string | null
  deleted_at?: string | null
}
export type QPapka = { id: string; name: string; izoh?: string | null; is_archived?: boolean | null }
export type QBolim = { id: string; name: string; folder_id: string; izoh?: string | null }

export type Natija =
  | { tur: 'papka'; id: string; ball: number; papka: QPapka }
  | { tur: 'bolim'; id: string; ball: number; bolim: QBolim }
  | { tur: 'vazifa'; id: string; ball: number; vazifa: QVazifa }

/** Qidiruv uchun matnni bir xil ko'rinishga keltiradi */
export function normalla(matn: string): string {
  return matn
    .toLocaleLowerCase('uz')
    .replace(/[‘’ʻʼ`´']/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

function sozlar(sorov: string): string[] {
  return normalla(sorov).split(' ').filter(Boolean)
}

/**
 * Moslik bali: 0 — mos emas. Nomda topilgani izohdagidan, so'z
 * boshida topilgani o'rtasidagidan, nomning boshi esa hammasidan
 * yuqori turadi.
 */
export function mosBall(nom: string, izoh: string | null | undefined, sorovSozlari: string[]): number {
  if (sorovSozlari.length === 0) return 1
  const n = normalla(nom)
  const iz = izoh ? normalla(izoh) : ''
  let ball = 0
  for (const s of sorovSozlari) {
    const joy = n.indexOf(s)
    if (joy === 0) ball += 6
    else if (joy > 0) ball += n[joy - 1] === ' ' ? 4 : 2
    else if (iz.includes(s)) ball += 1
    else return 0
  }
  if (n === sorovSozlari.join(' ')) ball += 10
  return ball
}

/** `YYYY-MM-DD` sanaga `kun` qo'shadi (mahalliy vaqt, soat farqisiz) */
function kunQosh(iso: string, kun: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const s = new Date(y, m - 1, d + kun)
  const mm = String(s.getMonth() + 1).padStart(2, '0')
  const dd = String(s.getDate()).padStart(2, '0')
  return `${s.getFullYear()}-${mm}-${dd}`
}

export function muddatMos(v: QVazifa, muddat: MuddatFiltri, bugun: string): boolean {
  switch (muddat) {
    case 'hammasi':
      return true
    case 'sanasiz':
      return !v.due_date
    case 'bugun':
      return v.due_date === bugun
    case 'kechikkan':
      return Boolean(v.due_date && v.due_date < bugun && v.status !== 'done')
    case 'hafta':
      return Boolean(v.due_date && v.due_date >= bugun && v.due_date <= kunQosh(bugun, 6))
  }
}

export function vazifaFiltrgaMos(v: QVazifa, f: QidiruvFiltri, bugun: string): boolean {
  if (v.deleted_at) return false
  if (f.holat === 'faol' && v.status === 'done') return false
  if (f.holat === 'bajarilgan' && v.status !== 'done') return false
  if (f.papkaId && v.folder_id !== f.papkaId) return false
  if (f.muhimlik.length > 0 && !f.muhimlik.includes(v.priority)) return false
  return muddatMos(v, f.muddat, bugun)
}

/**
 * Vazifaga xos filtr (holatdan tashqari) tanlanganmi. Tanlangan
 * bo'lsa papka va bo'limlar ko'rsatilmaydi: "kechikkan" deb filtrlagan
 * odam papkalarni emas, ishlarni qidiryapti.
 */
function faqatVazifalarmi(f: QidiruvFiltri): boolean {
  return f.muddat !== 'hammasi' || f.muhimlik.length > 0
}

export const NATIJA_CHEGARASI = 60

/**
 * Asosiy qidiruv. So'rov bo'sh bo'lsa ham ishlaydi — u holda filtrga
 * mos hamma narsa (masalan "barcha kechikkan vazifalar") qaytadi.
 */
export function qidir(
  sorov: string,
  f: QidiruvFiltri,
  manba: { vazifalar: QVazifa[]; papkalar: QPapka[]; bolimlar: QBolim[] },
  bugun: string,
  chegara = NATIJA_CHEGARASI
): Natija[] {
  const s = sozlar(sorov)
  const natijalar: Natija[] = []
  const vazifaKerak = f.tur === 'hammasi' || f.tur === 'vazifa'
  const boshqasiKerak = !faqatVazifalarmi(f)

  if (boshqasiKerak && (f.tur === 'hammasi' || f.tur === 'papka')) {
    for (const p of manba.papkalar) {
      if (f.papkaId && p.id !== f.papkaId) continue
      if (f.holat === 'faol' && p.is_archived) continue
      const ball = mosBall(p.name, p.izoh, s)
      // Papka va bo'lim bir xil moslikda vazifadan yuqorida turadi —
      // ular kamroq va "joy" sifatida tezroq kerak bo'ladi
      if (ball > 0) natijalar.push({ tur: 'papka', id: p.id, ball: ball + 0.5, papka: p })
    }
  }

  if (boshqasiKerak && (f.tur === 'hammasi' || f.tur === 'bolim')) {
    for (const b of manba.bolimlar) {
      if (f.papkaId && b.folder_id !== f.papkaId) continue
      const ball = mosBall(b.name, b.izoh, s)
      if (ball > 0) natijalar.push({ tur: 'bolim', id: b.id, ball: ball + 0.3, bolim: b })
    }
  }

  if (vazifaKerak) {
    const korilgan = new Set<string>()
    for (const v of manba.vazifalar) {
      if (korilgan.has(v.id)) continue
      korilgan.add(v.id)
      if (!vazifaFiltrgaMos(v, f, bugun)) continue
      const ball = mosBall(v.title, v.description, s)
      if (ball > 0) natijalar.push({ tur: 'vazifa', id: v.id, ball, vazifa: v })
    }
  }

  natijalar.sort((a, b) => {
    if (b.ball !== a.ball) return b.ball - a.ball
    // Teng bo'lsa: bajarilmagan oldinda, keyin muddati yaqinrog'i
    if (a.tur === 'vazifa' && b.tur === 'vazifa') {
      const ad = a.vazifa.status === 'done' ? 1 : 0
      const bd = b.vazifa.status === 'done' ? 1 : 0
      if (ad !== bd) return ad - bd
      const as = a.vazifa.due_date ?? '9999'
      const bs = b.vazifa.due_date ?? '9999'
      if (as !== bs) return as < bs ? -1 : 1
    }
    return 0
  })
  return natijalar.slice(0, chegara)
}

/**
 * Nomdagi mos qismlarni ajratish (sariq belgi uchun). Normallash matn
 * uzunligini o'zgartirmagani uchun (faqat harf/apostrof almashadi,
 * bo'shliqlar esa siqiladi) — asl matn bo'yicha qidiramiz.
 */
export function belgilanganQismlar(matn: string, sorov: string): { matn: string; mos: boolean }[] {
  const s = sozlar(sorov)
  if (s.length === 0 || !matn) return [{ matn, mos: false }]
  const past = matn.toLocaleLowerCase('uz').replace(/[‘’ʻʼ`´']/g, "'")
  const belgi = new Array<boolean>(matn.length).fill(false)
  for (const soz of s) {
    let i = past.indexOf(soz)
    while (i !== -1) {
      for (let k = i; k < i + soz.length && k < belgi.length; k++) belgi[k] = true
      i = past.indexOf(soz, i + soz.length)
    }
  }
  const qismlar: { matn: string; mos: boolean }[] = []
  for (let i = 0; i < matn.length; i++) {
    const oxirgi = qismlar[qismlar.length - 1]
    if (oxirgi && oxirgi.mos === belgi[i]) oxirgi.matn += matn[i]
    else qismlar.push({ matn: matn[i], mos: belgi[i] })
  }
  return qismlar
}
