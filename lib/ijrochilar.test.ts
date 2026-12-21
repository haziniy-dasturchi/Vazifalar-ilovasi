import { describe, expect, it } from 'vitest'
import {
  bajarganlar,
  hammasiBajardimi,
  holatniBelgila,
  ijrochilarRoyxati,
  ijrochilarUstuniBormi,
  kopIjrochilimi,
  menBajardimmi,
  ozQismimmi,
} from './ijrochilar'

const ikki = { masul_id: 'a', ijrochilar: ['a', 'b'], ijro_holati: { b: '2026-12-21T10:00:00Z' } }

describe('ijrochilar', () => {
  it('migratsiyasiz bazada mas‘uldan foydalanadi', () => {
    const eski = { masul_id: 'a' }
    expect(ijrochilarUstuniBormi(eski)).toBe(false)
    expect(ijrochilarRoyxati(eski)).toEqual(['a'])
    expect(kopIjrochilimi(eski)).toBe(false)
  })

  it('ikki ijrochi — har biri o‘z qismini belgilaydi', () => {
    expect(kopIjrochilimi(ikki)).toBe(true)
    expect(ozQismimmi(ikki, 'a')).toBe(true)
    expect(ozQismimmi(ikki, 'c')).toBe(false)
    expect(bajarganlar(ikki)).toEqual(['b'])
    expect(menBajardimmi(ikki, 'b')).toBe(true)
    expect(menBajardimmi(ikki, 'a')).toBe(false)
  })

  it('hammasi bajargandagina vazifa yopiladi', () => {
    const h = holatniBelgila(ikki.ijro_holati, 'a', true, 'x')
    expect(hammasiBajardimi(ikki.ijrochilar, ikki.ijro_holati)).toBe(false)
    expect(hammasiBajardimi(ikki.ijrochilar, h)).toBe(true)
    expect(hammasiBajardimi(ikki.ijrochilar, holatniBelgila(h, 'b', false, 'x'))).toBe(false)
    expect(hammasiBajardimi([], {})).toBe(false)
  })

  it('belgilash asl holatni o‘zgartirmaydi', () => {
    const asl = { a: '1' }
    holatniBelgila(asl, 'a', false, 'x')
    expect(asl).toEqual({ a: '1' })
  })
})
