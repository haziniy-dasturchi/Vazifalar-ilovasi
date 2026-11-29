'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Oyna } from '@/components/ui/oyna'
import { useT } from '@/components/app/til-provayder'
import { nativePlatforma } from '@/lib/platform'

/** "Keyinroq" bosilgach, shuncha vaqt qayta so'ramaymiz */
const KEYINROQ_MS = 24 * 60 * 60 * 1000
const KEYINROQ_KALITI = 'samara-yangilanish-keyinroq'
/** Ilova qayta ochilganda (fondan qaytganda) tekshiruvlar orasidagi eng kam oraliq */
const ORALIQ = 30 * 60 * 1000

async function plagin() {
  const m = await import('@capawesome/capacitor-app-update')
  return m
}

function keyinroqDeyilganmi(): boolean {
  try {
    const v = Number(localStorage.getItem(KEYINROQ_KALITI) ?? 0)
    return Date.now() - v < KEYINROQ_MS
  } catch {
    return false
  }
}

/**
 * Android ilovada Play Market'da yangi versiya chiqqanini aytadi.
 *
 * Play'ning o'zi ilovalarni odatda avtomatik yangilaydi, lekin buni
 * o'chirib qo'yganlar (yoki Wi-Fi kutib turganlar) eski versiyada
 * qolib ketadi. Shuning uchun ilova ochilganda Google Play In-App
 * Updates API'dan so'raladi; yangisi bo'lsa — oyna. "Yangilash"
 * Google'ning o'z yangilash ekranini ochadi (Play Market'ga chiqmasdan),
 * u mumkin bo'lmasa — Play Market sahifasini.
 *
 * Veb va iOS'da hech narsa qilmaydi: veb'da `YangiVersiya` bor,
 * iOS'da App Store bu API'ni bermaydi.
 */
export function IlovaYangilanishi() {
  const t = useT()
  const [ochiq, setOchiq] = useState(false)
  const [band, setBand] = useState(false)
  const oxirgi = useRef(0)
  const darhol = useRef(false)

  const tekshir = useCallback(async () => {
    if (nativePlatforma() !== 'android' || ochiq) return
    if (Date.now() - oxirgi.current < ORALIQ || keyinroqDeyilganmi()) return
    oxirgi.current = Date.now()
    try {
      const { AppUpdate, AppUpdateAvailability } = await plagin()
      const info = await AppUpdate.getAppUpdateInfo()
      // Yangilash allaqachon boshlangan bo'lsa (masalan, ekran yopilib qolgan) — davom ettiramiz
      if (info.updateAvailability === AppUpdateAvailability.UPDATE_IN_PROGRESS && info.immediateUpdateAllowed) {
        await AppUpdate.performImmediateUpdate()
        return
      }
      if (info.updateAvailability !== AppUpdateAvailability.UPDATE_AVAILABLE) return
      darhol.current = info.immediateUpdateAllowed === true
      setOchiq(true)
    } catch {
      // Play xizmatlari yo'q, ilova Play'dan o'rnatilmagan (debug) yoki internet yo'q — jim o'tamiz
    }
  }, [ochiq])

  useEffect(() => {
    if (nativePlatforma() !== 'android') return
    // Ishga tushishga xalaqit bermasin — biroz keyin
    const vaqt = setTimeout(tekshir, 4000)
    const qaytdi = () => {
      if (document.visibilityState === 'visible') void tekshir()
    }
    document.addEventListener('visibilitychange', qaytdi)
    return () => {
      clearTimeout(vaqt)
      document.removeEventListener('visibilitychange', qaytdi)
    }
  }, [tekshir])

  function keyinroq() {
    try {
      localStorage.setItem(KEYINROQ_KALITI, String(Date.now()))
    } catch {
      // saqlab bo'lmasa — keyingi ochilishda yana so'raymiz
    }
    setOchiq(false)
  }

  async function yangilash() {
    setBand(true)
    try {
      const { AppUpdate } = await plagin()
      if (darhol.current) {
        await AppUpdate.performImmediateUpdate()
      } else {
        await AppUpdate.openAppStore()
      }
      setOchiq(false)
    } catch {
      // Google ekrani ochilmasa — Play Market sahifasi
      try {
        const { AppUpdate } = await plagin()
        await AppUpdate.openAppStore()
        setOchiq(false)
      } catch {
        // hech biri ochilmasa, oyna turaveradi — odam qayta bosishi mumkin
      }
    } finally {
      setBand(false)
    }
  }

  if (!ochiq) return null

  return (
    <Oyna sarlavha={t('yangilanish.sarlavha')} yop={keyinroq}>
      <div className="flex flex-col items-center text-center">
        <p className="text-base leading-relaxed text-text-muted">{t('yangilanish.matn')}</p>
        <div className="mt-7 flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={keyinroq}
            className="rounded-xl border border-border-subtle px-5 py-3 text-base font-medium text-text-strong transition hover:bg-surface-muted"
          >
            {t('yangilanish.keyinroq')}
          </button>
          <button
            type="button"
            onClick={yangilash}
            disabled={band}
            className="rounded-xl bg-brand-primary px-5 py-3 text-base font-semibold text-white transition hover:bg-brand-primary-hover disabled:opacity-60"
          >
            {t('yangilanish.yangilash')}
          </button>
        </div>
      </div>
    </Oyna>
  )
}
