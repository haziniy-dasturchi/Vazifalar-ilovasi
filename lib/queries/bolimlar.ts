'use client'

import { useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useSupabase } from '@/lib/supabase/use-supabase'
import { useFoydalanuvchi } from '@/components/app/foydalanuvchi'
import { kalit } from './keys'
import { useOutboxMutation } from './outbox-mutatsiya'
import {
  MUTATSIYA,
  type BolimOzgarishi,
  type YangiBolim,
} from './mutatsiya-sozlamalari'
import type { TartibOzgarishi } from '@/lib/tartib'
import type { Database } from '@/types/database'
import type { Section } from '@/types/vazifalar'

async function bolimlarSorovi(
  supabase: SupabaseClient<Database>,
  papkaId: string
): Promise<Section[]> {
  const { data, error } = await supabase
    .from('sections')
    .select('*')
    .eq('folder_id', papkaId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) throw error
  return data ?? []
}

export function useBolimlar(papkaId: string | undefined) {
  const supabase = useSupabase()

  return useQuery({
    queryKey: kalit.bolimlar(papkaId ?? ''),
    enabled: Boolean(papkaId),
    queryFn: () => bolimlarSorovi(supabase, papkaId!),
  })
}

/**
 * Foydalanuvchining BARCHA bo'limlari (RLS o'zinikini filtrlaydi).
 * Vazifa qatorida "qaysi loyihaga tegishli" degan belgini har qanday
 * sahifada ko'rsatish uchun kerak — aks holda har bir papka uchun
 * alohida so'rov yuborishga to'g'ri kelardi.
 */
export function useBarchaBolimlar() {
  const supabase = useSupabase()

  return useQuery({
    queryKey: kalit.barchaBolimlar,
    queryFn: async (): Promise<Section[]> => {
      const { data, error } = await supabase
        .from('sections')
        .select('*')
        .order('sort_order', { ascending: true })

      if (error) throw error
      return data ?? []
    },
  })
}

/**
 * Bo'lim id -> nomi xaritasi. Vazifa ro'yxatlarida har bir vazifa
 * qaysi loyihaga (bo'limga) tegishli ekanini ko'rsatish uchun.
 */
export function useBolimNomlari(): Map<string, string> {
  const { data } = useBarchaBolimlar()
  return useMemo(
    () => new Map((data ?? []).map((b) => [b.id, b.name])),
    [data]
  )
}

/** Papka havolasi bosilganda (navigatsiyadan oldin) bo'limlarini yuklab qo'yish */
export function useBolimlarniOldindanYuklash() {
  const supabase = useSupabase()
  const qc = useQueryClient()

  return function (papkaId: string) {
    qc.prefetchQuery({
      queryKey: kalit.bolimlar(papkaId),
      queryFn: () => bolimlarSorovi(supabase, papkaId),
    })
  }
}

export function useBolimYaratish(papkaId: string) {
  const qc = useQueryClient()
  const { id: userId } = useFoydalanuvchi()

  // Generiklar aniq ko'rsatilgan: mutationFn markazda (offline navbat
  // uchun), shuning uchun TS argument turini o'zi topa olmaydi. Bu
  // yerda tipni aniq bog'lamaslik "Bo'lim qo'shilmadi" xatosiga olib
  // kelgandi — chaqiruvchi matn yuborardi, mutationFn esa obyekt
  // kutardi va TypeScript buni sezmasdi.
  return useOutboxMutation<Section, Error, YangiBolim, { oldingi?: Section[] }>({
    mutationKey: MUTATSIYA.bolimYaratish,

    onMutate: async (yangi) => {
      await qc.cancelQueries({ queryKey: kalit.bolimlar(papkaId) })
      const oldingi = qc.getQueryData<Section[]>(kalit.bolimlar(papkaId))

      const vaqtinchalik: Section = {
        id: `vaqtinchalik-${Date.now()}`,
        user_id: userId,
        folder_id: yangi.folder_id,
        name: yangi.name.trim(),
        izoh: yangi.izoh ?? null,
        havola: yangi.havola ?? null,
        sort_order: 999,
        is_collapsed: false,
        created_at: new Date().toISOString(),
      }

      qc.setQueryData<Section[]>(kalit.bolimlar(papkaId), [
        ...(oldingi ?? []),
        vaqtinchalik,
      ])
      return { oldingi }
    },

    onError: (_xato, _yangi, context) => {
      if (context?.oldingi) {
        qc.setQueryData(kalit.bolimlar(papkaId), context.oldingi)
      }
    },

    onSettled: () => {
      qc.invalidateQueries({ queryKey: kalit.bolimlarPrefiks })
    },
  })
}

export function useBolimYangilash(papkaId: string) {
  const qc = useQueryClient()

  return useOutboxMutation<Section, Error, BolimOzgarishi, { oldingi?: Section[] }>({
    mutationKey: MUTATSIYA.bolimYangilash,

    onMutate: async ({ id, ...ozgarish }) => {
      await qc.cancelQueries({ queryKey: kalit.bolimlar(papkaId) })
      const oldingi = qc.getQueryData<Section[]>(kalit.bolimlar(papkaId))
      qc.setQueryData<Section[]>(kalit.bolimlar(papkaId), (eski) =>
        eski?.map((b) => (b.id === id ? { ...b, ...ozgarish } : b))
      )
      return { oldingi }
    },

    onError: (_xato, _args, context) => {
      if (context?.oldingi) {
        qc.setQueryData(kalit.bolimlar(papkaId), context.oldingi)
      }
    },

    onSettled: () => {
      qc.invalidateQueries({ queryKey: kalit.bolimlarPrefiks })
    },
  })
}

/** Bo'limlar (Loyihalar papkasida — loyihalar)ni surib tartiblash */
export function useBolimlarniTartiblash(papkaId: string) {
  const qc = useQueryClient()

  return useOutboxMutation<null, Error, TartibOzgarishi[], { oldingi?: Section[] }>({
    mutationKey: MUTATSIYA.bolimTartibi,

    onMutate: async (ozgarishlar) => {
      await qc.cancelQueries({ queryKey: kalit.bolimlar(papkaId) })
      const oldingi = qc.getQueryData<Section[]>(kalit.bolimlar(papkaId))
      const yangi = new Map(ozgarishlar.map((o) => [o.id, o.sort_order]))

      qc.setQueryData<Section[]>(kalit.bolimlar(papkaId), (eski) =>
        eski
          ?.map((b) => (yangi.has(b.id) ? { ...b, sort_order: yangi.get(b.id)! } : b))
          .sort(
            (a, b) =>
              a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at)
          )
      )
      return { oldingi }
    },

    onError: (_xato, _o, context) => {
      if (context?.oldingi) qc.setQueryData(kalit.bolimlar(papkaId), context.oldingi)
    },

    onSettled: () => {
      if (qc.isMutating({ mutationKey: [...MUTATSIYA.bolimTartibi] }) <= 1) {
        qc.invalidateQueries({ queryKey: kalit.bolimlarPrefiks })
      }
    },
  })
}

export function useBolimOchirish(papkaId: string) {
  const qc = useQueryClient()

  return useOutboxMutation<string, Error, string, { oldingi?: Section[] }>({
    mutationKey: MUTATSIYA.bolimOchirish,

    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: kalit.bolimlar(papkaId) })
      const oldingi = qc.getQueryData<Section[]>(kalit.bolimlar(papkaId))
      qc.setQueryData<Section[]>(kalit.bolimlar(papkaId), (eski) =>
        eski?.filter((b) => b.id !== id)
      )
      return { oldingi }
    },

    onError: (_xato, _id, context) => {
      if (context?.oldingi) {
        qc.setQueryData(kalit.bolimlar(papkaId), context.oldingi)
      }
    },

    onSettled: () => {
      qc.invalidateQueries({ queryKey: kalit.bolimlarPrefiks })
      qc.invalidateQueries({ queryKey: kalit.vazifalar })
    },
  })
}
