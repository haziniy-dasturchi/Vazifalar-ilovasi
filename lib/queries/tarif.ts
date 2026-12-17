'use client'

import { useQuery } from '@tanstack/react-query'
import { useSupabase } from '@/lib/supabase/use-supabase'
import { kalit } from './keys'

/**
 * Ta'riflar: "Oddiy kun" (bepul) va "Samarali kun" (obuna).
 *
 * Haqiqiy cheklovlar BAZADA (supabase/migrations/*_tariflar.sql) —
 * bu yerdagilar faqat ekranda to'g'ri narsani ko'rsatish uchun.
 * Narx o'zgarsa: bazadagi `tarif_oylik_narx_tiyin()` va shu yerdagi
 * qiymat birga o'zgartiriladi.
 */
export const OYLIK_NARX = 4_900
/** 12 oy — 10 oy narxida */
export const YILLIK_NARX = OYLIK_NARX * 10
export const BEPUL_PAPKA_SONI = 3
/** Tanishuv mashq papkasi chegaraga sanalmaydi (`lib/tanishuv.ts`) */
export const SANALMAYDIGAN_BELGI = 'goya'

export type Imkoniyat = 'hisobot' | 'loyiha' | 'topshiriq' | 'papka'

export type Tarif = {
  samarali: boolean
  /** Qachongacha (sinov yoki obuna) — null: hech qachon bo'lmagan */
  tugash: string | null
  /** Faqat ro'yxatdan o'tish sinovi tufayli */
  sinov: boolean
  /** Umumiy sovg'a muddati tufayli (1-fevralgacha) */
  sovga: boolean
}

type Natija = PromiseLike<{ data: unknown; error: { message: string } | null }>

/**
 * Joriy ta'rif. Yuklanayotganda `samarali: true` deb turadi — qulf
 * ekrani bir lahzaga "miltillab" ketmasligi uchun (yozish baribir
 * bazada tekshiriladi).
 */
export function useTarif() {
  const supabase = useSupabase()
  const sorov = useQuery({
    queryKey: kalit.tarif,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Tarif> => {
      const { data, error } = await (
        supabase as unknown as { rpc: (n: 'mening_tarifim') => Natija }
      ).rpc('mening_tarifim')
      if (error) throw new Error(error.message)
      const q = (Array.isArray(data) ? data[0] : data) as Partial<Tarif> | undefined
      return {
        samarali: Boolean(q?.samarali),
        tugash: q?.tugash ?? null,
        sinov: Boolean(q?.sinov),
        sovga: Boolean(q?.sovga),
      }
    },
  })
  return {
    ...sorov,
    samarali: sorov.data?.samarali ?? true,
    yuklandi: sorov.data !== undefined,
  }
}

/** Bazadan kelgan xato ta'rif cheklovimi (`TARIF:papka` va h.k.) */
export function tarifXatosi(xato: unknown): Imkoniyat | null {
  const matn =
    xato && typeof xato === 'object' && 'message' in xato
      ? String((xato as { message: unknown }).message)
      : String(xato ?? '')
  const m = /TARIF:(hisobot|loyiha|topshiriq|papka)/.exec(matn)
  return (m?.[1] as Imkoniyat | undefined) ?? null
}

/** Tasdiqlangan obuna to'lovi va u qoplagan davr */
export type ObunaTolovi = {
  id: string
  raqam: number
  tizim: 'payme' | 'click'
  summa_tiyin: number
  obuna_kun: number | null
  tolandi_at: string | null
  created_at: string
  /** Migratsiyadan oldin bo'lmasligi mumkin (`*_obuna_davrlari.sql`) */
  obuna_boshi?: string | null
  obuna_oxiri?: string | null
}

type XomJadval = {
  from: (t: 'xayriyalar') => {
    select: (q: '*') => {
      eq: (u: 'maqsad', q: 'obuna') => {
        eq: (u: 'holat', q: 'tolandi') => {
          order: (u: 'tolandi_at', s: { ascending: boolean }) => Natija
        }
      }
    }
  }
}

/**
 * To'lovlar tarixi — faqat o'z to'lovlari (RLS). `*` ataylab: davr
 * ustunlari migratsiyadan oldin yo'q, aniq ro'yxat so'ralsa xato berardi.
 * Kalit `tarif` ostida — to'lovdan keyingi yangilash buni ham yangilaydi.
 */
export function useObunaTolovlari() {
  const supabase = useSupabase()
  return useQuery({
    queryKey: [...kalit.tarif, 'tolovlar'] as const,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<ObunaTolovi[]> => {
      const { data, error } = await (supabase as unknown as XomJadval)
        .from('xayriyalar')
        .select('*')
        .eq('maqsad', 'obuna')
        .eq('holat', 'tolandi')
        .order('tolandi_at', { ascending: false })
      if (error) throw new Error(error.message)
      return (Array.isArray(data) ? data : []) as ObunaTolovi[]
    },
  })
}

/**
 * Hozir to'langan obuna amal qilyaptimi (sinov yoki sovg'a kunlari emas).
 * Davr ustunlari bo'lmasa — oxirgi to'lov sanasi + kunlari bo'yicha.
 */
export function tolanganObunaFaolmi(tolovlar: ObunaTolovi[], hozir = Date.now()): boolean {
  return tolovlar.some((x) => {
    const oxiri = x.obuna_oxiri
      ? Date.parse(x.obuna_oxiri)
      : x.tolandi_at
        ? Date.parse(x.tolandi_at) + (x.obuna_kun ?? 30) * 86_400_000
        : 0
    return oxiri > hozir
  })
}
