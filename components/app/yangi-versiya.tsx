'use client'

import { useEffect, useRef } from 'react'
import { useToast } from '@/components/ui/toast'
import { useT } from '@/components/app/til-provayder'
import { ilovaNativemi, nativePlatforma } from '@/lib/platform'

/** Tekshiruvlar orasidagi eng kam oraliq */
const ORALIQ = 10 * 60 * 1000

/**
 * Veb'da yangi deploy chiqqanini aytadi.
 *
 * Nega kerak: odam saytni bir necha kun ochiq qoldiradi. Sahifa
 * almashtirish ilova ichida (to'liq yuklanmasdan) bo'lgani uchun eski
 * JS ishlashda davom etadi — tuzatilgan xato unda "tuzatilmagan"
 * bo'lib qolaveradi. Shuning uchun oyna qaytib ochilganda (va har
 * 10 daqiqada) `/versiya.json` so'raladi; build ID boshqa bo'lsa
 * "Yangilash" tugmali xabar chiqadi. Majburan qayta yuklamaymiz —
 * odam yozayotgan matn yo'qolmasin.
 *
 * Android ilovada esa Google Play'dan so'raladi (`PlayYangilanishi`).
 */
export function YangiVersiya() {
  const t = useT()
  const { korsat } = useToast()
  const korsatildi = useRef(false)
  const oxirgi = useRef(0)

  usePlayYangilanishi()

  useEffect(() => {
    const joriy = process.env.NEXT_PUBLIC_VERSIYA
    if (ilovaNativemi() || !joriy) return

    async function tekshir() {
      if (korsatildi.current || document.visibilityState !== 'visible') return
      if (!navigator.onLine || Date.now() - oxirgi.current < ORALIQ) return
      oxirgi.current = Date.now()
      try {
        const javob = await fetch('/versiya.json', { cache: 'no-store' })
        if (!javob.ok) return
        const { v } = (await javob.json()) as { v?: string }
        if (!v || v === joriy || korsatildi.current) return
        korsatildi.current = true
        korsat({
          matn: t('versiya.yangi'),
          muddat: 24 * 60 * 60 * 1000,
          harakat: { matn: t('versiya.yangilash'), bajar: () => window.location.reload() },
        })
      } catch {
        // Tarmoq xatosi — keyingi safar
      }
    }

    // Birinchi tekshiruv sahifa yuklangandan biroz keyin (yuklanishga xalaqit bermasin)
    oxirgi.current = Date.now()
    const vaqt = setInterval(tekshir, ORALIQ)
    document.addEventListener('visibilitychange', tekshir)
    return () => {
      clearInterval(vaqt)
      document.removeEventListener('visibilitychange', tekshir)
    }
  }, [korsat, t])

  return null
}

/**
 * Android: Play Market'da yangi versiya bo'lsa "Yangilash" tugmasi.
 *
 * Google Play In-App Updates orqali: tugma bosilganda Play'ning o'z
 * yangilash oynasi ochiladi va ilova o'zi qayta ishga tushadi —
 * odam Play Market'ni qidirib o'tirmaydi. Play bunga ruxsat bermasa
 * (masalan, ilova Play'dan o'rnatilmagan), do'kon sahifasi ochiladi.
 *
 * Ilova ochilganda va har safar qaytib ochilganda (ko'pi bilan
 * 10 daqiqada bir) tekshiriladi, sessiyada bir marta ko'rsatiladi.
 * Plagin faqat appda yuklanadi — veb to'plamiga qo'shilmaydi.
 */
function usePlayYangilanishi() {
  const t = useT()
  const { korsat } = useToast()
  const korsatildi = useRef(false)
  const oxirgi = useRef(0)

  useEffect(() => {
    if (nativePlatforma() !== 'android') return

    async function tekshir() {
      if (korsatildi.current || document.visibilityState !== 'visible') return
      if (!navigator.onLine || Date.now() - oxirgi.current < ORALIQ) return
      oxirgi.current = Date.now()
      try {
        const { AppUpdate, AppUpdateAvailability } = await import(
          '@capawesome/capacitor-app-update'
        )
        const info = await AppUpdate.getAppUpdateInfo()
        if (
          info.updateAvailability !== AppUpdateAvailability.UPDATE_AVAILABLE ||
          korsatildi.current
        ) {
          return
        }
        korsatildi.current = true
        korsat({
          matn: t('versiya.yangi'),
          muddat: 24 * 60 * 60 * 1000,
          harakat: {
            matn: t('versiya.yangilash'),
            bajar: async () => {
              try {
                if (info.immediateUpdateAllowed) {
                  await AppUpdate.performImmediateUpdate()
                } else {
                  await AppUpdate.openAppStore()
                }
              } catch {
                // Play yangilash oynasi ochilmadi — do'kon sahifasiga
                await AppUpdate.openAppStore().catch(() => {})
              }
            },
          },
        })
      } catch {
        // Play xizmatlari yo'q yoki tarmoq xatosi — keyingi safar
        oxirgi.current = 0
      }
    }

    void tekshir()
    document.addEventListener('visibilitychange', tekshir)
    return () => document.removeEventListener('visibilitychange', tekshir)
  }, [korsat, t])
}
