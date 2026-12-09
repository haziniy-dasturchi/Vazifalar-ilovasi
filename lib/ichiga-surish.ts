'use client'

import { useSyncExternalStore } from 'react'

/**
 * Papka sahifasida vazifani surib joylash — Todoist uslubida.
 *
 * Surish paytida qatorlar joyidan qimirlamaydi; buning o'rniga vazifa
 * QAYERGA tushishini ingichka chiziq ko'rsatadi. Chiziq qanchalik
 * o'ngda bo'lsa, vazifa shunchalik ichkariga (kichik vazifa bo'lib)
 * tushadi:
 *  - tepaga/pastga — o'rni (istalgan bo'limga ham);
 *  - biroz o'ngga — tepadagi vazifaning ichiga;
 *  - biroz chapga — bir daraja tashqariga (asosiy vazifagacha).
 *
 * Nega dnd-kit'dan alohida: har bir kichik vazifalar ro'yxati o'z
 * DndContext'ida, kontekstlar esa bir-birining elementlarini
 * "ko'rmaydi". Shuning uchun joy DOM'dan hisoblanadi: sahifadagi
 * vazifa kartalari (`data-vazifa-id`, `data-vazifa-chuqurlik`) va
 * bo'limlar (`data-konteyner`). dnd-kit faqat ushlash va kartani
 * siljitish uchun ishlatiladi.
 *
 * `data-surish-hudud` bor sahifalarda ishlaydi: papka (`papka`) va
 * Bugun (`kun`). Boshqa ro'yxatlarda va oynalarda surish avvalgidek —
 * faqat tartiblash.
 */

export type Joy = {
  /** `papka` — papka sahifasi (`sort_order`), `kun` — Bugun (`kun_tartibi`) */
  tur: 'papka' | 'kun'
  konteyner: string
  /** Shu guruhdagi asosiy vazifalar, ko'rinib turgan tartibda (o'zisiz) */
  ildizlar: string[]
  /** Yangi ota-vazifa (null — asosiy vazifa) */
  otaId: string | null
  otaNom: string
  /** Shu ota ichida qaysi vazifadan keyin (null — eng boshiga) */
  oldingiId: string | null
}

type Holat = { faolId: string | null; joy: Joy | null }

/** Bir daraja ichkariga o'tish uchun suriladigan masofa (px) */
const QADAM = 28
const OTA_KLASSI = 'ichiga-nishon'

type Qollovchi = {
  /** Qo'yib yuborildi — saqlash */
  qolla: (faolId: string, joy: Joy) => void
  /** Vazifaning o'z ichidagi chuqurligi (bolalari bilan; bolasiz — 0) */
  balandlik: (id: string) => number
}
let qollovchi: Qollovchi | null = null

/** Bitta joyda (ilova karkasida) — mutatsiya va tekshiruvlar u yerda */
export function ichigaQollovchiniOrnat(q: Qollovchi | null) {
  qollovchi = q
}

/** Vazifalar ichma-ich chegarasi: asosiy vazifa (0) + 4 daraja */
const ENG_CHUQUR = 4

let holat: Holat = { faolId: null, joy: null }
let hudud: HTMLElement | null = null
let hududTuri: 'papka' | 'kun' = 'papka'
let faolLi: HTMLElement | null = null
let faolChuqurlik = 0
let faolBalandlik = 0
let boshX = 0
let chiziq: HTMLDivElement | null = null
let otaEl: HTMLElement | null = null
const obunachilar = new Set<() => void>()

function yangila(yangi: Partial<Holat>) {
  holat = { ...holat, ...yangi }
  obunachilar.forEach((f) => f())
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

function chiziqniKorsat(x: number, y: number, kenglik: number) {
  if (!chiziq) {
    chiziq = document.createElement('div')
    chiziq.className = 'joylash-chizigi'
    chiziq.setAttribute('aria-hidden', 'true')
    document.body.appendChild(chiziq)
  }
  chiziq.style.display = 'block'
  chiziq.style.left = `${x}px`
  chiziq.style.top = `${y - 1}px`
  chiziq.style.width = `${Math.max(40, kenglik)}px`
}

function chiziqniYashir() {
  if (chiziq) chiziq.style.display = 'none'
}

function otaniBelgila(el: HTMLElement | null) {
  if (otaEl === el) return
  otaEl?.classList.remove(OTA_KLASSI)
  otaEl = el
  otaEl?.classList.add(OTA_KLASSI)
}

function joySiz() {
  chiziqniYashir()
  otaniBelgila(null)
  if (holat.joy) yangila({ joy: null })
}

type Karta = { el: HTMLElement; id: string; nom: string; chuqurlik: number; rect: DOMRect }

/** Ko'rsatkichga eng yaqin (ruxsat etilgan) bo'lim bloki */
function bolimniTop(y: number): HTMLElement | null {
  if (!hudud) return null
  let eng: HTMLElement | null = null
  let masofa = Infinity
  for (const b of hudud.querySelectorAll<HTMLElement>('[data-konteyner]')) {
    if (b.dataset.ruxsat === '0') continue
    const r = b.getBoundingClientRect()
    if (r.height === 0) continue
    const m = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0
    if (m < masofa) {
      masofa = m
      eng = b
    }
  }
  return eng
}

function harakat(e: Event) {
  if (!holat.faolId) return
  const k = koordinata(e)
  if (!k) return

  const bolim = bolimniTop(k.y)
  if (!bolim) return joySiz()
  const konteyner = bolim.dataset.konteyner!

  // Shu bo'limdagi kartalar (surilayotgan vazifa va uning avlodidan tashqari)
  const kartalar: Karta[] = []
  for (const el of bolim.querySelectorAll<HTMLElement>('[data-vazifa-id]')) {
    if (faolLi?.contains(el)) continue
    if (el.closest('[data-konteyner]') !== bolim) continue
    if (el.closest('[role="dialog"]')) continue
    kartalar.push({
      el,
      id: el.dataset.vazifaId!,
      nom: el.dataset.vazifaNomi ?? '',
      chuqurlik: Number(el.dataset.vazifaChuqurlik ?? 0),
      rect: el.getBoundingClientRect(),
    })
  }

  const r = bolim.getBoundingClientRect()
  const ildiz = kartalar.find((c) => c.chuqurlik === 0)?.rect
  const chapAsos = ildiz?.left ?? r.left
  const ongChet = ildiz?.right ?? r.right

  // Qatorlar orasidagi o'rin
  let i = kartalar.findIndex((c) => k.y < c.rect.top + c.rect.height / 2)
  if (i === -1) i = kartalar.length
  const oldingi = kartalar[i - 1]
  const keyingi = kartalar[i]

  // Chuqurlik: o'ngga/chapga surilgan masofadan, ruxsat etilgan oraliqda
  const engKop = Math.min(oldingi ? oldingi.chuqurlik + 1 : 0, ENG_CHUQUR - faolBalandlik)
  const engKam = keyingi ? keyingi.chuqurlik : 0
  if (engKam > engKop) return joySiz()
  const xohlagan = faolChuqurlik + Math.round((k.x - boshX) / QADAM)
  const d = Math.max(engKam, Math.min(engKop, xohlagan))

  // Ota va shu darajadagi oldingi qardosh
  let ota: Karta | null = null
  let qardosh: Karta | null = null
  for (let j = i - 1; j >= 0; j--) {
    const c = kartalar[j]
    if (c.chuqurlik > d) continue
    if (c.chuqurlik === d) {
      if (!qardosh) qardosh = c
      continue
    }
    if (c.chuqurlik === d - 1) ota = c
    break
  }

  const y = oldingi
    ? keyingi
      ? (oldingi.rect.bottom + keyingi.rect.top) / 2
      : oldingi.rect.bottom + 4
    : keyingi
      ? keyingi.rect.top - 4
      : r.top + Math.min(r.height / 2, 48)
  const x = chapAsos + d * QADAM
  chiziqniKorsat(x, y, ongChet - x)
  otaniBelgila(ota?.el ?? null)

  const joy: Joy = {
    tur: hududTuri,
    konteyner,
    ildizlar: kartalar.filter((c) => c.chuqurlik === 0).map((c) => c.id),
    otaId: ota?.id ?? null,
    otaNom: ota?.nom ?? '',
    oldingiId: qardosh?.id ?? null,
  }
  const eski = holat.joy
  if (
    !eski ||
    eski.konteyner !== joy.konteyner ||
    eski.otaId !== joy.otaId ||
    eski.oldingiId !== joy.oldingiId
  ) {
    yangila({ joy })
  }
}

/**
 * Surish boshlandi. Faqat papka sahifasidagi vazifa kartasi uchun
 * ishlaydi; boshqa hollarda (papka, bo'lim, Bugun ro'yxati, oyna
 * ichidagi kichik vazifalar, klaviatura) hech narsa qilmaydi.
 */
export function ichigaBoshla(faolId: string, boshlovchi: Event | null | undefined) {
  const k = koordinata(boshlovchi)
  if (!k) return
  const tegilgan = boshlovchi?.target instanceof Element ? boshlovchi.target : null
  const selektor = `[data-vazifa-id="${CSS.escape(faolId)}"]`
  const karta =
    tegilgan?.closest<HTMLElement>(selektor) ??
    tegilgan?.closest('li')?.querySelector<HTMLElement>(selektor) ??
    null
  if (!karta || karta.closest('[role="dialog"]')) return
  const h = karta.closest<HTMLElement>('[data-surish-hudud]')
  if (!h) return

  hudud = h
  hududTuri = h.dataset.surishHudud === 'kun' ? 'kun' : 'papka'
  faolLi = karta.closest('li') ?? karta
  faolChuqurlik = Number(karta.dataset.vazifaChuqurlik ?? 0)
  faolBalandlik = qollovchi?.balandlik(faolId) ?? 0
  boshX = k.x
  yangila({ faolId, joy: null })
  window.addEventListener('mousemove', harakat)
  window.addEventListener('touchmove', harakat, { passive: true })
}

/**
 * Surish tugadi. `qolla` — qo'yib yuborildi (bekor qilinmadi).
 * `true` qaytarsa, surishni shu mexanizm boshqargan — chaqiruvchi
 * o'zining oddiy tartiblashini bajarmasligi kerak.
 */
export function ichigaTugat(qolla: boolean): boolean {
  if (!holat.faolId) return false
  window.removeEventListener('mousemove', harakat)
  window.removeEventListener('touchmove', harakat)
  const { faolId, joy } = holat
  chiziqniYashir()
  otaniBelgila(null)
  hudud = null
  faolLi = null
  yangila({ faolId: null, joy: null })
  if (qolla && joy && qollovchi) qollovchi.qolla(faolId, joy)
  return true
}

/** Surish shu mexanizm boshqaruvidami (dnd-kit hodisalari ichida) */
export function ichigaRejimdami(): boolean {
  return holat.faolId !== null
}

/** Rejimda ro'yxat qatorlari joyidan qimirlamaydi */
export const muzlatilganTartib = () => null

function obuna(f: () => void) {
  obunachilar.add(f)
  return () => obunachilar.delete(f)
}

type Surat = { faolId: string | null; joy: Joy | null; rejim: boolean }
const bosh: Surat = { faolId: null, joy: null, rejim: false }
let oxirgi: Surat = bosh

function suratOl(): Surat {
  if (oxirgi.faolId !== holat.faolId || oxirgi.joy !== holat.joy) {
    oxirgi = { faolId: holat.faolId, joy: holat.joy, rejim: holat.faolId !== null }
  }
  return oxirgi
}

/** Hozirgi surish holati — ro'yxatlarni muzlatish va yorliq uchun */
export function useIchigaSurish() {
  return useSyncExternalStore(obuna, suratOl, () => bosh)
}
