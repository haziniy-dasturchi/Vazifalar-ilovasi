'use client'

import { useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { nativePlatforma } from '@/lib/platform'
import { useTil } from '@/components/app/til-provayder'
import { useBugungiVazifalar, useKelgusiVazifalar } from '@/lib/queries/vazifalar'
import { bugunISO, isoGa, KUNLAR, OYLAR } from '@/lib/sana'
import type { Task } from '@/types/vazifalar'

/**
 * "Bugungi ishlar" vidjeti bilan sinxronlash — ikki yo'l:
 *   * Android ilovasi: bosh ekran vidjeti (`android/.../vidjet/`),
 *     ma'lumot Capacitor plagini orqali;
 *   * o'rnatilgan web ilova (PWA): Windows Widgets paneli — ma'lumot
 *     service worker'ga yuboriladi (`public/sw.js`, manifest `widgets`).
 *
 * Ilova bugungi (va ertangi) ochiq vazifalarni vidjetga yozib qo'yadi
 * (`android/.../vidjet/`). Ertangilari ham yuboriladi: yarim tundan
 * keyin ilova ochilmasa ham vidjet ularni o'zi "bugun"ga o'tkazadi.
 * Mas'uli boshqa odam bo'lgan vazifalar bu yerga umuman kelmaydi —
 * so'rovlar `menikiFiltri` bilan.
 *
 * Vidjet bosilganda ilova kerakli sahifada ochiladi; "+" — yangi
 * vazifa oynasi (`onYangi`).
 */

type VidjetPlagini = {
  yangila(a: { malumot: string }): Promise<void>
  ochilishYoli(): Promise<{ yol: string | null }>
  addListener(h: 'yol', f: (d: { yol: string }) => void): Promise<PluginListenerHandle>
}

const Vidjet = registerPlugin<VidjetPlagini>('BugunVidjeti')

/** Ilova tilida oy va hafta kuni nomlari — vidjet sanani o'zi yozadi */
function sanaNomlari(til: string) {
  if (til === 'uz') {
    return { oylar: [...OYLAR], kunlar: [...KUNLAR], sanaQolip: '{kun}-{oy}, {haftaKuni}' }
  }
  const oylar = Array.from({ length: 12 }, (_, m) =>
    new Intl.DateTimeFormat(til, { day: 'numeric', month: 'long' })
      .formatToParts(new Date(2024, m, 15))
      .find((p) => p.type === 'month')?.value ?? ''
  )
  // 2024-yil 7-yanvar — yakshanba
  const kunlar = Array.from({ length: 7 }, (_, d) =>
    new Intl.DateTimeFormat(til, { weekday: 'long' }).format(new Date(2024, 0, 7 + d))
  )
  return {
    oylar,
    kunlar,
    sanaQolip: til === 'en' ? '{haftaKuni}, {oy} {kun}' : '{kun} {oy}, {haftaKuni}',
  }
}

const MATNLAR = {
  uz: { sarlavha: 'Bugun', bosh: 'Bugun uchun ish yo‘q 🎉', yana: 'yana {n} ta', kirish: 'Samara’ga kiring' },
  ru: { sarlavha: 'Сегодня', bosh: 'На сегодня задач нет 🎉', yana: 'ещё {n}', kirish: 'Войдите в Samara' },
  en: { sarlavha: 'Today', bosh: 'Nothing for today 🎉', yana: '{n} more', kirish: 'Sign in to Samara' },
} as const

export function VidjetSinxroni({ onYangi }: { onYangi: () => void }) {
  const platforma = nativePlatforma()
  // iOS ilovasida vidjet hali yo'q
  if (platforma === 'ios') return null
  return <Sinxron onYangi={onYangi} android={platforma === 'android'} />
}

/** Web: ma'lumotni service worker'ga (u vidjetni chizadi) */
function swGaYubor(xabar: { tur: 'vidjet'; malumot: string }) {
  try {
    navigator.serviceWorker?.ready
      .then((r) => r.active?.postMessage(xabar))
      .catch(() => {})
  } catch {
    // service worker yo'q — vidjet ham yo'q
  }
}

function Sinxron({ onYangi, android }: { onYangi: () => void; android: boolean }) {
  const router = useRouter()
  const { til } = useTil()
  const { data: bugungi } = useBugungiVazifalar()
  const { data: kelgusi } = useKelgusiVazifalar()

  const malumot = useMemo(() => {
    if (!bugungi && !kelgusi) return null
    const ertaga = new Date()
    ertaga.setDate(ertaga.getDate() + 1)
    const ertagaISO = isoGa(ertaga)
    const bugun = bugunISO()

    const korilgan = new Set<string>()
    const vazifalar = [...(bugungi ?? []), ...(kelgusi ?? [])]
      .filter((v: Task) => {
        if (v.status === 'done' || v.parent_id || !v.due_date || v.due_date > ertagaISO) return false
        if (korilgan.has(v.id)) return false
        korilgan.add(v.id)
        return true
      })
      .sort((a, b) => {
        // Kechikkanlar oldin, keyin vaqti borlar (vaqt bo'yicha), keyin muhimlik
        const ak = a.due_date! < bugun ? 0 : 1
        const bk = b.due_date! < bugun ? 0 : 1
        if (ak !== bk) return ak - bk
        if (a.due_date !== b.due_date) return a.due_date! < b.due_date! ? -1 : 1
        const av = a.due_time ?? '99'
        const bv = b.due_time ?? '99'
        if (av !== bv) return av < bv ? -1 : 1
        return a.priority - b.priority
      })
      .slice(0, 40)
      .map((v) => ({
        nom: v.title,
        sana: v.due_date,
        vaqt: v.due_time ? v.due_time.slice(0, 5) : '',
      }))

    const t = MATNLAR[(til in MATNLAR ? til : 'uz') as keyof typeof MATNLAR]
    return JSON.stringify({
      kirilgan: true,
      vazifalar,
      matnlar: { ...t, ...sanaNomlari(til) },
    })
  }, [bugungi, kelgusi, til])

  // Ma'lumot o'zgarganda — biroz kutib (ketma-ket o'zgarishlarni bitta qilib)
  useEffect(() => {
    if (!malumot) return
    const vaqt = setTimeout(() => {
      if (android) Vidjet.yangila({ malumot }).catch(() => {})
      else swGaYubor({ tur: 'vidjet', malumot })
    }, 400)
    return () => clearTimeout(vaqt)
  }, [malumot, android])

  // Web: vidjetdagi "+" → `/bugun?yangi=1`
  useEffect(() => {
    if (android) return
    const q = new URLSearchParams(window.location.search)
    if (q.get('yangi') !== '1') return
    q.delete('yangi')
    const qolgan = q.toString()
    window.history.replaceState(null, '', window.location.pathname + (qolgan ? `?${qolgan}` : ''))
    onYangi()
  }, [android, onYangi])

  // Android: vidjetdan ochilish
  useEffect(() => {
    if (!android) return
    let tinglovchi: PluginListenerHandle | null = null
    let toxtat = false

    function och(yol: string | null) {
      if (!yol) return
      const yangi = yol.includes('yangi=1')
      router.push('/bugun')
      if (yangi) onYangi()
    }

    Vidjet.ochilishYoli()
      .then((r) => !toxtat && och(r.yol))
      .catch(() => {})
    Vidjet.addListener('yol', (d) => {
      // Saqlangan yo'lni ham tozalaymiz — keyingi ochilishda qayta ishlamasin
      Vidjet.ochilishYoli().catch(() => {})
      och(d.yol)
    })
      .then((h) => {
        if (toxtat) void h.remove()
        else tinglovchi = h
      })
      .catch(() => {})

    return () => {
      toxtat = true
      void tinglovchi?.remove()
    }
  }, [router, onYangi, android])

  return null
}

/** Hisobdan chiqilganda: vidjetda boshqa odamning ishlari qolmasin */
export async function vidjetniTozala() {
  const malumot = JSON.stringify({
    kirilgan: false,
    matnlar: { sarlavha: 'Samara', kirish: MATNLAR.uz.kirish },
  })
  const p = nativePlatforma()
  if (p === 'android') await Vidjet.yangila({ malumot }).catch(() => {})
  else if (p === null) swGaYubor({ tur: 'vidjet', malumot })
}
