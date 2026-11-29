'use client'

import { useQuery } from '@tanstack/react-query'
import { useSupabase } from '@/lib/supabase/use-supabase'
import { kalit } from './keys'
import {
  davrKaliti,
  type AdminHolati,
  type AdminStatistika,
  type Davr,
} from '@/lib/admin-statistika'

/**
 * Chaqiruvchi admin-mi va statistika loyihasining ID'si.
 *
 * Kim admin ekanini faqat server (`admins` jadvali) biladi — mijozda
 * email yoki ro'yxat yo'q. Admin bo'lmaganga server xato emas,
 * `{admin: false}` qaytaradi.
 *
 * Kesh 7 kun saqlanadi (umumiy sozlama) — oflayn ochilganda ham admin
 * o'z kirish nuqtasini ko'radi. Xato bo'lsa (tarmoq) — "admin emas"
 * deb hisoblanadi: shubhada hech narsa ko'rsatilmaydi.
 */
export function useAdminHolati(yoqilgan = true) {
  const supabase = useSupabase()
  return useQuery({
    queryKey: kalit.adminHolati,
    enabled: yoqilgan,
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async (): Promise<AdminHolati> => {
      const { data, error } = await supabase.rpc('admin_holati')
      if (error) throw error
      const j = (data ?? {}) as Partial<AdminHolati>
      return { admin: j.admin === true, stats_loyiha_id: j.stats_loyiha_id ?? null }
    },
  })
}

/**
 * Yig'ma statistika. Hisob-kitob to'liq bazada (SQL) — bu yerda faqat
 * javob olinadi.
 *
 * Oflayn: muvaffaqiyatli javob IndexedDB'ga saqlanadi (umumiy
 * persister), shuning uchun internetsiz oxirgi yuklangan raqamlar
 * ko'rinadi; sahifa ularni "oflayn: oxirgi ma'lumot" deb belgilaydi.
 */
export function useAdminStatistika(davr: Davr, yoqilgan: boolean) {
  const supabase = useSupabase()
  return useQuery({
    queryKey: kalit.adminStatistika(davrKaliti(davr)),
    enabled: yoqilgan,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<AdminStatistika> => {
      const { data, error } = await supabase.rpc('admin_statistika', { p_kunlar: davr })
      if (error) throw error
      return data as unknown as AdminStatistika
    },
  })
}
