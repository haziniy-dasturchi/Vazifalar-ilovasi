import { describe, expect, it } from 'vitest'
import { fikrniTekshir, telegramXabari, toshkentVaqti } from './fikr'

describe('fikrniTekshir', () => {
  it('to‘g‘ri fikrni qabul qiladi va bo‘sh joylarni kesadi', () => {
    expect(fikrniTekshir({ mavzu: 'taklif', matn: '  Zo‘r ilova  ', platforma: 'android' })).toEqual({
      mavzu: 'taklif',
      matn: 'Zo‘r ilova',
      platforma: 'android',
    })
  })
  it('noma’lum platforma — web', () => {
    expect(fikrniTekshir({ mavzu: 'xato', matn: 'abc', platforma: 'x' })).toMatchObject({ platforma: 'web' })
  })
  it('xatolarni qaytaradi', () => {
    expect(fikrniTekshir(null)).toBeTypeOf('string')
    expect(fikrniTekshir({ mavzu: 'reklama', matn: 'abcd' })).toBe('Mavzu noto‘g‘ri')
    expect(fikrniTekshir({ mavzu: 'xato', matn: ' a ' })).toBe('Matn juda qisqa')
    expect(fikrniTekshir({ mavzu: 'xato', matn: 'a'.repeat(2001) })).toBe('Matn juda uzun')
  })
})

describe('telegramXabari', () => {
  it('Toshkent vaqti +5', () => {
    expect(toshkentVaqti(new Date('2026-11-28T15:51:00Z'))).toBe('28.11.2026, 20:51')
  })
  it('kimdan, qachon, nima haqida va HTML qochiriladi', () => {
    const x = telegramXabari(
      { mavzu: 'xato', matn: '<script> & bug', platforma: 'web' },
      { ism: 'Ali', email: 'ali@x.uz' },
      new Date('2026-11-28T15:51:00Z')
    )
    expect(x).toContain('🐞 Xato')
    expect(x).toContain('Ali (ali@x.uz)')
    expect(x).toContain('28.11.2026, 20:51')
    expect(x).toContain('Sayt')
    expect(x).toContain('&lt;script&gt; &amp; bug')
  })
  it('ismsiz foydalanuvchi', () => {
    expect(telegramXabari({ mavzu: 'savol', matn: 'abc', platforma: 'ios' }, { ism: null, email: null }, new Date())).toContain('Ismsiz')
  })
})
