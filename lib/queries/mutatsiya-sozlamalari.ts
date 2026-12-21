'use client'

import type { QueryClient } from '@tanstack/react-query'
import { createClient, faolSessiya } from '@/lib/supabase/client'
import {
  TarmoqXatosi,
  navbatRetry,
  navbatRetryDelay,
  serverYetibBoradimi,
} from '@/lib/aloqa'
import { rruleEskiga } from '@/lib/takrorlanish'
import { kalit } from './keys'
import type { Folder, Section, Task, Theme } from '@/types/vazifalar'
import type { Json } from '@/types/database'
import type { KunTartibOzgarishi, TartibOzgarishi } from '@/lib/tartib'

/**
 * Offline yozishning yuragi.
 *
 * Muammo: internet yo'q paytda qilingan o'zgarish (vazifa qo'shish,
 * bajarildi deb belgilash...) React Query'da "to'xtatilgan" holatda
 * turadi. Agar ilova o'sha paytda butunlay yopilsa, o'zgarish
 * yo'qolardi — foydalanuvchi uchun bu ishonchni yo'qotish demak.
 *
 * Yechim (TanStack'ning rasmiy offline-first naqshi): har bir
 * mutatsiyaga barqaror NOM beriladi va uning bajaruvchi funksiyasi
 * shu yerda — React'dan tashqarida — ro'yxatdan o'tkaziladi. Shunda
 * to'xtab qolgan yozuvlar IndexedDB'ga saqlanadi, ilova qayta
 * ochilganda nomi bo'yicha o'z funksiyasini topadi va aloqa
 * tiklanishi bilan serverga yuboriladi.
 *
 * MUHIM: bu yerdagi funksiyalar hook ishlatmaydi va yopilgan
 * o'zgaruvchilarga tayanmaydi — aks holda qayta tiklangandan keyin
 * ishlamay qolardi. Foydalanuvchi id'si sessiyadan olinadi.
 */

/** Offline navbatning yagona scope'i — yozuvlar shu tartibda yuboriladi */
export const OUTBOX_SCOPE = 'outbox'

export const MUTATSIYA = {
  profilYangilash: ['mutatsiya', 'profil', 'yangilash'] as const,
  vazifaYaratish: ['mutatsiya', 'vazifa', 'yaratish'] as const,
  vazifaYangilash: ['mutatsiya', 'vazifa', 'yangilash'] as const,
  vazifaOchirish: ['mutatsiya', 'vazifa', 'ochirish'] as const,
  vazifaHolati: ['mutatsiya', 'vazifa', 'holat'] as const,
  papkaYaratish: ['mutatsiya', 'papka', 'yaratish'] as const,
  papkaYangilash: ['mutatsiya', 'papka', 'yangilash'] as const,
  papkaOchirish: ['mutatsiya', 'papka', 'ochirish'] as const,
  bolimYaratish: ['mutatsiya', 'bolim', 'yaratish'] as const,
  bolimYangilash: ['mutatsiya', 'bolim', 'yangilash'] as const,
  bolimOchirish: ['mutatsiya', 'bolim', 'ochirish'] as const,
  // Surib tartiblash — bitta surish = bitta yozuv (bir nechta qator)
  vazifaTartibi: ['mutatsiya', 'vazifa', 'tartib'] as const,
  /** Bugun/Jarayonda/Kelgusi/Kechki reja dagi tartib (`kun_tartibi`) */
  vazifaKunTartibi: ['mutatsiya', 'vazifa', 'kun-tartibi'] as const,
  papkaTartibi: ['mutatsiya', 'papka', 'tartib'] as const,
  bolimTartibi: ['mutatsiya', 'bolim', 'tartib'] as const,
}

/** Sessiyadagi foydalanuvchi id — tarmoqsiz, saqlangan sessiyadan */
async function foydalanuvchiId(): Promise<string> {
  // getSession emas: xotirada sessiya yo'qolgan bo'lsa (token yangilanishi
  // yiqilgan), faolSessiya uni telefondagi refresh token bilan tiklaydi
  const sessiya = await faolSessiya()
  const id = sessiya?.user?.id
  if (!id) {
    /*
      Sessiya tiklanmadi. Ko'pincha sabab — token yangilash so'rovi
      serverga yetib bormagani (aloqa yo'q). Bu holda yozuv xato bo'lib
      tashlanmasligi, navbatda kutib turishi kerak.
    */
    if (!(await serverYetibBoradimi())) throw new TarmoqXatosi()
    throw new Error('Sessiya topilmadi')
  }
  return id
}

export type YangiVazifa = {
  /**
   * Brauzerda yaratilgan ID.
   *
   * Nega mijozda: internet yo'q paytda server id bermaydi, demak
   * endigina qo'shilgan vazifani tahrirlab ham, o'chirib ham
   * bo'lmasdi. ID oldindan ma'lum bo'lsa, vazifa tug'ilgan zahoti
   * to'laqonli bo'ladi.
   */
  id?: string
  folder_id: string
  section_id?: string | null
  parent_id?: string | null
  title: string
  /** Ixtiyoriy izoh. Bo'sh matn emas, NULL saqlanadi. */
  description?: string | null
  due_date?: string | null
  due_time?: string | null
  /** RFC 5545 RRULE matni (DTSTART'siz) */
  rrule?: string | null
  /** Qoida boshlangan sana — COUNT va UNTIL shundan sanaladi */
  rrule_start?: string | null
  rrule_from_completion?: boolean
  priority?: 1 | 2 | 3 | 4
  /** 0, 10 ... 100. 100 berilsa baza triggeri vazifani "done" qiladi */
  progress?: number
  /**
   * Boshlang'ich holat. Berilmasa — 'planned'.
   *
   * Nega yaratishning o'zida: "Jarayonda" sahifasidan qo'shilgan vazifa
   * darhol boshlangan bo'lishi kerak. Avval buni ikki qadamda qilishga
   * urinilgandi — avval yaratish, keyin `onSuccess` ichida "boshlash"
   * RPC'si. Lekin ilova offline ishlaydi: internet yo'q paytda
   * `onSuccess` umuman chaqirilmaydi va vazifa 'planned' bo'lib qolardi.
   * Bitta amalda yuborilganda esa u navbatga butun holda tushadi.
   */
  status?: Task['status']
  /**
   * Qo'lda tartib. Hook (`useVazifaYaratish`) keshdagi qardoshlarga
   * qarab o'zi to'ldiradi: tartiblangan ro'yxatda — oxiriga.
   */
  sort_order?: number
  /** Ulashilgan papkada — kimga biriktirilgan (null/yo'q — hech kimga) */
  masul_id?: string | null
  /**
   * Bir nechta ijrochi (2+ — har biri bajaradi). Faqat bazada ustun
   * borligi ma'lum bo'lganda yuboriladi (`lib/ijrochilar.ts`).
   */
  ijrochilar?: string[]
}

export type VazifaOzgarishi = Partial<
  Pick<
    Task,
    | 'title'
    | 'description'
    | 'priority'
    | 'progress'
    | 'due_date'
    | 'due_time'
    | 'deadline'
    | 'rrule'
    | 'rrule_start'
    | 'rrule_from_completion'
    | 'folder_id'
    | 'section_id'
    | 'sort_order'
    | 'parent_id'
    | 'masul_id'
    | 'ijrochilar'
  >
>

/**
 * Mutatsiya argumentlari — AYNAN shu yerda e'lon qilinadi.
 *
 * Nega muhim: mutationFn endi React'dan tashqarida, mutationKey
 * orqali ulanadi. setMutationDefaults esa tipni tekshirmaydi, shuning
 * uchun hook tomonida boshqa shakl kutilsa, TypeScript buni sezmay
 * qoladi va xato faqat foydalanuvchida — ishlash paytida — chiqadi.
 * Aynan shu sababli "Bo'lim qo'shilmadi" xatosi yuzaga kelgandi:
 * chaqiruvchi matn yuborardi, mutationFn esa obyekt kutardi.
 *
 * Shu tiplarni hook ham, mutationFn ham ishlatsa, nomuvofiqlik
 * kompilyatsiya paytida ushlanadi.
 */
export type YangiPapka = {
  name: string
  color: string
  icon: string | null
  /** Papka nima haqida (ixtiyoriy) */
  izoh?: string | null
  sort_order?: number
}

export type PapkaOzgarishi = { id: string } & Partial<
  Pick<Folder, 'name' | 'color' | 'icon' | 'izoh' | 'is_archived' | 'sort_order'>
>

export type YangiBolim = {
  folder_id: string
  name: string
  izoh?: string | null
  /** Faqat loyiha uchun: ulangan manzil (https) */
  havola?: string | null
  sort_order?: number
}

export type BolimOzgarishi = { id: string } & Partial<
  Pick<Section, 'name' | 'izoh' | 'havola' | 'is_collapsed' | 'sort_order'>
>

/**
 * Profil sozlamalari o'zgarishi.
 *
 * `id` yuborilmaydi — qator doim joriy foydalanuvchiniki (RLS shuni
 * majburlaydi), shuning uchun uni chaqiruvchi tomondan olish ortiqcha
 * va xato manbai bo'lardi.
 */
export type ProfilOzgarishi = {
  full_name?: string | null
  avatar_url?: string | null
  theme?: Theme
  timezone?: string
  sidebar_order?: string[]
  lang?: string
  /** Tanishuv holati — shakli `lib/tanishuv.ts` da */
  onboarding?: Json
}

export type HolatHarakati = 'boshlash' | 'rejaga' | 'bajarish' | 'qaytarish'

const RPC_NOMI: Record<
  HolatHarakati,
  'start_task' | 'move_back' | 'complete_task' | 'undo_complete_task'
> = {
  boshlash: 'start_task',
  rejaga: 'move_back',
  bajarish: 'complete_task',
  /*
    `uncomplete_task` EMAS: u faqat haqiqatan "done" holatdagi
    vazifani qaytara oladi. Takrorlanuvchi vazifa esa bajarilgan
    zahoti keyingi sanaga surilib "planned" bo'lib qoladi — uni
    qaytarish uchun sanani ham orqaga olish kerak.
    Eskisi bazada qoldirilgan: telefon keshidagi eski JS hamon
    uni chaqirishi mumkin.
  */
  qaytarish: 'undo_complete_task',
}

/** RPC biznes-qoidasi rad etdi (RAISE EXCEPTION → P0001) */
function holatZiddiyatimi(xato: { code?: string } | null): boolean {
  return xato?.code === 'P0001'
}

/**
 * Hamma mutatsiyalarni nomi bo'yicha ro'yxatdan o'tkazadi.
 * Ilova ishga tushganda bir marta chaqiriladi.
 */
export function mutatsiyalarniRoyxatdanOtkaz(qc: QueryClient) {
  const sb = () => createClient()

  /*
    BARCHA yozuvlar bitta navbatda (scope) — KETMA-KET yuboriladi.

    Nega: internet yo'q paytda "boshlash" → "rejaga qaytarish" →
    "boshlash" kabi amallar navbatga tushadi. Scope bo'lmasa,
    aloqa tiklanganda TanStack ularning HAMMASINI BIR VAQTDA
    yuboradi — server ularni istalgan tartibda oladi va "faqat
    planned holatdagi vazifani boshlash mumkin" kabi xatolar
    to'kilib ketardi. Bitta scope — foydalanuvchi qilgan tartibda.
  */
  /*
    `retry`: tarmoq xatosi (Wi-Fi bor-u internet yo'q, signal sust)
    yozuvni XATO qilmaydi — u navbatda to'xtab turadi va aloqa
    tiklanganda yuboriladi (`lib/aloqa.ts`). Avval 3 urinishdan keyin
    tashlab yuborilardi va "internetsiz bajarib bo'lmadi" chiqardi.
  */
  const setMutationDefaults: QueryClient['setMutationDefaults'] = (mKalit, opts) =>
    qc.setMutationDefaults(mKalit, {
      scope: { id: OUTBOX_SCOPE },
      retry: navbatRetry,
      retryDelay: navbatRetryDelay,
      ...opts,
    })

  const vazifalarniYangila = () =>
    qc.invalidateQueries({ queryKey: kalit.vazifalar })
  const papkalarniYangila = () =>
    qc.invalidateQueries({ queryKey: kalit.papkalar })
  const bolimlarniYangila = () =>
    qc.invalidateQueries({ queryKey: kalit.bolimlarPrefiks })

  // ---------------- Profil ----------------
  setMutationDefaults(MUTATSIYA.profilYangilash, {
    mutationFn: async (ozgarish: ProfilOzgarishi) => {
      const { data, error } = await sb()
        .from('profiles')
        .update(ozgarish)
        .eq('id', await foydalanuvchiId())
        .select()
        .single()
      if (error) throw error
      return data
    },
    onSettled: () => qc.invalidateQueries({ queryKey: kalit.sozlamalar }),
  })

  // ---------------- Vazifalar ----------------
  setMutationDefaults(MUTATSIYA.vazifaYaratish, {
    mutationFn: async (yangi: YangiVazifa) => {
      const holat = yangi.status ?? 'planned'
      const { data, error } = await sb()
        .from('tasks')
        .insert({
          ...(yangi.id ? { id: yangi.id } : {}),
          user_id: await foydalanuvchiId(),
          folder_id: yangi.folder_id,
          section_id: yangi.section_id ?? null,
          parent_id: yangi.parent_id ?? null,
          // Faqat berilganda yuboriladi — ulashilmagan papkada ustun umuman tegilmaydi
          ...(yangi.masul_id ? { masul_id: yangi.masul_id } : {}),
          ...(yangi.ijrochilar?.length ? { ijrochilar: yangi.ijrochilar } : {}),
          title: yangi.title.trim(),
          description: yangi.description ?? null,
          due_date: yangi.due_date ?? null,
          due_time: yangi.due_time ?? null,
          rrule: yangi.rrule ?? null,
          rrule_start: yangi.rrule_start ?? null,
          rrule_from_completion: yangi.rrule_from_completion ?? false,
          // Eski ustun orqaga moslik uchun to'ldiriladi: keshda eski
          // JS qolgan qurilma hamon shuni o'qiydi
          recurrence: rruleEskiga(yangi.rrule ?? null),
          priority: yangi.priority ?? 4,
          progress: yangi.progress ?? 0,
          status: holat,
          sort_order: yangi.sort_order ?? 0,
          // "Jarayonda" ro'yxati `started_at` bo'yicha saralanadi —
          // `start_task` RPC'si qo'yadigan qiymatni shu yerda ham
          // qo'yamiz, aks holda vazifa ro'yxat boshida osilib qolardi
          started_at: holat === 'in_progress' ? new Date().toISOString() : null,
        })
        .select()
        .single()
      if (error) {
        /*
          23505 (takroriy kalit): id mijozda yaratilgan, demak bu
          qator serverga allaqachon yetib borgan — avvalgi urinish
          saqlangan-u, javobi aloqa uzilib kelmay qolgan. Xato emas.
        */
        if (error.code === '23505' && yangi.id) return null
        throw error
      }
      return data as Task
    },
    onSettled: vazifalarniYangila,
  })

  setMutationDefaults(MUTATSIYA.vazifaYangilash, {
    mutationFn: async ({
      id,
      mijozVaqti,
      ...ozgarish
    }: VazifaOzgarishi & { id: string; mijozVaqti?: string }) => {
      // Qoida o'zgarsa, eski ustun ham shu yerda yangilanadi —
      // chaqiruvchilar buni o'ylab o'tirmasligi uchun
      const toliq =
        'rrule' in ozgarish
          ? { ...ozgarish, recurrence: rruleEskiga(ozgarish.rrule ?? null) }
          : ozgarish

      /*
        Konflikt qoidasi: last-write-wins, `updated_at` bo'yicha.

        Internet yo'q paytda qilingan o'zgarish navbatda kunlab
        turishi mumkin. Shu orada boshqa qurilmada o'sha vazifa
        yangilangan bo'lsa, eski o'zgarishni ustiga yozish
        ma'lumot yo'qotish demak. Shuning uchun yozuv faqat
        serverdagi qator MENING o'zgarishimdan keyin
        yangilanmagan bo'lsa qo'llanadi.

        `maybeSingle`: shart bajarilmasa 0 qator qaytadi — bu
        XATO emas, balki "server versiyasi yangiroq" degani.
        Shunda null qaytaramiz va `onSettled` serverdagi
        haqiqiy holatni qaytadan yuklaydi.
      */
      const sorov = sb().from('tasks').update(toliq).eq('id', id)
      if (mijozVaqti) sorov.lte('updated_at', mijozVaqti)

      const { data, error } = await sorov.select().maybeSingle()
      if (error) throw error
      return (data ?? null) as Task | null
    },
    onSettled: vazifalarniYangila,
  })

  setMutationDefaults(MUTATSIYA.vazifaOchirish, {
    /*
      Yumshoq o'chirish: qator joyida qoladi, faqat `deleted_at`
      to'ladi. Qattiq DELETE ikki qurilmali holatda ma'lumot
      yo'qotardi — boshqa qurilmadagi o'zgarish ham hech qanday
      izsiz yo'qolib ketardi. Mijoz barcha so'rovlarda
      `deleted_at is null` filtrini qo'yadi.
    */
    mutationFn: async (id: string) => {
      /*
        Kichik vazifalar ham birga o'chadi. Yumshoq o'chirishda bazadagi
        `on delete cascade` ishlamaydi (qator joyida qoladi) — faqat ota
        belgilansa, uning kichik vazifalari "egasiz" qolib, papkada
        oddiy vazifa bo'lib chiqib qolardi.
      */
      const { error } = await sb()
        .from('tasks')
        .update({ deleted_at: new Date().toISOString() })
        .or(`id.eq.${id},parent_id.eq.${id}`)
        .is('deleted_at', null)
      if (error) throw error
      return id
    },
    onSettled: vazifalarniYangila,
  })

  setMutationDefaults(MUTATSIYA.vazifaHolati, {
    mutationFn: async ({
      id,
      harakat,
      subtasklarBilan = false,
      keyingiSana = null,
      ijrochi = false,
    }: {
      id: string
      harakat: HolatHarakati
      subtasklarBilan?: boolean
      /**
       * Bir nechta ijrochili vazifada men faqat O'Z qismimni belgilayman
       * (`ijrochi_bajardi`). Hammasi bajargach server vazifani o'zi yopadi.
       */
      ijrochi?: boolean
      /**
       * Takrorlanuvchi vazifaning keyingi sanasi — MIJOZDA
       * hisoblangan. `null` + bajarish = takrorlanish tugagan
       * yoki vazifa umuman takrorlanmaydi.
       */
      keyingiSana?: string | null
    }) => {
      const { data, error } =
        ijrochi && (harakat === 'bajarish' || harakat === 'qaytarish')
          ? await sb().rpc('ijrochi_bajardi', {
              p_task: id,
              p_bajardi: harakat === 'bajarish',
              p_next_due: keyingiSana,
              p_client_computed: true,
            })
          : harakat === 'bajarish'
          ? await sb().rpc('complete_task', {
              task_id: id,
              include_subtasks: subtasklarBilan,
              p_next_due: keyingiSana,
              p_client_computed: true,
            })
          : await sb().rpc(RPC_NOMI[harakat], { task_id: id })
      if (error) {
        /*
          Holat ziddiyati (P0001: "faqat planned holatdagi vazifani
          boshlash mumkin" va h.k.) — odatda internetsiz qilingan
          amal serverga yetib borguncha vazifa boshqa qurilmada
          yoki oldingi yozuv bilan allaqachon o'sha holatga kelgan.
          Bu foydalanuvchi xatosi EMAS: server holati to'g'ri deb
          qabul qilamiz, `onSettled` ro'yxatni qayta yuklaydi.
        */
        if (holatZiddiyatimi(error)) {
          console.warn('[offline] holat ziddiyati, server holati olindi:', error.message)
          return null
        }
        throw error
      }
      return data as unknown as Task
    },
    onSettled: vazifalarniYangila,
  })

  /*
    Surib tartiblash: bir surishda bir nechta qatorning `sort_order`i
    o'zgaradi. Ular BITTA yozuv bo'lib navbatga tushadi (aks holda
    internetsiz qilingan surish yarim-yorti yetib borishi mumkin edi)
    va parallel yuboriladi. Qayta urinish xavfsiz: har qator aniq
    qiymatga yoziladi.

    `onSettled` ro'yxatni faqat OXIRGI surish tugaganda qayta yuklaydi:
    ketma-ket tez surilganda oraliq javob keyingi surishning keshdagi
    natijasini bir lahzaga eski holatga qaytarib, ro'yxat "sakrardi".
  */
  const tartibYozuvchi =
    (jadval: 'tasks' | 'folders' | 'sections') =>
    async (ozgarishlar: TartibOzgarishi[]) => {
      const natijalar = await Promise.all(
        ozgarishlar.map(({ id, sort_order }) =>
          sb().from(jadval).update({ sort_order }).eq('id', id)
        )
      )
      const xato = natijalar.find((n) => n.error)?.error
      if (xato) throw xato
      return null
    }

  const oxirgisiBolsa = (mKalit: readonly string[], yangila: () => unknown) => () => {
    if (qc.isMutating({ mutationKey: [...mKalit] }) <= 1) yangila()
  }

  setMutationDefaults(MUTATSIYA.vazifaTartibi, {
    mutationFn: tartibYozuvchi('tasks'),
    onSettled: oxirgisiBolsa(MUTATSIYA.vazifaTartibi, vazifalarniYangila),
  })

  setMutationDefaults(MUTATSIYA.vazifaKunTartibi, {
    mutationFn: async (ozgarishlar: KunTartibOzgarishi[]) => {
      const natijalar = await Promise.all(
        ozgarishlar.map(({ id, kun_tartibi }) =>
          sb().from('tasks').update({ kun_tartibi }).eq('id', id)
        )
      )
      const xato = natijalar.find((n) => n.error)?.error
      if (xato) throw xato
      return null
    },
    onSettled: oxirgisiBolsa(MUTATSIYA.vazifaKunTartibi, vazifalarniYangila),
  })

  setMutationDefaults(MUTATSIYA.papkaTartibi, {
    mutationFn: tartibYozuvchi('folders'),
    onSettled: oxirgisiBolsa(MUTATSIYA.papkaTartibi, papkalarniYangila),
  })

  setMutationDefaults(MUTATSIYA.bolimTartibi, {
    mutationFn: tartibYozuvchi('sections'),
    onSettled: oxirgisiBolsa(MUTATSIYA.bolimTartibi, bolimlarniYangila),
  })

  // ---------------- Papkalar ----------------
  setMutationDefaults(MUTATSIYA.papkaYaratish, {
    mutationFn: async (yangi: YangiPapka) => {
      const { sort_order, ...qolgan } = yangi
      const { data, error } = await sb()
        .from('folders')
        .insert({
          ...qolgan,
          user_id: await foydalanuvchiId(),
          sort_order: sort_order ?? 999,
        })
        .select()
        .single()
      if (error) throw error
      return data
    },
    onSettled: papkalarniYangila,
  })

  setMutationDefaults(MUTATSIYA.papkaYangilash, {
    mutationFn: async ({ id, ...ozgarish }: PapkaOzgarishi) => {
      const { data, error } = await sb()
        .from('folders')
        .update(ozgarish)
        .eq('id', id)
        .select()
        .single()
      if (error) throw error
      return data
    },
    onSettled: papkalarniYangila,
  })

  setMutationDefaults(MUTATSIYA.papkaOchirish, {
    mutationFn: async (id: string) => {
      const { error } = await sb().from('folders').delete().eq('id', id)
      if (error) throw error
      return id
    },
    onSettled: () => {
      papkalarniYangila()
      vazifalarniYangila()
    },
  })

  // ---------------- Bo'limlar ----------------
  setMutationDefaults(MUTATSIYA.bolimYaratish, {
    mutationFn: async (yangi: YangiBolim) => {
      const { data, error } = await sb()
        .from('sections')
        .insert({
          user_id: await foydalanuvchiId(),
          folder_id: yangi.folder_id,
          name: yangi.name.trim(),
          izoh: yangi.izoh ?? null,
          havola: yangi.havola ?? null,
          sort_order: yangi.sort_order ?? 999,
        })
        .select()
        .single()
      if (error) throw error
      return data
    },
    onSettled: bolimlarniYangila,
  })

  setMutationDefaults(MUTATSIYA.bolimYangilash, {
    mutationFn: async ({ id, ...ozgarish }: BolimOzgarishi) => {
      const { data, error } = await sb()
        .from('sections')
        .update(ozgarish)
        .eq('id', id)
        .select()
        .single()
      if (error) throw error
      return data
    },
    onSettled: bolimlarniYangila,
  })

  setMutationDefaults(MUTATSIYA.bolimOchirish, {
    mutationFn: async (id: string) => {
      const { error } = await sb().from('sections').delete().eq('id', id)
      if (error) throw error
      return id
    },
    onSettled: () => {
      bolimlarniYangila()
      vazifalarniYangila()
    },
  })
}
