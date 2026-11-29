import { describe, expect, it } from 'vitest'
import {
  BOB1,
  DARSLAR,
  birlashtir,
  davomEttirsaBoladi,
  kutibOlishKerak,
  panelFaol,
  type TanishuvHolati,
} from './tanishuv'

/** Boshlangan, yarmida turgan tanishuv */
const boshlangan: TanishuvHolati = {
  v: 2,
  kutibOlindi: true,
  papkaId: 'papka-1',
  bajarilgan: ['yangi', 'loyiha', 'topshiriq'],
}

describe('tanishuv: kim uchun o‘z-o‘zidan chiqadi', () => {
  it('yangi foydalanuvchiga kutib olish chiqadi', () => {
    expect(kutibOlishKerak(null)).toBe(true)
    expect(kutibOlishKerak({ v: 2 })).toBe(true)
  })

  it('eski foydalanuvchiga kutib olish chiqmaydi', () => {
    expect(kutibOlishKerak({ v: 1, eski: true })).toBe(false)
  })

  it('yangi foydalanuvchining boshlangan mashqi paneli ko‘rinadi', () => {
    expect(panelFaol(boshlangan)).toBe(true)
  })

  it('eski foydalanuvchida boshlangan mashq ham o‘z-o‘zidan ko‘rinmaydi (Haziniy holati)', () => {
    expect(panelFaol({ ...boshlangan, eski: true })).toBe(false)
    expect(davomEttirsaBoladi({ ...boshlangan, eski: true })).toBe(true)
  })

  it('eski foydalanuvchi Yo‘riqnomadan o‘zi bossa — ko‘rinadi', () => {
    expect(panelFaol({ ...boshlangan, eski: true, qolda: true })).toBe(true)
    expect(kutibOlishKerak({ v: 2, eski: true, qolda: true })).toBe(true)
  })

  it('× bilan yashirilgan panel ko‘rinmaydi, lekin davom ettirsa bo‘ladi', () => {
    const yashirilgan = { ...boshlangan, yopilgan: true }
    expect(panelFaol(yashirilgan)).toBe(false)
    expect(davomEttirsaBoladi(yashirilgan)).toBe(true)
  })

  it('1-bobni tugatgan odamga yangi darslar qo‘shilsa panel o‘zi ochilmaydi', () => {
    const tugatgan: TanishuvHolati = {
      ...boshlangan,
      bajarilgan: [...BOB1],
      tugadi: true,
      tugadiSoni: BOB1.length,
    }
    expect(panelFaol(tugatgan)).toBe(false)
    expect(davomEttirsaBoladi(tugatgan)).toBe(true)
    // Yo'riqnomadan "Davom ettirish" bosilsa — ochiladi
    expect(panelFaol({ ...tugatgan, qolda: true })).toBe(true)
  })

  it('hamma darslarni tugatganga hech narsa ko‘rinmaydi', () => {
    const toliq: TanishuvHolati = {
      ...boshlangan,
      bajarilgan: [...DARSLAR],
      tugadi: true,
      tugadiSoni: DARSLAR.length,
      qolda: false,
    }
    expect(panelFaol(toliq)).toBe(false)
    expect(davomEttirsaBoladi(toliq)).toBe(false)
  })
})

describe('tanishuv: qurilma va hisob nusxalarini birlashtirish', () => {
  it('qurilmadagi "qolda" tanlovi ustun', () => {
    expect(birlashtir({ qolda: false }, { qolda: true })?.qolda).toBe(false)
    expect(birlashtir({}, { qolda: true })?.qolda).toBe(true)
  })
})
