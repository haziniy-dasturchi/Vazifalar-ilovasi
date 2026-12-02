import { describe, expect, it } from 'vitest'
import { xayriyaXabari } from './xayriya-xabari.ts'

const vaqt = new Date('2026-12-02T10:00:00Z')

describe('xayriyaXabari', () => {
  it('summa, ism, izoh va rozilik ko‘rinadi', () => {
    const m = xayriyaXabari(
      { summa_tiyin: 5_000_000, izoh: 'Ilova juda foydali', etirof: true, tizim: 'payme' },
      { ism: 'Ali', email: 'ali@misol.uz' },
      vaqt
    )
    expect(m).toContain('50 000 so‘m')
    expect(m).toContain('Ali (ali@misol.uz)')
    expect(m).toContain('Ilova juda foydali')
    expect(m).toContain('<b>rozi</b>')
    expect(m).toContain('02.12.2026, 15:00')
  })

  it('rozilik yo‘q bo‘lsa — aniq ogohlantiradi; izohsiz holat', () => {
    const m = xayriyaXabari(
      { summa_tiyin: 1_000_000, izoh: null, etirof: false, tizim: 'payme' },
      { ism: null, email: null },
      vaqt
    )
    expect(m).toContain('e‘lon qilmang')
    expect(m).toContain('Izoh qoldirilmagan')
    expect(m).toContain('Ismsiz')
  })

  it('HTML belgilarni qochiradi (Telegram HTML rejimi buzilmasin)', () => {
    const m = xayriyaXabari(
      { summa_tiyin: 100_000, izoh: '<b>salom</b> & rahmat', etirof: false, tizim: 'payme' },
      { ism: '<script>', email: null },
      vaqt
    )
    expect(m).toContain('&lt;b&gt;salom&lt;/b&gt; &amp; rahmat')
    expect(m).toContain('&lt;script&gt;')
  })
})
