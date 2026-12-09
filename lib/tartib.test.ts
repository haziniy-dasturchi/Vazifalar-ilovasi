import { describe, expect, it } from 'vitest'
import {
  NOMALUM_OXIRI,
  guruhIchidaKochir,
  keyingiTartib,
  kochir,
  kunTartibOzgarishlari,
  tartibOzgarishlari,
} from './tartib'
import { kunTartibi, qolTartibi } from './vazifa-yordam'
import type { Task } from '@/types/vazifalar'

const el = (id: string, sort_order = 0) => ({ id, sort_order })

describe('kochir', () => {
  it('pastga ko‘chiradi', () => {
    expect(kochir(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd'])
  })

  it('tepaga ko‘chiradi', () => {
    expect(kochir(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c'])
  })

  it('asl massivga tegmaydi', () => {
    const asl = ['a', 'b']
    kochir(asl, 0, 1)
    expect(asl).toEqual(['a', 'b'])
  })

  it('chegaradan tashqari indeks — o‘zgarishsiz', () => {
    expect(kochir(['a', 'b'], 0, 5)).toEqual(['a', 'b'])
    expect(kochir(['a', 'b'], -1, 1)).toEqual(['a', 'b'])
  })
})

describe('tartibOzgarishlari', () => {
  it('hech qachon surilmagan ro‘yxat (hammasi 0) — birinchisidan boshqa hammasi yoziladi', () => {
    const yangi = [el('b'), el('a'), el('c')]
    expect(tartibOzgarishlari(yangi)).toEqual([
      { id: 'a', sort_order: 1 },
      { id: 'c', sort_order: 2 },
    ])
  })

  it('zich ro‘yxatda faqat o‘rni o‘zgarganlar yuboriladi', () => {
    // a0 b1 c2 d3 — "d" ikkinchi o'ringa: a d b c
    const yangi = [el('a', 0), el('d', 3), el('b', 1), el('c', 2)]
    expect(tartibOzgarishlari(yangi)).toEqual([
      { id: 'd', sort_order: 1 },
      { id: 'b', sort_order: 2 },
      { id: 'c', sort_order: 3 },
    ])
  })

  it('o‘zgarish bo‘lmasa — bo‘sh', () => {
    expect(tartibOzgarishlari([el('a', 0), el('b', 1)])).toEqual([])
  })

  it('katta raqamlar (999, NOMALUM_OXIRI) ham zichlanadi', () => {
    expect(tartibOzgarishlari([el('a', 999), el('b', NOMALUM_OXIRI)])).toEqual([
      { id: 'a', sort_order: 0 },
      { id: 'b', sort_order: 1 },
    ])
  })
})

describe('guruhIchidaKochir', () => {
  it('guruh elementlari faqat o‘z o‘rinlari ichida almashadi', () => {
    // x guruhi: a, c, e — boshqalari: b, d
    const hammasi = [el('a'), el('b'), el('c'), el('d'), el('e')]
    const guruh = [el('e'), el('a'), el('c')]
    expect(guruhIchidaKochir(hammasi, guruh).map((x) => x.id)).toEqual([
      'e',
      'b',
      'a',
      'd',
      'c',
    ])
  })
})

describe('keyingiTartib', () => {
  it('tartiblanmagan ro‘yxat — 0 (muhimlik tartibi saqlanadi)', () => {
    expect(keyingiTartib([el('a'), el('b')])).toBe(0)
  })

  it('bo‘sh ro‘yxat — 0', () => {
    expect(keyingiTartib([])).toBe(0)
  })

  it('tartiblangan ro‘yxat — oxiriga', () => {
    expect(keyingiTartib([el('a', 0), el('b', 1), el('c', 2)])).toBe(3)
  })

  it('qardoshlar noma‘lum — oxiriga tushadigan katta son', () => {
    expect(keyingiTartib(undefined)).toBe(NOMALUM_OXIRI)
  })
})

describe('qolTartibi', () => {
  const v = (id: string, o: Partial<Task>): Task =>
    ({
      id,
      status: 'planned',
      sort_order: 0,
      priority: 4,
      created_at: '2026-11-01T00:00:00Z',
      ...o,
    }) as Task

  it('surilmagan ro‘yxat: avvalgidek muhimlik, keyin vaqt', () => {
    const r = qolTartibi([
      v('eski-p4', { created_at: '2026-11-01T00:00:00Z' }),
      v('p1', { priority: 1, created_at: '2026-11-03T00:00:00Z' }),
      v('yangi-p4', { created_at: '2026-11-02T00:00:00Z' }),
    ])
    expect(r.map((x) => x.id)).toEqual(['p1', 'eski-p4', 'yangi-p4'])
  })

  it('qo‘lda qo‘yilgan tartib muhimlikdan ustun', () => {
    const r = qolTartibi([
      v('p1', { priority: 1, sort_order: 1 }),
      v('p4', { priority: 4, sort_order: 0 }),
    ])
    expect(r.map((x) => x.id)).toEqual(['p4', 'p1'])
  })

  it('bajarilganlar baribir oxirida', () => {
    const r = qolTartibi([
      v('bajarilgan', { status: 'done', sort_order: 0 }),
      v('ochiq', { sort_order: 5 }),
    ])
    expect(r.map((x) => x.id)).toEqual(['ochiq', 'bajarilgan'])
  })
})

describe('kun tartibi (Bugun, Kelgusi...)', () => {
  const v = (id: string, o: Partial<Task> = {}): Task =>
    ({ id, status: 'planned', kun_tartibi: null, ...o }) as Task

  it('hech surilmagan — sahifaning o‘z tartibi (masalan vaqt) saqlanadi', () => {
    expect(kunTartibi([v('09:00'), v('12:00'), v('vaqtsiz')]).map((x) => x.id)).toEqual([
      '09:00',
      '12:00',
      'vaqtsiz',
    ])
  })

  it('qadalganlar o‘z o‘rnida, qolganlari vaqt tartibida atrofida', () => {
    const r = kunTartibi([
      v('09:00'),
      v('10:00'),
      v('12:00'),
      v('qadalgan', { kun_tartibi: 0 }),
    ])
    expect(r.map((x) => x.id)).toEqual(['qadalgan', '09:00', '10:00', '12:00'])
  })

  it('qadalgan o‘rni ro‘yxatdan katta bo‘lsa — oxirida', () => {
    const r = kunTartibi([v('09:00'), v('q', { kun_tartibi: 7 })])
    expect(r.map((x) => x.id)).toEqual(['09:00', 'q'])
  })

  it('bajarilganlar oxirida', () => {
    const r = kunTartibi([v('done', { status: 'done', kun_tartibi: 0 }), v('ochiq')])
    expect(r.map((x) => x.id)).toEqual(['ochiq', 'done'])
  })

  it('o‘zgarishlar: faqat surilgan va avval qadalganlar yoziladi', () => {
    expect(
      kunTartibOzgarishlari(
        [
          { id: 'a', kun_tartibi: null },
          { id: 'b', kun_tartibi: null },
          { id: 'c', kun_tartibi: 5 },
          { id: 'd', kun_tartibi: null },
        ],
        'b'
      )
    ).toEqual([
      { id: 'b', kun_tartibi: 1 },
      { id: 'c', kun_tartibi: 2 },
    ])
  })
})
