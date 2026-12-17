import { describe, expect, it } from 'vitest'
import { davomiylikQismlari, ishSoniyalari, taymerMatni } from './ish-vaqti'

describe('ish vaqti', () => {
  const bosh = '2026-12-17T10:00:00.000Z'
  const hozir = Date.parse('2026-12-17T10:05:30.000Z')

  it('jarayonda: jamg‘arma + joriy davr', () => {
    expect(ishSoniyalari(60, bosh, true, hozir)).toBe(60 + 330)
  })
  it('jarayonda emas: faqat jamg‘arma', () => {
    expect(ishSoniyalari(60, bosh, false, hozir)).toBe(60)
  })
  it('kelajakdagi boshlanish manfiy vaqt bermaydi', () => {
    expect(ishSoniyalari(0, '2026-12-17T11:00:00Z', true, hozir)).toBe(0)
  })
  it('taymer matni', () => {
    expect(taymerMatni(7)).toBe('0:07')
    expect(taymerMatni(765)).toBe('12:45')
    expect(taymerMatni(3909)).toBe('1:05:09')
  })
  it('davomiylik: kamida 1 daqiqa', () => {
    expect(davomiylikQismlari(10)).toEqual({ soat: 0, daqiqa: 1 })
    expect(davomiylikQismlari(4800)).toEqual({ soat: 1, daqiqa: 20 })
  })
})
