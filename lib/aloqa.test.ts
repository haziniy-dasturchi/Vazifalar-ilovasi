import { afterEach, describe, expect, it } from 'vitest'
import { onlineManager } from '@tanstack/react-query'
import {
  TarmoqXatosi,
  navbatRetry,
  navbatRetryDelay,
  tarmoqXatosimi,
} from './aloqa'

afterEach(() => onlineManager.setOnline(true))

describe('aloqa: tarmoq xatosini ajratish', () => {
  it('fetch yiqilishi — tarmoq xatosi', () => {
    expect(tarmoqXatosimi(new TypeError('Failed to fetch'))).toBe(true)
    expect(tarmoqXatosimi(new TypeError('Load failed'))).toBe(true)
    expect(tarmoqXatosimi(new TypeError('NetworkError when attempting to fetch resource.'))).toBe(true)
  })

  it('postgrest va auth shaklidagi tarmoq xatolari', () => {
    expect(tarmoqXatosimi({ message: 'TypeError: Failed to fetch', code: '' })).toBe(true)
    expect(tarmoqXatosimi({ name: 'AuthRetryableFetchError', message: '' })).toBe(true)
    expect(tarmoqXatosimi(new TarmoqXatosi())).toBe(true)
    expect(tarmoqXatosimi({ status: 503, message: 'x' })).toBe(true)
  })

  it('server rad etgani — tarmoq xatosi emas', () => {
    expect(tarmoqXatosimi({ code: '42501', message: 'new row violates row-level security policy' })).toBe(false)
    expect(tarmoqXatosimi({ code: 'P0001', message: 'faqat planned' })).toBe(false)
    expect(tarmoqXatosimi(new Error('Sessiya topilmadi'))).toBe(false)
    expect(tarmoqXatosimi(null)).toBe(false)
  })
})

describe('aloqa: navbat retry', () => {
  it('tarmoq xatosida yozuv tashlanmaydi va ilova offlayn bo‘ladi', () => {
    expect(navbatRetry(10, new TypeError('Failed to fetch'))).toBe(true)
    expect(onlineManager.isOnline()).toBe(false)
    expect(navbatRetryDelay(3, new TypeError('Failed to fetch'))).toBe(0)
  })

  it('server xatosida 2 marta urinib, keyin to‘xtaydi', () => {
    const xato = { code: '42501', message: 'rls' }
    expect(navbatRetry(0, xato)).toBe(true)
    expect(navbatRetry(1, xato)).toBe(true)
    expect(navbatRetry(2, xato)).toBe(false)
    expect(onlineManager.isOnline()).toBe(true)
  })
})
