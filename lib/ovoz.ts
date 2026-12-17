'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { OVOZ_FAYLLARI } from './ovoz-royxati'

/**
 * Tanishuvdagi o'zbekcha ovozli tushuntirish.
 *
 * Har bir kutib olish ekrani, dars va bo'lim maslahati uchun qisqa
 * audio (`public/ovoz/uz/<kalit>.mp3`). Odam matnni o'qishga
 * erinsa ham, ovozni eshitib tez tushunadi.
 *
 *  * Bir vaqtda faqat bitta ovoz: yangisi boshlansa, eskisi to'xtaydi.
 *  * Fayli yo'q kalit jim o'tadi (`ovoz-royxati.ts` — mavjud fayllar,
 *    `tools/ovoz-yarat.mjs` yangilaydi) — 404 so'rovlari bo'lmaydi.
 *  * Faqat o'zbek tilida. Ovozni o'chirish tanlovi shu qurilmada eslab
 *    qolinadi.
 *  * Brauzer avtomatik ijroni bloklasa (foydalanuvchi hali hech narsa
 *    bosmagan) — jim; 🔊 tugmasi bilan qayta eshitish mumkin.
 */

const OCHIQ_KALIT = 'samara.ovoz'
const tinglovchilar = new Set<() => void>()
let audio: HTMLAudioElement | null = null
let ijroEtilmoqda: string | null = null

function xabarBer() {
  for (const f of tinglovchilar) f()
}

export function ovozYoqilganmi(): boolean {
  try {
    return localStorage.getItem(OCHIQ_KALIT) !== '0'
  } catch {
    return true
  }
}

export function ovozniYoq(yoqilgan: boolean) {
  try {
    localStorage.setItem(OCHIQ_KALIT, yoqilgan ? '1' : '0')
  } catch {
    // saqlanmasa ham shu safar amal qiladi
  }
  if (!yoqilgan) ovozniToxtat()
  xabarBer()
}

export function ovozBormi(kalit: string | null | undefined): kalit is string {
  return Boolean(kalit && (OVOZ_FAYLLARI as readonly string[]).includes(kalit))
}

export function ovozniToxtat() {
  if (audio) {
    audio.pause()
    audio.currentTime = 0
  }
  if (ijroEtilmoqda) {
    ijroEtilmoqda = null
    xabarBer()
  }
}

/** `majburiy` — odam 🔊 ni o'zi bosgan (o'chirilgan bo'lsa ham ijro) */
export function ovozniIjro(kalit: string, majburiy = false) {
  if (!ovozBormi(kalit) || (!majburiy && !ovozYoqilganmi())) return
  if (typeof window === 'undefined') return
  if (!audio) {
    audio = new Audio()
    audio.preload = 'auto'
    audio.addEventListener('ended', () => {
      ijroEtilmoqda = null
      xabarBer()
    })
  }
  audio.pause()
  audio.src = `/ovoz/uz/${kalit}.mp3`
  ijroEtilmoqda = kalit
  xabarBer()
  audio.play().catch(() => {
    // Avtomatik ijro bloklandi yoki fayl yuklanmadi
    ijroEtilmoqda = null
    xabarBer()
  })
}

function obuna(f: () => void) {
  tinglovchilar.add(f)
  return () => {
    tinglovchilar.delete(f)
  }
}

/** Ovoz yoqilganmi va hozir qaysi kalit ijro etilmoqda */
export function useOvozHolati() {
  const yoqilgan = useSyncExternalStore(obuna, ovozYoqilganmi, () => true)
  const joriy = useSyncExternalStore(
    obuna,
    () => ijroEtilmoqda,
    () => null
  )
  return { yoqilgan, joriy }
}

/**
 * `kalit` o'zgarganda (yangi ekran/dars/maslahat) o'z-o'zidan ijro
 * etadi; komponent yopilganda yoki kalit almashganda to'xtatadi.
 * `til` o'zbekcha bo'lmasa — hech narsa.
 */
export function useOvoz(kalit: string | null | undefined, til: string) {
  useEffect(() => {
    if (til !== 'uz' || !kalit) return
    // Ekran chizilib, animatsiya boshlangach
    const vaqt = setTimeout(() => ovozniIjro(kalit), 350)
    return () => {
      clearTimeout(vaqt)
      if (ijroEtilmoqda === kalit) ovozniToxtat()
    }
  }, [kalit, til])
}
