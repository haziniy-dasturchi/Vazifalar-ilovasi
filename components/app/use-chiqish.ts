'use client'

import { useQueryClient } from '@tanstack/react-query'
import { del } from 'idb-keyval'
import { useSupabase } from '@/lib/supabase/use-supabase'
import { sessiyaniQurilmadaTozala } from '@/lib/supabase/client'
import { ilovaNativemi } from '@/lib/platform'
import { bildirishnomaniOchirish } from '@/lib/bildirishnoma'
import { vidjetniTozala } from '@/components/app/vidjet-sinxroni'

/** Kesh kaliti — providers.tsx dagi bilan bir xil bo'lishi shart */
const SAQLAGICH_KALITI = 'samara-query-cache'

/**
 * Hisobdan chiqish — yon panel va mobil menyu uchun umumiy.
 *
 * Chiqish HECH QACHON "bo'lmadi" bilan tugamasligi kerak. Avval
 * serverga xabar beramiz (boshqa qurilmalardagi sessiyalar ham
 * yopiladi). Server javob bermasa — internet yo'q, sust yoki token
 * eskirgan — sessiya qurilmaning o'zida majburan o'chiriladi.
 */
export function useChiqish() {
  const supabase = useSupabase()
  const qc = useQueryClient()

  return async function chiqish() {
    /*
      Push obunasini sessiya HALI tirik paytda o'chiramiz. Aks holda
      obuna (veb endpoint yoki FCM token) bazada eski hisobga bog'liq
      qolardi va shu qurilmaga keyin kirgan boshqa odam oldingi
      foydalanuvchining eslatmalarini — vazifa nomlari bilan — ko'rib
      turardi. Internet yo'q yoki sust bo'lsa chiqishni to'xtatmaymiz:
      5 soniyadan keyin davom etamiz.
    */
    try {
      await Promise.race([
        bildirishnomaniOchirish(),
        new Promise((tugadi) => setTimeout(tugadi, 5000)),
      ])
    } catch {
      // Obuna o'chmasa ham chiqish davom etadi
    }

    let tozalandi = false
    try {
      const { error } = await supabase.auth.signOut()
      tozalandi = !error
    } catch {
      // Tarmoq xatosi — pastda qurilmada tozalaymiz
    }
    if (!tozalandi) await sessiyaniQurilmadaTozala()

    // MUHIM: offline ishlashi uchun vazifalar IndexedDB'da saqlanadi.
    // Chiqishda ularni tozalamasak, keyingi odam shu qurilmada
    // oldingi foydalanuvchining ishlarini ko'rib qolardi.
    qc.getMutationCache().clear()
    qc.clear()
    // Vidjetlarda (telefon bosh ekrani, kompyuter) oldingi odamning ishlari qolmasin
    await vidjetniTozala()
    try {
      await del(SAQLAGICH_KALITI)
      await del(`${SAQLAGICH_KALITI}-egasi`)
    } catch {
      // Kesh o'chmasa ham chiqish davom etadi — sessiya allaqachon yopilgan
    }

    /*
      To'liq qayta yuklash: Supabase mijozi xotirada sessiyani hali
      ushlab turgan bo'lishi mumkin (ayniqsa majburan tozalanganda).
      Yangi sahifa uni toza holatda yaratadi. Appda yo'l oxirida "/"
      bo'lishi shart (statik eksport, trailingSlash).
    */
    window.location.replace(ilovaNativemi() ? '/kirish/' : '/kirish')
  }
}
