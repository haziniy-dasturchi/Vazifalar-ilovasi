'use client'

import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSupabase } from '@/lib/supabase/use-supabase'
import { useFoydalanuvchi } from '@/components/app/foydalanuvchi'
import { kalit } from './keys'
import type { Section, Task } from '@/types/vazifalar'

/**
 * Papka/loyiha ulashishlari (Todoist'dagi "Share").
 *
 * Jadvalga to'g'ridan-to'g'ri kirish yo'q — hammasi bazadagi
 * SECURITY DEFINER funksiyalar orqali (supabase/migrations/*_ulashish.sql).
 * Generatsiya qilingan tiplarda hali yo'q, shuning uchun bitta tipsiz
 * kirish nuqtasi ishlatiladi.
 */
/** koruvchi — faqat ko'radi; tahrirlovchi — ko'radi, qo'shadi, o'zgartiradi, bajaradi */
export type UlashishRoli = 'koruvchi' | 'tahrirlovchi'

export type Ulashish = {
  id: string
  folder_id: string
  /** null — butun papka ulashilgan; to'lgan — faqat shu loyiha */
  section_id: string | null
  egasi_id: string
  egasi_ismi: string | null
  egasi_email: string | null
  /** null — email hali ro'yxatdan o'tmagan (taklif kutilmoqda) */
  azo_id: string | null
  email: string
  ismi: string | null
  avatar_url: string | null
  rol: UlashishRoli
  created_at: string
}

type Natija = PromiseLike<{ data: unknown; error: { message: string } | null }>

function rpc(supabase: ReturnType<typeof useSupabase>) {
  return (supabase as unknown as { rpc: (n: string, a?: Record<string, unknown>) => Natija }).rpc
    .bind(supabase)
}

/** Men egasi yoki a'zosi bo'lgan barcha ulashishlar (har bir ishtirokchi alohida qator) */
export function useUlashishlar() {
  const supabase = useSupabase()
  return useQuery({
    queryKey: kalit.ulashishlar,
    queryFn: async (): Promise<Ulashish[]> => {
      const { data, error } = await rpc(supabase)('ulashishlar_royxati')
      if (error) throw new Error(error.message)
      return (data ?? []) as Ulashish[]
    },
    staleTime: 60_000,
  })
}

/** Bitta papka (sectionId null) yoki loyiha ishtirokchilari */
export function ulashishIshtirokchilari(
  royxat: Ulashish[] | undefined,
  folderId: string,
  sectionId: string | null
): Ulashish[] {
  return (royxat ?? []).filter(
    (u) => u.folder_id === folderId && u.section_id === sectionId
  )
}

/**
 * Menga ulashilgan papka/loyihada MENING rolim. Egasi bo'lsam yoki
 * ulashilmagan bo'lsa — null (cheklov yo'q).
 */
export function useMeningRolim(
  folderId: string | undefined,
  sectionId: string | null = null
): UlashishRoli | null {
  const { data } = useUlashishlar()
  const { id: men } = useFoydalanuvchi()
  if (!folderId) return null
  const qator = (data ?? []).find(
    (u) =>
      u.azo_id === men &&
      u.egasi_id !== men &&
      u.folder_id === folderId &&
      (sectionId === null ? u.section_id === null : u.section_id === sectionId)
  )
  return qator?.rol ?? null
}

/** Avval taklif qilingan va hamkor emaillari — email maydonidagi tavsiyalar */
export function useUlashishTavsiyalari(yoqilgan = true) {
  const supabase = useSupabase()
  return useQuery({
    queryKey: kalit.ulashishTavsiyalari,
    enabled: yoqilgan,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<{ email: string; ismi: string | null }[]> => {
      const { data, error } = await rpc(supabase)('ulashish_tavsiyalari')
      if (error) throw new Error(error.message)
      return (data ?? []) as { email: string; ismi: string | null }[]
    },
  })
}

/**
 * Ulashilganlik belgisi uchun: qaysi papka va loyihalar boshqalar bilan
 * bo'lishilgan (men egasi bo'lsam ham, a'zo bo'lsam ham).
 */
export function useUlashilganlar() {
  const { data } = useUlashishlar()
  return useMemo(() => {
    const papkalar = new Set<string>()
    const loyihalar = new Set<string>()
    for (const u of data ?? []) {
      if (u.section_id) loyihalar.add(u.section_id)
      else papkalar.add(u.folder_id)
    }
    return { papkalar, loyihalar }
  }, [data])
}

/**
 * Menga ulashilgan LOYIHALAR (boshqa odamning Loyihalar papkasidagi
 * bo'limlar) va ularning vazifalari. Ular mening Loyihalar sahifamda
 * o'zimnikilar bilan birga ko'rsatiladi.
 *
 * Kalitlar `bolimlar`/`vazifalar` prefikslari ostida: mavjud
 * mutatsiyalar shu prefikslarni yangilaydi, shuning uchun ulashilgan
 * loyihada qilingan o'zgarish ham darhol qayta yuklanadi.
 */
export function useMengaUlashilganLoyihalar() {
  const supabase = useSupabase()
  const { id: men } = useFoydalanuvchi()
  const { data: ulashishlar } = useUlashishlar()

  const idlar = useMemo(
    () =>
      [
        ...new Set(
          (ulashishlar ?? [])
            .filter((u) => u.section_id && u.azo_id === men && u.egasi_id !== men)
            .map((u) => u.section_id as string)
        ),
      ].sort(),
    [ulashishlar, men]
  )

  const bolimlar = useQuery({
    queryKey: [...kalit.ulashilganBolimlar, idlar] as const,
    enabled: idlar.length > 0,
    queryFn: async (): Promise<Section[]> => {
      const { data, error } = await supabase
        .from('sections')
        .select('*')
        .in('id', idlar)
        .order('sort_order', { ascending: true })
      if (error) throw error
      return data ?? []
    },
  })

  const vazifalar = useQuery({
    queryKey: [...kalit.ulashilganVazifalar, idlar] as const,
    enabled: idlar.length > 0,
    queryFn: async (): Promise<Task[]> => {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .is('deleted_at', null)
        .in('section_id', idlar)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as Task[]
    },
  })

  return {
    bolimlar: idlar.length > 0 ? (bolimlar.data ?? []) : [],
    vazifalar: idlar.length > 0 ? (vazifalar.data ?? []) : [],
  }
}

function hammasiniYangila(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: kalit.ulashishlar })
  qc.invalidateQueries({ queryKey: kalit.papkalar })
  qc.invalidateQueries({ queryKey: kalit.bolimlarPrefiks })
  qc.invalidateQueries({ queryKey: kalit.vazifalar })
}

/** Email orqali taklif qilish */
export function useUlashishQoshish() {
  const supabase = useSupabase()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: {
      folderId: string
      sectionId: string | null
      email: string
      rol: UlashishRoli
    }) => {
      const { data, error } = await rpc(supabase)('ulashish_qosh', {
        p_folder: a.folderId,
        p_section: a.sectionId,
        p_email: a.email.trim(),
        p_rol: a.rol,
      })
      if (error) throw new Error(error.message)
      return data as string
    },
    onSettled: () => {
      hammasiniYangila(qc)
      qc.invalidateQueries({ queryKey: kalit.ulashishTavsiyalari })
    },
  })
}

/** Egasi ishtirokchi rolini o'zgartiradi (Ko'ruvchi ⇄ Tahrirlovchi) */
export function useUlashishRoli() {
  const supabase = useSupabase()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { id: string; rol: UlashishRoli }) => {
      const { error } = await rpc(supabase)('ulashish_rolini_ozgartir', {
        p_id: a.id,
        p_rol: a.rol,
      })
      if (error) throw new Error(error.message)
    },
    onMutate: async ({ id, rol }) => {
      await qc.cancelQueries({ queryKey: kalit.ulashishlar })
      const oldingi = qc.getQueryData<Ulashish[]>(kalit.ulashishlar)
      qc.setQueryData<Ulashish[]>(kalit.ulashishlar, (e) =>
        e?.map((u) => (u.id === id ? { ...u, rol } : u))
      )
      return { oldingi }
    },
    onError: (_x, _a, ctx) => {
      if (ctx?.oldingi) qc.setQueryData(kalit.ulashishlar, ctx.oldingi)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: kalit.ulashishlar }),
  })
}

/** Egasi — istalgan ishtirokchini olib tashlaydi; a'zo — o'zi chiqib ketadi */
export function useUlashishOlibTashlash() {
  const supabase = useSupabase()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await rpc(supabase)('ulashish_olib_tashla', { p_id: id })
      if (error) throw new Error(error.message)
      return id
    },
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: kalit.ulashishlar })
      const oldingi = qc.getQueryData<Ulashish[]>(kalit.ulashishlar)
      qc.setQueryData<Ulashish[]>(kalit.ulashishlar, (e) => e?.filter((u) => u.id !== id))
      return { oldingi }
    },
    onError: (_x, _id, ctx) => {
      if (ctx?.oldingi) qc.setQueryData(kalit.ulashishlar, ctx.oldingi)
    },
    onSettled: () => hammasiniYangila(qc),
  })
}

// =============================================================
// Mas'ul (vazifa kimga biriktirilgan)
// =============================================================

export type Hamkor = { id: string; nom: string; email: string | null }

/**
 * Men bilan papka/loyiha bo'lishgan barcha odamlar (o'zim ham) — ID
 * bo'yicha. Vazifa qatorida mas'ul ismini ko'rsatish uchun.
 */
export function useHamkorlar(): Map<string, Hamkor> {
  const { data } = useUlashishlar()
  const { id: men, ism, email } = useFoydalanuvchi()
  return useMemo(() => {
    const x = new Map<string, Hamkor>()
    for (const u of data ?? []) {
      if (!x.has(u.egasi_id)) {
        x.set(u.egasi_id, {
          id: u.egasi_id,
          nom: u.egasi_ismi || u.egasi_email || '—',
          email: u.egasi_email,
        })
      }
      if (u.azo_id && !x.has(u.azo_id)) {
        x.set(u.azo_id, { id: u.azo_id, nom: u.ismi || u.email, email: u.email })
      }
    }
    // O'zim — doim profilimdagi ism bilan
    if (x.size > 0) x.set(men, { id: men, nom: ism || email, email })
    return x
  }, [data, men, ism, email])
}

/**
 * Shu papka/loyihadagi vazifaga kim mas'ul bo'la oladi: egasi va
 * TAHRIRLOVCHI a'zolar (bazadagi `masul_bola_oladimi` bilan bir xil
 * qoida). Papka ulashilmagan bo'lsa — bo'sh ro'yxat (tanlagich
 * ko'rinmaydi).
 */
export function useMasulNomzodlari(folderId: string, sectionId: string | null): Hamkor[] {
  const { data } = useUlashishlar()
  const hamkorlar = useHamkorlar()
  return useMemo(() => {
    const qatorlar = (data ?? []).filter(
      (u) =>
        (u.folder_id === folderId && u.section_id === null) ||
        (sectionId !== null && u.section_id === sectionId)
    )
    if (qatorlar.length === 0) return []
    const idlar = new Set<string>([qatorlar[0].egasi_id])
    for (const u of qatorlar) {
      if (u.azo_id && u.rol === 'tahrirlovchi') idlar.add(u.azo_id)
    }
    return [...idlar]
      .map((id) => hamkorlar.get(id))
      .filter((h): h is Hamkor => Boolean(h))
  }, [data, folderId, sectionId, hamkorlar])
}
