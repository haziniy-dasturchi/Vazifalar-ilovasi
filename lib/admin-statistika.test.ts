import { describe, expect, it } from 'vitest'
import { davrKaliti, foiz, statistikaCsv, type AdminStatistika } from './admin-statistika'

const namuna: AdminStatistika = {
  yangilangan: '2026-11-28T10:00:00Z',
  davr: { kunlar: 7, boshi: '2026-11-22', oxiri: '2026-11-28' },
  foydalanuvchilar: { jami: 120, bugun: 2, hafta: 9, oy: 30, davrda: 11 },
  faollik: { dau: 14, wau: 40, mau: 77 },
  vazifalar: { jami: 1000, bajarilgan: 333 },
  kunlik: [
    { kun: '2026-11-27', yangi: 1, faol: 10 },
    { kun: '2026-11-28', yangi: 2, faol: 14 },
  ],
  retention: [
    { kun: 1, asos: 10, qaytgan: 4 },
    { kun: 30, asos: 0, qaytgan: 0 },
  ],
  platformalar: { web: 30, android: 12 },
  tillar: { uz: 100, en: 15, ru: 5 },
}

describe('foiz', () => {
  it('yaxlitlaydi', () => expect(foiz(1, 3)).toBe(33))
  it('maxraj 0 — null (0% emas)', () => expect(foiz(0, 0)).toBeNull())
})

describe('davrKaliti', () => {
  it('null — hammasi', () => expect(davrKaliti(null)).toBe('hammasi'))
  it('son — matn', () => expect(davrKaliti(30)).toBe('30'))
})

describe('statistikaCsv', () => {
  const csv = statistikaCsv(namuna, (k) => k)
  const qatorlar = csv.replace(/^﻿/, '').trim().split('\r\n')

  it('BOM bilan boshlanadi (Excel uchun)', () => expect(csv.startsWith('﻿')).toBe(true))
  it('KPI qatorlari', () => {
    expect(qatorlar).toContain('foydalanuvchilar_jami,120')
    expect(qatorlar).toContain('dau,14')
    expect(qatorlar).toContain('bajarilgan_foiz,33')
  })
  it('kunlik qatorlar', () => expect(qatorlar).toContain('2026-11-28,2,14'))
  it('retention: asos 0 bo\'lsa foiz bo\'sh', () => {
    expect(qatorlar).toContain('1,10,4,40')
    expect(qatorlar).toContain('30,0,0,')
  })
  it('vergulli sarlavha qo\'shtirnoqqa olinadi', () => {
    const c = statistikaCsv(namuna, (k) => (k === 'qiymat' ? 'a,b' : k))
    expect(c).toContain('"a,b"')
  })
})
