'use client'

import { useSyncExternalStore } from 'react'
import { bugunISO } from './sana'

/**
 * G'alaba hissi — vazifa bajarilganda qisqa "pliq" tovushi va kichik
 * konfetti; bugungi hamma ish tugaganda — katta tabrik (kuniga bir marta).
 *
 * Tovush fayl emas, Web Audio bilan shu yerda yasaladi: yuklash yo'q,
 * oflayn ham ishlaydi, ilova hajmi oshmaydi.
 *
 * Katta tabrik faqat HALOL yutuqda chiqadi:
 *  * oxirgi ochiq ishni odam aynan hozir bajargan bo'lsa (sanasini
 *    surib "tozalagan" bo'lsa emas);
 *  * bugun birorta bugungi/kechikkan ish ertaga yoki keyinroqqa
 *    surilmagan bo'lsa (`bugunSurildi` belgisi).
 */

const TOVUSH_KALITI = 'samara:galaba-tovush'
const KORSATILDI_KALITI = 'samara:galaba-kun'
const SURILDI_KALITI = 'samara:galaba-surildi'

// ---------- Tovush yoqilganmi (shu qurilmada) ----------

const tinglovchilar = new Set<() => void>()

export function tovushYoqilganmi(): boolean {
  try {
    return localStorage.getItem(TOVUSH_KALITI) !== '0'
  } catch {
    return true
  }
}

export function tovushniYoq(yoqilgan: boolean) {
  try {
    localStorage.setItem(TOVUSH_KALITI, yoqilgan ? '1' : '0')
  } catch {
    // saqlanmasa ham shu safar amal qiladi
  }
  for (const f of tinglovchilar) f()
}

export function useGalabaTovushi(): boolean {
  return useSyncExternalStore(
    (f) => {
      tinglovchilar.add(f)
      return () => {
        tinglovchilar.delete(f)
      }
    },
    tovushYoqilganmi,
    () => true
  )
}

// ---------- Tovushlar (Web Audio) ----------

let kontekst: AudioContext | null = null

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null
  try {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    kontekst ??= new AC()
    if (kontekst.state === 'suspended') void kontekst.resume()
    return kontekst
  } catch {
    return null
  }
}

/** Bitta yumshoq "tomchi" — sinus, tez ko'tariladigan balandlik, qisqa so'nish */
function tomchi(ac: AudioContext, boshi: number, chastota: number, oxirgi: number, uzunlik: number, baland = 0.22) {
  const osc = ac.createOscillator()
  const g = ac.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(chastota, boshi)
  osc.frequency.exponentialRampToValueAtTime(oxirgi, boshi + uzunlik * 0.35)
  g.gain.setValueAtTime(0.0001, boshi)
  g.gain.exponentialRampToValueAtTime(baland, boshi + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, boshi + uzunlik)
  osc.connect(g).connect(ac.destination)
  osc.start(boshi)
  osc.stop(boshi + uzunlik + 0.02)
}

/** Vazifa bajarilganda — qisqa, quvnoq "pliq" */
export function pliq() {
  if (!tovushYoqilganmi()) return
  const ac = audio()
  if (!ac) return
  const t = ac.currentTime + 0.01
  tomchi(ac, t, 620, 1240, 0.16, 0.2)
  tomchi(ac, t + 0.07, 1480, 1760, 0.22, 0.12)
}

/** Bugungi maqsadga erishilganda — ko'tariluvchi akkord (Do-Mi-Sol-Do) */
export function galabaKuyi() {
  if (!tovushYoqilganmi()) return
  const ac = audio()
  if (!ac) return
  const t = ac.currentTime + 0.02
  ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    tomchi(ac, t + i * 0.11, f, f * 1.003, 0.5 + i * 0.1, 0.16)
  })
  tomchi(ac, t + 0.5, 2093, 2093, 0.6, 0.06)
}

// ---------- Hodisalar ----------

export type GalabaHodisasi =
  | { tur: 'bajarildi'; x: number; y: number }
  | { tur: 'kunTugadi' }

const hodisaTinglovchilari = new Set<(h: GalabaHodisasi) => void>()

export function galabaniTingla(f: (h: GalabaHodisasi) => void) {
  hodisaTinglovchilari.add(f)
  return () => {
    hodisaTinglovchilari.delete(f)
  }
}

let oxirgiBajarish = 0

/** Odam vazifani bajarilgan deb belgiladi — `x, y` konfetti joyi */
export function vazifaBajarildi(x: number, y: number) {
  oxirgiBajarish = Date.now()
  pliq()
  for (const f of hodisaTinglovchilari) f({ tur: 'bajarildi', x, y })
}

/** Oxirgi bir necha soniyada odam o'zi vazifa bajardimi */
export function yaqindaBajarildimi(): boolean {
  return Date.now() - oxirgiBajarish < 8000
}

// ---------- Kunlik tabrik ----------

function oqi(k: string): string | null {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
function yoz(k: string, v: string) {
  try {
    localStorage.setItem(k, v)
  } catch {
    // e'tiborsiz
  }
}

/** Bugungi yoki kechikkan ish keyingi kunga surildi — bugun tabrik yo'q */
export function bugunSurildi() {
  yoz(SURILDI_KALITI, bugunISO())
}

/** Tabrik shartlari bajarilsa — uni bugunga "ishlatilgan" deb belgilab, true */
export function kunlikTabrikMumkinmi(): boolean {
  const bugun = bugunISO()
  if (oqi(KORSATILDI_KALITI) === bugun) return false
  if (oqi(SURILDI_KALITI) === bugun) return false
  if (!yaqindaBajarildimi()) return false
  yoz(KORSATILDI_KALITI, bugun)
  return true
}

export function kunTugadi() {
  galabaKuyi()
  for (const f of hodisaTinglovchilari) f({ tur: 'kunTugadi' })
}
