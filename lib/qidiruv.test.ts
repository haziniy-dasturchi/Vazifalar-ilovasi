import { describe, expect, it } from 'vitest'
import {
  BOSHLANGICH_FILTR,
  belgilanganQismlar,
  filtrFaolmi,
  mosBall,
  normalla,
  qidir,
  type QVazifa,
} from './qidiruv'

const BUGUN = '2026-12-21'

function v(id: string, title: string, q: Partial<QVazifa> = {}): QVazifa {
  return {
    id,
    title,
    description: null,
    folder_id: 'p1',
    section_id: null,
    parent_id: null,
    status: 'planned',
    priority: 4,
    due_date: null,
    ...q,
  }
}

const manba = {
  papkalar: [
    { id: 'p1', name: 'Ish' },
    { id: 'p2', name: 'Uy ishlari' },
    { id: 'p3', name: 'Eski loyiha', is_archived: true },
  ],
  bolimlar: [{ id: 'b1', name: 'Hisobotlar', folder_id: 'p1' }],
  vazifalar: [
    v('v1', 'Hisobot yozish', { due_date: '2026-12-20', priority: 1 }),
    v('v2', 'Non olish', { folder_id: 'p2', due_date: BUGUN }),
    v('v3', 'Oylik hisobot', { status: 'done', due_date: '2026-12-01' }),
    v('v4', 'Qo‘ng‘iroq qilish', { description: 'Mijozga hisobot haqida' }),
    v('v5', 'O‘chirilgan', { deleted_at: '2026-12-01T00:00:00Z' }),
  ],
}

describe('qidiruv: normallash', () => {
  it('apostroflar va registr birxillashadi', () => {
    expect(normalla('Qo‘ng‘iroq')).toBe(normalla("qo'ng'iroq"))
    expect(normalla('Oʻzbek  tili')).toBe("o'zbek tili")
  })

  it('har bir so‘z topilishi kerak, nom boshi yuqori', () => {
    expect(mosBall('Hisobot yozish', null, ['yozish', 'hisob'])).toBeGreaterThan(0)
    expect(mosBall('Hisobot yozish', null, ['yozish', 'non'])).toBe(0)
    expect(mosBall('Hisobot', null, ['hisob'])).toBeGreaterThan(mosBall('Oylik hisobot', null, ['hisob']))
    expect(mosBall('Qo‘ng‘iroq', 'mijozga', ['mijoz'])).toBe(1)
  })
})

describe('qidiruv: natijalar', () => {
  it('papka, bo‘lim va vazifalarni birga topadi, bajarilganni yashiradi', () => {
    const n = qidir('hisob', BOSHLANGICH_FILTR, manba, BUGUN)
    expect(n.map((x) => x.id)).toEqual(['b1', 'v1', 'v4'])
  })

  it('apostrof bilan yozilmasa ham topadi', () => {
    expect(qidir("qo'ng'iroq", BOSHLANGICH_FILTR, manba, BUGUN).map((x) => x.id)).toEqual(['v4'])
  })

  it('holat filtri: bajarilganlar', () => {
    const n = qidir('hisob', { ...BOSHLANGICH_FILTR, holat: 'bajarilgan', tur: 'vazifa' }, manba, BUGUN)
    expect(n.map((x) => x.id)).toEqual(['v3'])
  })

  it('muddat filtri bo‘sh so‘rov bilan ham ishlaydi va papkalarni chiqarmaydi', () => {
    expect(qidir('', { ...BOSHLANGICH_FILTR, muddat: 'kechikkan' }, manba, BUGUN).map((x) => x.id)).toEqual(['v1'])
    expect(qidir('', { ...BOSHLANGICH_FILTR, muddat: 'bugun' }, manba, BUGUN).map((x) => x.id)).toEqual(['v2'])
    expect(qidir('', { ...BOSHLANGICH_FILTR, muddat: 'sanasiz' }, manba, BUGUN).map((x) => x.id)).toEqual(['v4'])
  })

  it('muhimlik va papka filtri', () => {
    expect(qidir('', { ...BOSHLANGICH_FILTR, muhimlik: [1] }, manba, BUGUN).map((x) => x.id)).toEqual(['v1'])
    const n = qidir('', { ...BOSHLANGICH_FILTR, papkaId: 'p2' }, manba, BUGUN)
    expect(n.map((x) => x.id).sort()).toEqual(['p2', 'v2'])
  })

  it('arxivdagi papka faqat "hammasi" holatida chiqadi, o‘chirilgan vazifa hech qachon', () => {
    expect(qidir('eski', BOSHLANGICH_FILTR, manba, BUGUN)).toHaveLength(0)
    expect(qidir('eski', { ...BOSHLANGICH_FILTR, holat: 'hammasi' }, manba, BUGUN)).toHaveLength(1)
    expect(qidir('o‘chirilgan', { ...BOSHLANGICH_FILTR, holat: 'hammasi' }, manba, BUGUN)).toHaveLength(0)
  })

  it('filtr faolligi', () => {
    expect(filtrFaolmi(BOSHLANGICH_FILTR)).toBe(false)
    expect(filtrFaolmi({ ...BOSHLANGICH_FILTR, muhimlik: [2] })).toBe(true)
  })
})

describe('qidiruv: belgilash', () => {
  it('mos qismlarni ajratadi', () => {
    expect(belgilanganQismlar('Oylik hisobot', 'hisob')).toEqual([
      { matn: 'Oylik ', mos: false },
      { matn: 'hisob', mos: true },
      { matn: 'ot', mos: false },
    ])
  })
})
