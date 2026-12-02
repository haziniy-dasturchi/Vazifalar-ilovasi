'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSupabase } from '@/lib/supabase/use-supabase'
import { useFoydalanuvchi } from '@/components/app/foydalanuvchi'
import { kalit } from './keys'
import { useOutboxMutation } from './outbox-mutatsiya'
import { MUTATSIYA, type YangiPapka } from './mutatsiya-sozlamalari'
import type { TartibOzgarishi } from '@/lib/tartib'
import type { Folder } from '@/types/vazifalar'

/** Papkalar — Kiruvchi doim birinchi, keyin tartib bo'yicha */
export function usePapkalar() {
  const supabase = useSupabase()

  return useQuery({
    queryKey: kalit.papkalar,
    queryFn: async (): Promise<Folder[]> => {
      const { data, error } = await supabase
        .from('folders')
        .select('*')
        .order('is_inbox', { ascending: false })
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true })

      if (error) throw error
      return data ?? []
    },
  })
}

/** Faol (arxivlanmagan) papkalar */
export function useFaolPapkalar() {
  const soz = usePapkalar()
  return {
    ...soz,
    data: soz.data?.filter((p) => !p.is_archived),
  }
}

export function useKiruvchiPapka() {
  const { data } = usePapkalar()
  return data?.find((p) => p.is_inbox) ?? null
}

export function usePapkaYaratish() {
  const supabase = useSupabase()
  const qc = useQueryClient()
  const { id: userId } = useFoydalanuvchi()

  // Generiklar aniq ko'rsatilgan: mutationFn endi markazda (offline
  // navbat uchun), shuning uchun TS qaytish turini o'zi topa olmaydi
  return useOutboxMutation<Folder, Error, YangiPapka, { oldingi?: Folder[] }>({
    mutationKey: MUTATSIYA.papkaYaratish,

    onMutate: async (yangi) => {
      await qc.cancelQueries({ queryKey: kalit.papkalar })
      const oldingi = qc.getQueryData<Folder[]>(kalit.papkalar)

      const vaqtinchalik: Folder = {
        id: `vaqtinchalik-${Date.now()}`,
        user_id: userId,
        name: yangi.name,
        color: yangi.color,
        icon: yangi.icon,
        izoh: yangi.izoh ?? null,
        sort_order: 999,
        is_inbox: false,
        is_projects: false,
        is_archived: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }

      qc.setQueryData<Folder[]>(kalit.papkalar, [...(oldingi ?? []), vaqtinchalik])
      return { oldingi }
    },

    onError: (_xato, _yangi, context) => {
      if (context?.oldingi) qc.setQueryData(kalit.papkalar, context.oldingi)
    },

    onSettled: () => {
      qc.invalidateQueries({ queryKey: kalit.papkalar })
    },
  })
}

type PapkaOzgarishi = Partial<
  Pick<Folder, 'name' | 'color' | 'icon' | 'izoh' | 'is_archived' | 'sort_order'>
>

export function usePapkaYangilash() {
  const supabase = useSupabase()
  const qc = useQueryClient()

  return useOutboxMutation({
    mutationKey: MUTATSIYA.papkaYangilash,

    onMutate: async ({ id, ...ozgarish }: PapkaOzgarishi & { id: string }) => {
      await qc.cancelQueries({ queryKey: kalit.papkalar })
      const oldingi = qc.getQueryData<Folder[]>(kalit.papkalar)

      qc.setQueryData<Folder[]>(kalit.papkalar, (eski) =>
        eski?.map((p) => (p.id === id ? { ...p, ...ozgarish } : p))
      )
      return { oldingi }
    },

    onError: (_xato, _ozgarish, context) => {
      if (context?.oldingi) qc.setQueryData(kalit.papkalar, context.oldingi)
    },

    onSettled: () => {
      qc.invalidateQueries({ queryKey: kalit.papkalar })
    },
  })
}

/** Papkalarni surib tartiblash (Kiruvchi doim birinchi — u surilmaydi) */
export function usePapkalarniTartiblash() {
  const qc = useQueryClient()

  return useOutboxMutation({
    mutationKey: MUTATSIYA.papkaTartibi,

    onMutate: async (ozgarishlar: TartibOzgarishi[]) => {
      await qc.cancelQueries({ queryKey: kalit.papkalar })
      const oldingi = qc.getQueryData<Folder[]>(kalit.papkalar)
      const yangi = new Map(ozgarishlar.map((o) => [o.id, o.sort_order]))

      qc.setQueryData<Folder[]>(kalit.papkalar, (eski) =>
        eski
          ?.map((p) => (yangi.has(p.id) ? { ...p, sort_order: yangi.get(p.id)! } : p))
          // So'rovdagi tartib bilan bir xil: Kiruvchi, keyin sort_order
          .sort(
            (a, b) =>
              Number(b.is_inbox) - Number(a.is_inbox) ||
              a.sort_order - b.sort_order ||
              a.created_at.localeCompare(b.created_at)
          )
      )
      return { oldingi }
    },

    onError: (_xato, _o, context) => {
      if (context?.oldingi) qc.setQueryData(kalit.papkalar, context.oldingi)
    },

    onSettled: () => {
      if (qc.isMutating({ mutationKey: [...MUTATSIYA.papkaTartibi] }) <= 1) {
        qc.invalidateQueries({ queryKey: kalit.papkalar })
      }
    },
  })
}

export function usePapkaOchirish() {
  const supabase = useSupabase()
  const qc = useQueryClient()

  return useOutboxMutation({
    mutationKey: MUTATSIYA.papkaOchirish,

    onMutate: async (id: string) => {
      await qc.cancelQueries({ queryKey: kalit.papkalar })
      const oldingi = qc.getQueryData<Folder[]>(kalit.papkalar)
      qc.setQueryData<Folder[]>(kalit.papkalar, (eski) =>
        eski?.filter((p) => p.id !== id)
      )
      return { oldingi }
    },

    onError: (_xato, _id, context) => {
      if (context?.oldingi) qc.setQueryData(kalit.papkalar, context.oldingi)
    },

    onSettled: () => {
      qc.invalidateQueries({ queryKey: kalit.papkalar })
      qc.invalidateQueries({ queryKey: kalit.vazifalar })
    },
  })
}
