'use client'

import { useSyncExternalStore } from 'react'

/**
 * Vazifani boshqa vazifa ICHIGA (yoki undan tashqariga) surish.
 *
 * Muammo: har bir kichik vazifalar ro'yxati o'z DndContext'ida —
 * dnd-kit kontekstlari bir-birining elementlarini "ko'rmaydi". Shuning
 * uchun bu qism dnd-kit'dan mustaqil: surish boshlanganda ko'rsatkich
 * (sichqoncha/barmoq) kuzatiladi va DOM'dan uning ostidagi vazifa
 * kartasi (`data-vazifa-id`) topiladi. Bu sahifadagi ISTALGAN
 * darajadagi vazifaga ishlaydi: asosiy vazifa, kichik vazifa, boshqa
 * vazifaning kichik vazifasi...
 *
 * Imo-ishora (Todoist'dagi kabi):
 *  - surib, O'NGGA tortish (≥ 48 px) — ostidagi vazifa ichiga;
 *  - surib, CHAPGA tortish — asosiy vazifa qilish (otasidan chiqarish).
 * Oddiy tepaga-pastga surish avvalgidek tartiblaydi.
 *
 * Rejim yoqilganda ro'yxatlar "muzlaydi" (qatorlar o'rin almashmaydi),
 * aks holda ko'rsatkich ostidagi qator qochib ketardi.
 */

export type Nishon =
  | { tur: 'ichiga'; id: string; nom: string }
  | { tur: 'tashqariga' }
  | null

type Holat = { faolId: string | null; nishon: Nishon; otasiBor: boolean }

const CHEGARA = 48
const NISHON_KLASSI = 'ichiga-nishon'

let holat: Holat = { faolId: null, nishon: null, otasiBor: false }
let boshX = 0
let faolLi: HTMLElement | null = null
let nishonEl: HTMLElement | null = null
/** Ichiga/tashqariga rejimi yoqilganmi (nishon topilmagan bo'lsa ham) */
let rejimda = false
const obunachilar = new Set<() => void>()

type Qollovchi = (faolId: string, nishon: Exclude<Nishon, null>) => void
let qollovchi: Qollovchi | null = null

/** Bitta joyda (ilova karkasida) — mutatsiya va tekshiruvlar u yerda */
export function ichigaQollovchiniOrnat(q: Qollovchi | null) {
  qollovchi = q
}

function yangila(yangi: Partial<Holat>) {
  holat = { ...holat, ...yangi }
  obunachilar.forEach((f) => f())
}

function nishonniBelgila(el: HTMLElement | null) {
  if (nishonEl === el) return
  nishonEl?.classList.remove(NISHON_KLASSI)
  nishonEl = el
  nishonEl?.classList.add(NISHON_KLASSI)
}

function koordinata(e: Event | null | undefined): { x: number; y: number } | null {
  if (!e) return null
  if ('touches' in e) {
    const t = (e as TouchEvent).touches[0] ?? (e as TouchEvent).changedTouches[0]
    return t ? { x: t.clientX, y: t.clientY } : null
  }
  if ('clientX' in e) return { x: (e as MouseEvent).clientX, y: (e as MouseEvent).clientY }
  return null
}

function teng(a: Nishon, b: Nishon): boolean {
  if (a === null || b === null) return a === b
  if (a.tur === 'ichiga' && b.tur === 'ichiga') return a.id === b.id
  return a.tur === b.tur
}

function harakat(e: Event) {
  if (!holat.faolId) return
  const k = koordinata(e)
  if (!k) return
  const dx = k.x - boshX

  let yangiNishon: Nishon = null
  let yangiRejim = false

  if (dx >= CHEGARA) {
    // Ko'rsatkich ostidagi (surilayotgan vazifa va uning avlodidan
    // boshqa) eng yaqin vazifa kartasi
    let topildi: HTMLElement | null = null
    for (const el of document.elementsFromPoint(k.x, k.y)) {
      if (faolLi?.contains(el)) continue
      const karta = (el as HTMLElement).closest<HTMLElement>('[data-vazifa-id]')
      if (karta && !faolLi?.contains(karta)) {
        topildi = karta
        break
      }
    }
    nishonniBelgila(topildi)
    yangiRejim = true
    const id = topildi?.dataset.vazifaId
    if (id) yangiNishon = { tur: 'ichiga', id, nom: topildi?.dataset.vazifaNomi ?? '' }
  } else {
    nishonniBelgila(null)
    if (dx <= -CHEGARA && holat.otasiBor) {
      yangiRejim = true
      yangiNishon = { tur: 'tashqariga' }
    }
  }

  if (yangiRejim !== rejimda || !teng(yangiNishon, holat.nishon)) {
    rejimda = yangiRejim
    yangila({ nishon: yangiNishon })
  }
}

/**
 * Surish boshlandi. Faqat vazifa kartalari uchun ishlaydi — papka
 * yoki bo'lim surilganda hech narsa qilmaydi.
 */
export function ichigaBoshla(faolId: string, boshlovchi: Event | null | undefined) {
  // Avval ushlangan joydan (vazifa oynasida ham shu vazifa sahifada
  // ko'rinib turishi mumkin — ikkinchi nusxa emas, aynan ushlangani)
  const nishonEl0 = boshlovchi?.target instanceof Element ? boshlovchi.target : null
  const karta =
    nishonEl0?.closest<HTMLElement>(`[data-vazifa-id="${CSS.escape(faolId)}"]`) ??
    nishonEl0?.closest('li')?.querySelector<HTMLElement>(`[data-vazifa-id="${CSS.escape(faolId)}"]`) ??
    document.querySelector<HTMLElement>(`[data-vazifa-id="${CSS.escape(faolId)}"]`)
  if (!karta) return
  const k = koordinata(boshlovchi)
  // Klaviatura bilan surishda ko'rsatkich yo'q — faqat tartiblash
  if (!k) return
  boshX = k.x
  faolLi = karta.closest('li') ?? karta
  rejimda = false
  yangila({ faolId, nishon: null, otasiBor: karta.dataset.vazifaOtasi === '1' })
  window.addEventListener('mousemove', harakat)
  window.addEventListener('touchmove', harakat, { passive: true })
}

/**
 * Surish tugadi. `qolla` — qo'yib yuborildi (bekor qilinmadi).
 * `true` qaytarsa, vazifa ichiga/tashqariga ko'chirildi — chaqiruvchi
 * oddiy tartiblashni bajarmasligi kerak.
 */
export function ichigaTugat(qolla: boolean): boolean {
  if (!holat.faolId) return false
  window.removeEventListener('mousemove', harakat)
  window.removeEventListener('touchmove', harakat)
  const { faolId, nishon } = holat
  const edi = rejimda
  nishonniBelgila(null)
  faolLi = null
  rejimda = false
  yangila({ faolId: null, nishon: null, otasiBor: false })
  if (qolla && nishon && qollovchi) qollovchi(faolId, nishon)
  // Rejimda qo'yib yuborilsa (nishonsiz ham) — tartib o'zgarmaydi
  return edi
}

/** Hozir ichiga/tashqariga rejimidami (dnd-kit hodisalari ichida) */
export function ichigaRejimdami(): boolean {
  return rejimda
}

/** Rejimda ro'yxat qatorlari joyidan qimirlamaydi */
export const muzlatilganTartib = () => null

function obuna(f: () => void) {
  obunachilar.add(f)
  return () => obunachilar.delete(f)
}

const bosh: { faolId: null; nishon: null; rejim: false } = { faolId: null, nishon: null, rejim: false }
let oxirgi: { faolId: string | null; nishon: Nishon; rejim: boolean } = bosh

function suratOl() {
  if (
    oxirgi.faolId !== holat.faolId ||
    oxirgi.nishon !== holat.nishon ||
    oxirgi.rejim !== rejimda
  ) {
    oxirgi = { faolId: holat.faolId, nishon: holat.nishon, rejim: rejimda }
  }
  return oxirgi
}

/** Hozirgi surish holati — ro'yxatlarni muzlatish va yorliq uchun */
export function useIchigaSurish() {
  return useSyncExternalStore(obuna, suratOl, () => bosh)
}
