'use client'

import { useEffect } from 'react'
import { keepPreviousData, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useSupabase } from '@/lib/supabase/use-supabase'
import { useFoydalanuvchi } from '@/components/app/foydalanuvchi'
import { yangiId } from '@/lib/id'
import { bugunISO, isoGa } from '@/lib/sana'
import { bugunSurildi } from '@/lib/galaba'
import { rruleEskiga, vazifaningKeyingiSanasi } from '@/lib/takrorlanish'
import {
  keyingiTartib,
  type KunTartibOzgarishi,
  type TartibOzgarishi,
} from '@/lib/tartib'
import { kalit } from './keys'
import { useOutboxMutation } from './outbox-mutatsiya'
import {
  MUTATSIYA,
  type HolatHarakati,
  type VazifaOzgarishi,
  type YangiVazifa,
} from './mutatsiya-sozlamalari'
import type { Database } from '@/types/database'
import type { Recurrence, Task } from '@/types/vazifalar'
import { ishSoniyalari } from '@/lib/ish-vaqti'
import {
  hammasiBajardimi,
  holatniBelgila,
  ijroHolati,
  ijrochilarRoyxati,
} from '@/lib/ijrochilar'

/** Barcha vazifa so'rovlari shu ustunlarni qaytaradi */
const USTUNLAR = '*'

type Mijoz = SupabaseClient<Database>

/**
 * "Meniki" filtri — Bugun/Kelgusi/Jarayonda/Kechki reja uchun.
 *
 * Ulashilgan papkada vazifa boshqa odamga biriktirilgan bo'lsa
 * (`masul_id`), u faqat o'sha odamning shaxsiy ro'yxatlarida chiqadi.
 * Biriktirilmagan (null) vazifa hammada ko'rinadi. Papka sahifasi bu
 * filtrsiz — u yerda jamoa barcha ishni ko'radi.
 */
export const menikiFiltri = (men: string) =>
  ijrochilarUstuni
    ? `masul_id.is.null,masul_id.eq.${men},ijrochilar.cs.{${men}}`
    : `masul_id.is.null,masul_id.eq.${men}`

/*
  Bir nechta ijrochi (`20261221090000_vazifa_ijrochilari.sql`): ikkinchi
  ijrochi ham vazifani o'z ro'yxatida ko'rsin — `ijrochilar @> {men}`.

  Ilova bazadan OLDIN chiqishi mumkin (migratsiya qo'lda bajariladi).
  Ustun hali yo'q bo'lsa so'rov "column does not exist" bilan yiqiladi —
  shunda eski filtrga qaytib, qayta so'raymiz va boshqa urinmaymiz.
*/
let ijrochilarUstuni = true

async function ijrochiFiltriBilan<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (xato) {
    const matn = (xato as { message?: string } | null)?.message ?? ''
    if (ijrochilarUstuni && /ijrochilar/.test(matn)) {
      ijrochilarUstuni = false
      return fn()
    }
    throw xato
  }
}

// =============================================================
// So'rov funksiyalari — useQuery va oldindan yuklash (prefetch)
// ikkalasida bir xil mantiq ishlatilishi uchun alohida ajratilgan
// =============================================================

async function papkaVazifalariSorovi(
  supabase: Mijoz,
  papkaId: string
): Promise<Task[]> {
  const { data, error } = await supabase
    .from('tasks')
    .select(USTUNLAR)
    .is('deleted_at', null)
    .eq('folder_id', papkaId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) throw error
  return (data ?? []) as Task[]
}

/**
 * Takrorlanuvchi vazifa bajarilganda server uni DARHOL keyingi sanaga
 * suradi (`status` yana "planned" bo'lib qoladi) — shuning uchun
 * `status === 'done'` bo'yicha qidirish uni hech qachon topmaydi,
 * garchi odam bugun uni bajargan bo'lsa ham.
 *
 * `task_events` jurnalida esa bajarilgan paytdagi "completed" yozuvi
 * saqlanib qoladi (hisobot shu orqali ishlaydi). Shu yozuvlardan
 * foydalanib, bugun bajarilgan-u keyingi sanaga ko'chib ketgan
 * takrorlanuvchi vazifalarni topib olamiz.
 */
async function takrorBugunBajarilganlarSorovi(
  supabase: Mijoz,
  men: string,
  kunBoshi: Date
): Promise<Task[]> {
  const { data: hodisalar, error: hodisaXatosi } = await supabase
    .from('task_events')
    .select('task_id')
    .eq('event', 'completed')
    .gte('created_at', kunBoshi.toISOString())
    .not('task_id', 'is', null)

  if (hodisaXatosi) throw hodisaXatosi

  const idlar = [...new Set((hodisalar ?? []).map((h) => h.task_id as string))]
  if (idlar.length === 0) return []

  const { data, error } = await supabase
    .from('tasks')
    .select(USTUNLAR)
    .is('deleted_at', null)
    .or(menikiFiltri(men))
    .neq('status', 'done')
    .not('rrule', 'is', null)
    .in('id', idlar)

  if (error) throw error
  return (data ?? []) as Task[]
}

function bugungiSorovi(supabase: Mijoz, men: string): Promise<Task[]> {
  return ijrochiFiltriBilan(() => bugungiSoroviXom(supabase, men))
}

async function bugungiSoroviXom(supabase: Mijoz, men: string): Promise<Task[]> {
  const bugun = bugunISO()
  const kunBoshi = new Date()
  kunBoshi.setHours(0, 0, 0, 0)

  const [ochiq, bajarilgan, takrorBajarilgan] = await Promise.all([
    supabase
      .from('tasks')
      .select(USTUNLAR)
      .is('deleted_at', null)
    .or(menikiFiltri(men))
      .neq('status', 'done')
      .lte('due_date', bugun)
      .order('due_date', { ascending: true })
      .order('priority', { ascending: true })
      .order('sort_order', { ascending: true }),
    supabase
      .from('tasks')
      .select(USTUNLAR)
      .is('deleted_at', null)
    .or(menikiFiltri(men))
      .eq('status', 'done')
      .gte('completed_at', kunBoshi.toISOString())
      .order('completed_at', { ascending: false }),
    takrorBugunBajarilganlarSorovi(supabase, men, kunBoshi),
  ])

  if (ochiq.error) throw ochiq.error
  if (bajarilgan.error) throw bajarilgan.error

  return [
    ...(ochiq.data ?? []),
    ...(bajarilgan.data ?? []),
    ...takrorBajarilgan,
  ] as Task[]
}

function jarayondagiSorovi(supabase: Mijoz, men: string): Promise<Task[]> {
  return ijrochiFiltriBilan(() => jarayondagiSoroviXom(supabase, men))
}

async function jarayondagiSoroviXom(supabase: Mijoz, men: string): Promise<Task[]> {
  const { data, error } = await supabase
    .from('tasks')
    .select(USTUNLAR)
    .is('deleted_at', null)
    .or(menikiFiltri(men))
    .eq('status', 'in_progress')
    .order('started_at', { ascending: true })

  if (error) throw error
  return (data ?? []) as Task[]
}

function kelgusiSorovi(supabase: Mijoz, men: string, kunSoni: number): Promise<Task[]> {
  return ijrochiFiltriBilan(() => kelgusiSoroviXom(supabase, men, kunSoni))
}

async function kelgusiSoroviXom(supabase: Mijoz, men: string, kunSoni: number): Promise<Task[]> {
  // Mahalliy sana ishlatiladi: toISOString() UTC beradi va
  // Toshkent vaqti bilan kechasi bir kun farq qilib ketadi.
  const oxiri = new Date()
  oxiri.setDate(oxiri.getDate() + kunSoni)

  const { data, error } = await supabase
    .from('tasks')
    .select(USTUNLAR)
    .is('deleted_at', null)
    .or(menikiFiltri(men))
    .neq('status', 'done')
    .gt('due_date', bugunISO())
    .lte('due_date', isoGa(oxiri))
    .order('due_date', { ascending: true })
    .order('priority', { ascending: true })

  if (error) throw error
  return (data ?? []) as Task[]
}

/**
 * Foydalanuvchining BARCHA kichik vazifalari.
 *
 * Nega bitta umumiy so'rov: "Bugun", "Kelgusi" kabi ro'yxatlar sana
 * bo'yicha tanlaydi, kichik vazifada esa ko'pincha sana yo'q — ular
 * ro'yxatga tushmaydi va ota-vazifa qatorida "0/3" belgisi ham,
 * ochiladigan ro'yxat ham chiqmasdi. Har qator uchun alohida so'rov
 * esa sahifada o'nlab so'rov degani. Kichik vazifalar soni odatda
 * kichik, bittada olinadi va har qanday qator undan o'zinikini oladi.
 */
async function subtasklarSorovi(supabase: Mijoz): Promise<Task[]> {
  const { data, error } = await supabase
    .from('tasks')
    .select(USTUNLAR)
    .is('deleted_at', null)
    .not('parent_id', 'is', null)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) throw error
  return (data ?? []) as Task[]
}

function ertangiSorovi(supabase: Mijoz, men: string): Promise<Task[]> {
  return ijrochiFiltriBilan(() => ertangiSoroviXom(supabase, men))
}

async function ertangiSoroviXom(supabase: Mijoz, men: string): Promise<Task[]> {
  const ertaga = new Date()
  ertaga.setDate(ertaga.getDate() + 1)

  const { data, error } = await supabase
    .from('tasks')
    .select(USTUNLAR)
    .is('deleted_at', null)
    .or(menikiFiltri(men))
    .eq('due_date', isoGa(ertaga))
    .neq('status', 'done')
    .order('due_time', { ascending: true, nullsFirst: false })
    .order('priority', { ascending: true })
    .order('sort_order', { ascending: true })

  if (error) throw error
  return (data ?? []) as Task[]
}

// =============================================================
// So'rovlar
// =============================================================

/** Bitta papkadagi barcha vazifalar (subtasklar bilan) */
export function usePapkaVazifalari(papkaId: string | undefined) {
  const supabase = useSupabase()

  return useQuery({
    queryKey: kalit.papkaVazifalari(papkaId ?? ''),
    enabled: Boolean(papkaId),
    queryFn: () => papkaVazifalariSorovi(supabase, papkaId!),
  })
}

/**
 * Bugungi sahifa: kechikkanlar + bugungilar + bugun bajarilganlar.
 * Hammasi bitta ro'yxatda qaytadi, sahifa o'zi ajratadi.
 */
export function useBugungiVazifalar() {
  const supabase = useSupabase()
  const { id: men } = useFoydalanuvchi()

  return useQuery({
    queryKey: kalit.bugungi(),
    queryFn: () => bugungiSorovi(supabase, men),
  })
}

/** Jarayondagi vazifalar — cheklov yo'q, bir nechtasi bo'lishi mumkin */
export function useJarayondagiVazifalar() {
  const supabase = useSupabase()
  const { id: men } = useFoydalanuvchi()

  return useQuery({
    queryKey: kalit.jarayondagi(),
    queryFn: () => jarayondagiSorovi(supabase, men),
  })
}

/**
 * Kelgusi: bugundan keyingi muddatli ochiq vazifalar.
 *
 * Sukut — 30 kun (asosiy kesh, optimistik yangilanadi). Kalendarda
 * uzoqroq sana tanlansa, kengroq oraliq alohida kalit bilan olinadi;
 * u ham `kalit.vazifalar` ostida, demak har o'zgarishda yangilanadi.
 * Kengaytirilganda eski ro'yxat ko'rinib turadi — sakramaydi.
 */
export function useKelgusiVazifalar(kunSoni = 30) {
  const supabase = useSupabase()
  const { id: men } = useFoydalanuvchi()

  return useQuery({
    queryKey: kunSoni <= 30 ? kalit.kelgusi() : [...kalit.kelgusi(), kunSoni],
    queryFn: () => kelgusiSorovi(supabase, men, Math.max(30, kunSoni)),
    placeholderData: keepPreviousData,
  })
}

/** Barcha kichik vazifalar — qator o'z ota-vazifasinikini shundan oladi */
export function useBarchaSubtasklar() {
  const supabase = useSupabase()

  return useQuery({
    queryKey: kalit.subtasklar(),
    queryFn: () => subtasklarSorovi(supabase),
  })
}

/** Kechki reja: ertangi kunga rejalashtirilgan, hali bajarilmagan vazifalar */
export function useErtangiVazifalar() {
  const supabase = useSupabase()
  const { id: men } = useFoydalanuvchi()

  return useQuery({
    queryKey: kalit.ertangi(),
    queryFn: () => ertangiSorovi(supabase, men),
  })
}

/**
 * Ilova ochilganda asosiy bo'limlarni (Bugun/Jarayonda/Kelgusi) fonda
 * oldindan yuklaydi — foydalanuvchi hali boshqa bo'limga o'tmagan bo'lsa
 * ham, keshda tayyor turadi va o'tish tarmoq kutmasdan, zudlik bilan bo'ladi.
 *
 * Joriy sahifaning so'rovi ustunlik olishi uchun ozgina kechiktirilgan.
 */
/**
 * `men` parametr orqali: hook `Shell`da, `FoydalanuvchiProvider` dan
 * TASHQARIDA chaqiriladi — `useFoydalanuvchi()` bu yerda ishlamaydi.
 */
export function useAsosiyRoyxatlarniOldindanYuklash(men: string | undefined) {
  const supabase = useSupabase()
  const qc = useQueryClient()

  useEffect(() => {
    if (!men) return
    const vaqt = setTimeout(() => {
      qc.prefetchQuery({ queryKey: kalit.bugungi(), queryFn: () => bugungiSorovi(supabase, men) })
      qc.prefetchQuery({ queryKey: kalit.jarayondagi(), queryFn: () => jarayondagiSorovi(supabase, men) })
      qc.prefetchQuery({ queryKey: kalit.kelgusi(), queryFn: () => kelgusiSorovi(supabase, men, 30) })
      qc.prefetchQuery({ queryKey: kalit.subtasklar(), queryFn: () => subtasklarSorovi(supabase) })
    }, 150)

    return () => clearTimeout(vaqt)
  }, [supabase, qc, men])
}

/** Papka sahifasiga o'tishdan oldin (havola bosilganda) vazifalarini yuklab qo'yish */
export function usePapkaniOldindanYuklash() {
  const supabase = useSupabase()
  const qc = useQueryClient()

  return function (papkaId: string) {
    qc.prefetchQuery({
      queryKey: kalit.papkaVazifalari(papkaId),
      queryFn: () => papkaVazifalariSorovi(supabase, papkaId),
    })
  }
}

// =============================================================
// Kesh yordamchilari — optimistik yangilash uchun
// =============================================================

/**
 * `vazifalar` prefiksi ostidagi kesh ro'yxat ekanini tekshiradi.
 *
 * Nega kerak: prefiks ostiga ro'yxat bo'lmagan qiymat tushib qolsa
 * (masalan, xulosaviy obyekt), `.map()` xato berib, BUTUN mutatsiya
 * yiqilardi — foydalanuvchi "o'zgarish saqlanmadi" ni ko'rardi,
 * garchi server hech narsa demagan bo'lsa ham.
 */
function royxatmi(qiymat: unknown): qiymat is Task[] {
  return Array.isArray(qiymat)
}

/** Keshdagi barcha vazifa ro'yxatlarida bitta vazifani yangilash */
function keshdaYangila(qc: QueryClient, id: string, ozgarish: Partial<Task>) {
  qc.setQueriesData<Task[]>({ queryKey: kalit.vazifalar }, (eski) =>
    royxatmi(eski) ? eski.map((v) => (v.id === id ? { ...v, ...ozgarish } : v)) : eski
  )
}

/**
 * Vazifaning barcha darajadagi avlodlari (bolasi, nevarasi ...) — keshdagi
 * barcha ro'yxatlardan. Kichik vazifalar 4 darajagacha ichma-ich bo'ladi.
 */
function avlodIdlari(qc: QueryClient, id: string): Set<string> {
  const bolalari = new Map<string, string[]>()
  for (const [, royxat] of qc.getQueriesData<Task[]>({ queryKey: kalit.vazifalar })) {
    if (!royxatmi(royxat)) continue
    for (const v of royxat) {
      if (!v.parent_id) continue
      const r = bolalari.get(v.parent_id)
      if (r) { if (!r.includes(v.id)) r.push(v.id) } else bolalari.set(v.parent_id, [v.id])
    }
  }
  const natija = new Set<string>()
  const navbat = [...(bolalari.get(id) ?? [])]
  while (navbat.length > 0) {
    const v = navbat.pop()!
    if (natija.has(v)) continue
    natija.add(v)
    navbat.push(...(bolalari.get(v) ?? []))
  }
  return natija
}

/** Keshdagi barcha ro'yxatlardan vazifani (va uning barcha avlodini) olib tashlash */
function keshdanOlib(qc: QueryClient, id: string) {
  const avlod = avlodIdlari(qc, id)
  qc.setQueriesData<Task[]>({ queryKey: kalit.vazifalar }, (eski) =>
    royxatmi(eski) ? eski.filter((v) => v.id !== id && !avlod.has(v.id)) : eski
  )
}

/** Keshdagi holatni saqlab qo'yish (xato bo'lsa qaytarish uchun) */
function keshNusxasi(qc: QueryClient) {
  return qc.getQueriesData<Task[]>({ queryKey: kalit.vazifalar })
}

function keshniTikla(
  qc: QueryClient,
  nusxa: ReturnType<typeof keshNusxasi> | undefined
) {
  if (!nusxa) return
  for (const [key, data] of nusxa) {
    qc.setQueryData(key, data)
  }
}

function vazifalarniYangilash(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: kalit.vazifalar })
}

// =============================================================
// "Aqlli" ro'yxatlar (bugun/jarayonda/kelgusi/ertangi) — holat yoki
// sana o'zgarsa, vazifa ulardan BIRIDAN IKKINCHISIGA "ko'chishi"
// kerak. `keshdaYangila` buni qilolmaydi — u faqat allaqachon
// ro'yxatda turgan yozuvning MAYDONLARINI yangilaydi, uni ro'yxatga
// qo'shmaydi yoki ro'yxatdan chiqarmaydi.
//
// Internet bor paytda bu sezilmasdi: `onSettled` darhol serverdan
// haqiqiy ro'yxatni qayta yuklardi (bir necha yuz millisekundda).
// Internetsiz esa bu so'rov HECH QACHON tugamaydi (mutatsiya "pauza"da
// turadi, `onSettled` ham chaqirilmaydi), shuning uchun noto'g'ri
// ro'yxat cheksiz vaqt ko'rinib qoladi — masalan "Jarayonda"
// sahifasiga o'tkazilgan vazifa u yerda ko'rinmaydi, "rejaga
// qaytarilgan" vazifa esa o'sha sahifada osilib qolaveradi.
// =============================================================

function jarayondaMi(v: Pick<Task, 'status'>) {
  return v.status === 'in_progress'
}

function bugundaMi(v: Pick<Task, 'status' | 'due_date' | 'completed_at'>) {
  if (v.status === 'done') {
    return Boolean(v.completed_at) && v.completed_at!.slice(0, 10) === bugunISO()
  }
  return Boolean(v.due_date) && v.due_date! <= bugunISO()
}

function kelgusidaMi(v: Pick<Task, 'status' | 'due_date'>) {
  return v.status !== 'done' && Boolean(v.due_date) && v.due_date! > bugunISO()
}

function ertangaMi(v: Pick<Task, 'status' | 'due_date'>) {
  const ertaga = new Date()
  ertaga.setDate(ertaga.getDate() + 1)
  return v.status !== 'done' && v.due_date === isoGa(ertaga)
}

/** Bitta ro'yxatda vazifani qo'shadi/yangilaydi (tegishli bo'lsa) yoki olib tashlaydi (bo'lmasa) */
function royxatdaKochir(
  qc: QueryClient,
  queryKey: readonly unknown[],
  vazifa: Task,
  tegishlimi: boolean
) {
  qc.setQueryData<Task[]>(queryKey as unknown as readonly unknown[], (eski) => {
    if (!royxatmi(eski)) return eski
    const bor = eski.some((v) => v.id === vazifa.id)
    if (tegishlimi) {
      return bor
        ? eski.map((v) => (v.id === vazifa.id ? vazifa : v))
        : [...eski, vazifa]
    }
    return bor ? eski.filter((v) => v.id !== vazifa.id) : eski
  })
}

/** Keshdagi istalgan ro'yxatdan vazifaning TO'LIQ (oxirgi ma'lum) nusxasini topadi */
function joriyVazifa(qc: QueryClient, id: string): Task | undefined {
  for (const [, data] of qc.getQueriesData<Task[]>({ queryKey: kalit.vazifalar })) {
    const topilgan = royxatmi(data) ? data.find((v) => v.id === id) : undefined
    if (topilgan) return topilgan
  }
  return undefined
}

/**
 * Holat yoki sana o'zgarganda "aqlli" ro'yxatlarni (va papka
 * o'zgargan bo'lsa — papka ro'yxatini ham) to'g'rilaydi.
 * `keshdaYangila`dan KEYIN chaqiriladi — u maydonlarni yangilaydi,
 * bu funksiya esa ro'yxatga qo'shish/chiqarishni bajaradi.
 */
function royxatlarniKochir(qc: QueryClient, eski: Task | undefined, yangi: Task) {
  royxatdaKochir(qc, kalit.jarayondagi(), yangi, jarayondaMi(yangi))
  royxatdaKochir(qc, kalit.bugungi(), yangi, bugundaMi(yangi))
  royxatdaKochir(qc, kalit.kelgusi(), yangi, kelgusidaMi(yangi))
  royxatdaKochir(qc, kalit.ertangi(), yangi, ertangaMi(yangi))

  if (eski && eski.folder_id !== yangi.folder_id) {
    royxatdaKochir(qc, kalit.papkaVazifalari(eski.folder_id), yangi, false)
    royxatdaKochir(qc, kalit.papkaVazifalari(yangi.folder_id), yangi, true)
  }
}

// =============================================================
// O'zgartirishlar
// =============================================================

export type { YangiVazifa }

/**
 * Yangi vazifaning qardoshlari (bir ro'yxatda turadiganlari) keshdan:
 * kichik vazifa — o'sha ota-vazifaning boshqa kichik vazifalari;
 * oddiy vazifa — o'sha papka va bo'limdagi ota-vazifalar.
 * Kesh yuklanmagan bo'lsa — `undefined`.
 */
function qardoshlar(qc: QueryClient, yangi: YangiVazifa): Task[] | undefined {
  if (yangi.parent_id) {
    return qc
      .getQueryData<Task[]>(kalit.subtasklar())
      ?.filter((v) => v.parent_id === yangi.parent_id)
  }
  return qc
    .getQueryData<Task[]>(kalit.papkaVazifalari(yangi.folder_id))
    ?.filter(
      (v) => v.parent_id === null && v.section_id === (yangi.section_id ?? null)
    )
}

export function useVazifaYaratish() {
  const supabase = useSupabase()
  const qc = useQueryClient()
  const { id: userId } = useFoydalanuvchi()

  const mutatsiya = useOutboxMutation({
    mutationKey: MUTATSIYA.vazifaYaratish,

    onMutate: async (yangi: YangiVazifa) => {
      await qc.cancelQueries({ queryKey: kalit.vazifalar })
      const nusxa = keshNusxasi(qc)

      const holat = yangi.status ?? 'planned'
      const hozir = new Date().toISOString()

      const vaqtinchalik: Task = {
        // ID brauzerda yaratiladi — chaqiruvchi bermagan bo'lsa ham
        id: yangi.id ?? yangiId(),
        user_id: userId,
        folder_id: yangi.folder_id,
        section_id: yangi.section_id ?? null,
        parent_id: yangi.parent_id ?? null,
        masul_id: yangi.ijrochilar?.[0] ?? yangi.masul_id ?? null,
        ijrochilar: yangi.ijrochilar ?? (yangi.masul_id ? [yangi.masul_id] : []),
        ijro_holati: {},
        title: yangi.title.trim(),
        description: yangi.description ?? null,
        status: holat,
        progress: yangi.progress ?? 0,
        priority: yangi.priority ?? 4,
        due_date: yangi.due_date ?? null,
        due_time: yangi.due_time ?? null,
        deadline: null,
        rrule: yangi.rrule ?? null,
        rrule_start: yangi.rrule_start ?? null,
        rrule_from_completion: yangi.rrule_from_completion ?? false,
        // Eski ustun serverda `rrule` dan hisoblanadi; keshdagi
        // qator ham shunga mos bo'lsin
        recurrence: rruleEskiga(yangi.rrule ?? null) as Task['recurrence'],
        sort_order: yangi.sort_order ?? 0,
        kun_tartibi: null,
        started_at: holat === 'in_progress' ? hozir : null,
        completed_at: null,
        spent_seconds: 0,
        // Faqat takrorlanuvchi vazifa bajarilganda to'ladi
        prev_due_date: null,
        notified_at: null,
        deleted_at: null,
        created_at: hozir,
        updated_at: hozir,
      }

      // Yangi vazifa faqat mos ro'yxatlarga qo'shiladi
      qc.setQueryData<Task[]>(
        kalit.papkaVazifalari(yangi.folder_id),
        (eski) => (eski ? [...eski, vaqtinchalik] : eski)
      )
      if (vaqtinchalik.parent_id) {
        qc.setQueryData<Task[]>(kalit.subtasklar(), (eski) =>
          eski ? [...eski, vaqtinchalik] : eski
        )
      }
      if (vaqtinchalik.due_date && vaqtinchalik.due_date <= bugunISO()) {
        qc.setQueryData<Task[]>(kalit.bugungi(), (eski) =>
          eski ? [...eski, vaqtinchalik] : eski
        )
      }
      // "Jarayonda" sahifasidan qo'shilgan vazifa shu ro'yxatda darhol
      // ko'rinishi kerak — aks holda foydalanuvchi qo'shgan ishini
      // server javob bergunicha ko'rmay turadi (offline bo'lsa — umuman)
      if (holat === 'in_progress') {
        qc.setQueryData<Task[]>(kalit.jarayondagi(), (eski) =>
          eski ? [...eski, vaqtinchalik] : eski
        )
      }

      return { nusxa }
    },

    onError: (_xato, _yangi, context) => keshniTikla(qc, context?.nusxa),
    onSettled: () => vazifalarniYangilash(qc),
  })

  /*
    `sort_order` chaqiruvchidan emas, shu yerda — keshdan to'ldiriladi.
    U `onMutate` da emas, YUBORILADIGAN argumentga yozilishi shart:
    offline navbatdagi yozuv serverga aynan shu argument bilan boradi.
  */
  const tartibBilan = (yangi: YangiVazifa): YangiVazifa =>
    yangi.sort_order !== undefined
      ? yangi
      : { ...yangi, sort_order: keyingiTartib(qardoshlar(qc, yangi)) }

  return {
    ...mutatsiya,
    mutate: ((yangi, opts) =>
      mutatsiya.mutate(tartibBilan(yangi), opts)) as typeof mutatsiya.mutate,
    mutateAsync: ((yangi, opts) =>
      mutatsiya.mutateAsync(tartibBilan(yangi), opts)) as typeof mutatsiya.mutateAsync,
  }
}

/**
 * "Aqlli" ro'yxatlarda (Bugun, Jarayonda, Kelgusi, Kechki reja) surish.
 * `kun_tartibi` papkadagi `sort_order`ga tegmaydi — "Bugun"dagi surish
 * papkalardagi tartibni buzmaydi.
 */
export function useVazifalarniKunBoyichaTartiblash() {
  const qc = useQueryClient()

  return useOutboxMutation({
    mutationKey: MUTATSIYA.vazifaKunTartibi,

    onMutate: async (ozgarishlar: KunTartibOzgarishi[]) => {
      await qc.cancelQueries({ queryKey: kalit.vazifalar })
      const nusxa = keshNusxasi(qc)
      const yangi = new Map(ozgarishlar.map((o) => [o.id, o.kun_tartibi]))
      qc.setQueriesData<Task[]>({ queryKey: kalit.vazifalar }, (eski) =>
        royxatmi(eski)
          ? eski.map((v) =>
              yangi.has(v.id) ? { ...v, kun_tartibi: yangi.get(v.id)! } : v
            )
          : eski
      )
      return { nusxa }
    },

    onError: (_xato, _o, context) => keshniTikla(qc, context?.nusxa),
    onSettled: () => {
      if (qc.isMutating({ mutationKey: [...MUTATSIYA.vazifaKunTartibi] }) <= 1) {
        vazifalarniYangilash(qc)
      }
    },
  })
}

/**
 * Surib tartiblash. Chaqiruvchi ro'yxatning yangi tartibidan
 * `tartibOzgarishlari()` bilan faqat o'zgargan qatorlarni beradi.
 * Kesh darhol yangilanadi — element qo'yib yuborilgan joyida qoladi,
 * server javobini kutmaydi (internetsiz ham).
 */
export function useVazifalarniTartiblash() {
  const qc = useQueryClient()

  return useOutboxMutation({
    mutationKey: MUTATSIYA.vazifaTartibi,

    onMutate: async (ozgarishlar: TartibOzgarishi[]) => {
      await qc.cancelQueries({ queryKey: kalit.vazifalar })
      const nusxa = keshNusxasi(qc)
      const yangi = new Map(ozgarishlar.map((o) => [o.id, o.sort_order]))
      qc.setQueriesData<Task[]>({ queryKey: kalit.vazifalar }, (eski) =>
        royxatmi(eski)
          ? eski.map((v) =>
              yangi.has(v.id) ? { ...v, sort_order: yangi.get(v.id)! } : v
            )
          : eski
      )
      return { nusxa }
    },

    onError: (_xato, _o, context) => keshniTikla(qc, context?.nusxa),
    // Faqat oxirgi surish tugaganda (izoh: mutatsiya-sozlamalari.ts)
    onSettled: () => {
      if (qc.isMutating({ mutationKey: [...MUTATSIYA.vazifaTartibi] }) <= 1) {
        vazifalarniYangilash(qc)
      }
    },
  })
}


export function useVazifaYangilash() {
  const supabase = useSupabase()
  const qc = useQueryClient()

  return useOutboxMutation({
    mutationKey: MUTATSIYA.vazifaYangilash,

    onMutate: async ({
      id,
      // Konflikt qoidasi uchun yuboriladi, keshga yozilmaydi
      mijozVaqti: _mijozVaqti,
      ...ozgarish
    }: VazifaOzgarishi & { id: string; mijozVaqti?: string }) => {
      await qc.cancelQueries({ queryKey: kalit.vazifalar })
      const nusxa = keshNusxasi(qc)
      const eskiVazifa = joriyVazifa(qc, id)
      // Sana yoki vaqt o'zgarsa — qo'lda qo'yilgan o'rni bekor (bazada
      // ham trigger shunday qiladi): vazifa yangi vaqtiga mos joyga o'tadi
      const vaqtOzgardi =
        eskiVazifa &&
        (('due_date' in ozgarish && ozgarish.due_date !== eskiVazifa.due_date) ||
          ('due_time' in ozgarish && ozgarish.due_time !== eskiVazifa.due_time))
      const keshOzgarishi: Partial<Task> = vaqtOzgardi
        ? { ...(ozgarish as Partial<Task>), kun_tartibi: null }
        : (ozgarish as Partial<Task>)
      // Bugungi/kechikkan ish keyingi kunga surildi — bugungi "maqsadga
      // erishdingiz" tabrigi endi halol bo'lmaydi (lib/galaba.ts)
      if (
        eskiVazifa?.due_date &&
        eskiVazifa.status !== 'done' &&
        eskiVazifa.due_date <= bugunISO() &&
        'due_date' in ozgarish &&
        (ozgarish.due_date == null || ozgarish.due_date > bugunISO())
      ) {
        bugunSurildi()
      }
      keshdaYangila(qc, id, keshOzgarishi)
      if (eskiVazifa) royxatlarniKochir(qc, eskiVazifa, { ...eskiVazifa, ...keshOzgarishi })
      // Boshqa vazifa ichiga (yoki undan tashqariga) surildi — umumiy
      // kichik vazifalar keshi faqat ota-vazifasi borlarni saqlaydi
      if ('parent_id' in ozgarish && eskiVazifa) {
        const yangi = { ...eskiVazifa, ...ozgarish } as Task
        qc.setQueryData<Task[]>(kalit.subtasklar(), (eski) => {
          if (!eski) return eski
          const qolgan = eski.filter((v) => v.id !== id)
          return yangi.parent_id ? [...qolgan, yangi] : qolgan
        })
      }
      return { nusxa }
    },

    onError: (_xato, _ozgarish, context) => keshniTikla(qc, context?.nusxa),
    onSettled: () => vazifalarniYangilash(qc),
  })
}

export function useVazifaOchirish() {
  const supabase = useSupabase()
  const qc = useQueryClient()

  return useOutboxMutation({
    mutationKey: MUTATSIYA.vazifaOchirish,

    onMutate: async (id: string) => {
      await qc.cancelQueries({ queryKey: kalit.vazifalar })
      const nusxa = keshNusxasi(qc)
      keshdanOlib(qc, id)
      return { nusxa }
    },

    onError: (_xato, _id, context) => keshniTikla(qc, context?.nusxa),
    onSettled: () => vazifalarniYangilash(qc),
  })
}

// -------------------------------------------------------------
// Holat o'zgarishlari — barchasi RPC orqali
// -------------------------------------------------------------


/** Optimistik ko'rinish uchun kutilayotgan holat */
const KUTILGAN_HOLAT: Record<HolatHarakati, Task['status']> = {
  boshlash: 'in_progress',
  rejaga: 'planned',
  bajarish: 'done',
  qaytarish: 'planned',
}

export function useVazifaHolati() {
  const supabase = useSupabase()
  const qc = useQueryClient()
  const { id: men } = useFoydalanuvchi()

  return useOutboxMutation({
    mutationKey: MUTATSIYA.vazifaHolati,

    onMutate: async ({
      id,
      harakat,
      subtasklarBilan,
      keyingiSana = null,
      ijrochi = false,
    }: {
      id: string
      harakat: HolatHarakati
      subtasklarBilan?: boolean
      /** Takrorlanuvchi vazifaning keyingi sanasi (mijozda hisoblangan) */
      keyingiSana?: string | null
      /** Ko'p ijrochili vazifada faqat o'z qismim (`lib/ijrochilar.ts`) */
      ijrochi?: boolean
    }) => {
      await qc.cancelQueries({ queryKey: kalit.vazifalar })
      const nusxa = keshNusxasi(qc)
      const eskiVazifa = joriyVazifa(qc, id)
      const hozir = new Date().toISOString()

      /*
        Ko'p ijrochi: avval faqat MENING belgim qo'yiladi/olinadi.
        Vazifaning o'zi faqat hamma bajarganda yopiladi (yoki yopiq
        vazifadan kimdir belgisini olsa — qayta ochiladi); qolgan
        hollarda holat o'zgarmaydi — server ham shunday qiladi.
      */
      let yangiIjro: Task['ijro_holati'] | undefined
      if (ijrochi && eskiVazifa && (harakat === 'bajarish' || harakat === 'qaytarish')) {
        const h = holatniBelgila(ijroHolati(eskiVazifa), men, harakat === 'bajarish', hozir)
        yangiIjro = h
        const vazifaOzgaradi =
          harakat === 'bajarish'
            ? hammasiBajardimi(ijrochilarRoyxati(eskiVazifa), h)
            : eskiVazifa.status === 'done'
        if (!vazifaOzgaradi) {
          keshdaYangila(qc, id, { ijro_holati: h })
          return { nusxa }
        }
        // Takrorlanuvchi keyingi galga suriladi — hamma yana boshidan
        if (harakat === 'bajarish' && keyingiSana) yangiIjro = {}
      }
      const holat = KUTILGAN_HOLAT[harakat]

      const ozgarish: Partial<Task> = {
        status: holat,
        completed_at: holat === 'done' ? hozir : null,
        ...(yangiIjro !== undefined ? { ijro_holati: yangiIjro } : {}),
      }
      // started_at faqat boshlanganda yoziladi; boshqa holatda tegilmaydi
      if (holat === 'in_progress') ozgarish.started_at = hozir
      // Jarayondan chiqsa — o'tgan vaqt jamg'armaga qo'shiladi (bazadagi
      // `tasks_ish_vaqti` trigger bilan bir xil), taymer to'xtab qoladi
      if (eskiVazifa?.status === 'in_progress' && holat !== 'in_progress') {
        ozgarish.spent_seconds = ishSoniyalari(
          eskiVazifa.spent_seconds,
          eskiVazifa.started_at,
          true
        )
      }
      // Foiz bazadagi trigger bilan bir xil yuritiladi, shunda doiradagi
      // "suv" darhol to'g'ri ko'rinadi va serverdan kelgach sakramaydi
      if (harakat === 'bajarish') ozgarish.progress = 100
      if (harakat === 'qaytarish') ozgarish.progress = 0

      /*
        Takrorlanuvchi vazifa bajarilganda server uni keyingi sanaga
        suradi va "planned" ga qaytaradi. Internet yo'q paytda server
        javobi umuman kelmaydi, shuning uchun o'sha natijani shu
        yerda — keshda — darhol chizamiz. Aks holda offline bajarilgan
        takrorlanuvchi vazifa "bajarildi" bo'lib qotib qolardi.

        `deadline` ataylab tegilmaydi: uni server siljitadi va
        interfeysda ko'rinmaydi.
      */
      if (harakat === 'bajarish' && keyingiSana) {
        ozgarish.status = 'planned'
        ozgarish.due_date = keyingiSana
        ozgarish.progress = 0
        ozgarish.completed_at = null
        ozgarish.started_at = null
        ozgarish.spent_seconds = 0
        // Bekor qilinsa shu sanaga qaytariladi — serverda ham
        // shunday yoziladi. Internetsiz bajarib, keyin darhol
        // bekor qilish uchun ham shart.
        ozgarish.prev_due_date = eskiVazifa?.due_date ?? null
      }

      /*
        BEKOR QILISH ikki xil bo'ladi:

        * oddiy vazifa — holati "done", uni "planned" ga qaytarish
          kifoya (yuqoridagi `status` o'zgarishi);
        * takrorlanuvchi — bajarilgan zahoti keyingi sanaga surilgan
          va holati allaqachon "planned". Uni "qaytarish" aslida
          SANANI orqaga olish demak.

        `prev_due_date` bo'sh bo'lishi mumkin: bu imkoniyat
        qo'shilishidan oldin bajarilgan vazifalarda u yo'q. O'shanda
        server oxirgi "bajarildi" hodisasining kuniga qaytaradi —
        bu yerda esa u deyarli har doim bugun bo'ladi.
      */
      if (harakat === 'qaytarish') {
        ozgarish.prev_due_date = null
        if (eskiVazifa && eskiVazifa.status !== 'done') {
          ozgarish.due_date = eskiVazifa.prev_due_date ?? bugunISO()
          ozgarish.started_at = null
        }
      }

      keshdaYangila(qc, id, ozgarish)
      if (eskiVazifa) royxatlarniKochir(qc, eskiVazifa, { ...eskiVazifa, ...ozgarish })

      // Barcha darajadagi kichik vazifalar (server ham shunday qiladi)
      const avlod = harakat === 'bajarish' ? avlodIdlari(qc, id) : new Set<string>()

      if (harakat === 'bajarish' && subtasklarBilan && !keyingiSana) {
        qc.setQueriesData<Task[]>({ queryKey: kalit.vazifalar }, (eski) =>
          !royxatmi(eski) ? eski : eski.map((v) =>
            avlod.has(v.id) && v.status !== 'done'
              ? { ...v, status: 'done', progress: 100, completed_at: hozir }
              : v
          )
        )
      }

      /*
        Takrorlanuvchi ota-vazifa bajarilganda server uning kichik
        vazifalarini yangi takrorlanish uchun QAYTA OCHADI
        (`complete_task`). Keshda ham shunday — aks holda internetsiz
        bajarilganda kichik vazifalar "bajarilgan" bo'lib qolardi.
      */
      if (harakat === 'bajarish' && keyingiSana) {
        qc.setQueriesData<Task[]>({ queryKey: kalit.vazifalar }, (eski) =>
          !royxatmi(eski) ? eski : eski.map((v) =>
            avlod.has(v.id) && v.status !== 'planned'
              ? { ...v, status: 'planned', progress: 0, completed_at: null, started_at: null, spent_seconds: 0 }
              : v
          )
        )
      }

      return { nusxa }
    },

    onSuccess: (vazifa: Task | undefined) => {
      // Takrorlanuvchi vazifa serverda keyingi sanaga suriladi —
      // serverdan kelgan qator bilan almashtiramiz
      if (vazifa?.id) {
        const eskiVazifa = joriyVazifa(qc, vazifa.id)
        keshdaYangila(qc, vazifa.id, vazifa)
        royxatlarniKochir(qc, eskiVazifa, vazifa)
      }
    },

    onError: (_xato, _args, context) => keshniTikla(qc, context?.nusxa),
    onSettled: () => vazifalarniYangilash(qc),
  })
}
