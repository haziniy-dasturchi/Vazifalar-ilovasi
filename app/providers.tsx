'use client'

import { QueryClient, onlineManager } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { del, get, set } from 'idb-keyval'
import { useEffect, useState } from 'react'
import { ToastProvider } from '@/components/ui/toast'
import { OfflineBelgisi } from '@/components/app/offline-belgisi'
import { TilProvayder } from '@/components/app/til-provayder'
import { OfflineTahrirlashOynasi } from '@/components/app/offline-tahrirlash-oynasi'
import {
  OUTBOX_SCOPE,
  mutatsiyalarniRoyxatdanOtkaz,
} from '@/lib/queries/mutatsiya-sozlamalari'
import { sessiyaEgasiId } from '@/lib/supabase/client'

/** Kesh IndexedDB'da — localStorage'dan farqli, katta va bloklamaydi */
const SAQLAGICH_KALITI = 'samara-query-cache'

/** Kesh kimga tegishli (user id) — boshqa odamga tiklanmasligi uchun */
const EGASI_KALITI = 'samara-query-cache-egasi'

function persisterYarat() {
  return createAsyncStoragePersister({
    storage: {
      /*
        Kesh faqat egasiga tiklanadi. Sinovda kuzatilgan: chiqishda kesh
        o'chirilgach ham, kechiktirilgan (throttle) yozuv uni chiqqan
        odamning vazifalari bilan QAYTA yozib qo'yardi — shu brauzerda
        keyin kirgan boshqa akkaunt oldingi odamning vazifalarini ko'rardi.
      */
      getItem: async (k) => {
        const v = await get(k)
        if (!v) return null
        const [egasi, joriy] = await Promise.all([get<string>(EGASI_KALITI), sessiyaEgasiId()])
        if (joriy === undefined) return v // aniqlab bo'lmadi (oflayn) — tegmaymiz
        if (joriy === null) return null // sessiya yo'q — hech kimga ko'rsatmaymiz
        if (egasi && egasi !== joriy) {
          await del(k)
          return null
        }
        // Eski versiyadan qolgan kesh (egasi yozilmagan) — joriy odamniki deb
        // olamiz; mos kelmasa Shell'dagi tekshiruv baribir tozalaydi
        if (!egasi) await set(EGASI_KALITI, joriy)
        return v
      },
      setItem: async (k, v) => {
        const joriy = await sessiyaEgasiId()
        if (joriy === null) return // chiqilgan — hech narsa yozilmaydi
        if (joriy) await set(EGASI_KALITI, joriy)
        await set(k, v)
      },
      removeItem: (k) => del(k),
    },
    key: SAQLAGICH_KALITI,
    throttleTime: 1000,
  })
}

function mijozYarat() {
  const qc = new QueryClient({
    defaultOptions: {
      queries: {
        // Ma'lumot 30 soniya "yangi" hisoblanadi — ortiqcha so'rov bo'lmaydi
        staleTime: 30_000,
        // Offline ishlashi uchun kesh uzoq saqlanadi (7 kun).
        // gcTime persist muddatidan kam bo'lmasligi kerak, aks holda
        // tiklangan kesh darhol tozalanib ketadi.
        gcTime: 7 * 24 * 60 * 60 * 1000,
        refetchOnWindowFocus: true,
        retry: 1,
      },
      mutations: {
        // Aloqa tiklanganda qayta yuborishga imkon beradi
        retry: 2,
        retryDelay: (urinish) => Math.min(1000 * 2 ** urinish, 30_000),
      },
    },
  })

  // Yozuvlarni nomi bo'yicha ro'yxatdan o'tkazamiz — shunda ular
  // saqlanib, ilova qayta ochilgandan keyin ham davom ettiriladi
  mutatsiyalarniRoyxatdanOtkaz(qc)
  return qc
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(mijozYarat)
  const [persister] = useState(persisterYarat)

  // Aloqa tiklanganda to'xtab qolgan yozuvlarni darhol yuboramiz
  useEffect(() => {
    return onlineManager.subscribe((onlayn) => {
      if (onlayn) queryClient.resumePausedMutations()
    })
  }, [queryClient])

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: 7 * 24 * 60 * 60 * 1000,
        dehydrateOptions: {
          // Faqat muvaffaqiyatli so'rovlar saqlanadi — xato holat
          // keyingi ochilishda "yopishib" qolmasligi uchun
          shouldDehydrateQuery: (q) => q.state.status === 'success',
          // Internet yo'qligi sababli to'xtab qolgan yozuvlar
          // saqlanadi: ilova yopilib qayta ochilsa ham yo'qolmaydi
          //
          // Faqat navbat (outbox) yozuvlari: ularning bajaruvchi
          // funksiyasi nomi bo'yicha ro'yxatda. Boshqasi (topshiriq,
          // jamoa amallari) qayta ochilganda funksiyasini topolmay
          // "xato" bo'lib chiqardi.
          shouldDehydrateMutation: (m) =>
            m.state.isPaused && m.options.scope?.id === OUTBOX_SCOPE,
        },
      }}
      onSuccess={() => {
        // Kesh tiklangach, navbatda turgan yozuvlarni yuborishga
        // urinamiz (onlayn bo'lsa darhol, bo'lmasa — aloqa
        // tiklanganda yuqoridagi obuna ishga tushadi)
        queryClient.resumePausedMutations()
      }}
    >
      {/*
        O'rnatish taklifi va bildirishnoma eslatmasi bu yerda EMAS,
        `Shell` ichida — ya'ni faqat kirgan foydalanuvchiga ko'rinadi.

        Sababi: bu yer butun ilovani, jumladan ochiq bosh sahifa va
        kirish sahifasini ham o'raydi. Bildirishnomani kirishdan oldin
        yoqib bo'lmaydi (obuna bazaga yoziladi, sessiya esa yo'q) —
        tugma bosilsa xato berardi. O'rnatish oynasi esa qidiruvdan
        endigina kelgan odamga sahifani o'qishdan oldin qalqib chiqib,
        tanishtiruvni to'sib qo'yardi.
      */}
      {/*
        Ildiz TilProvayder: oflayn belgisi, "Internetga ulaning" oynasi va
        bildirishnomalar (toast) Shell'dan TASHQARIDA turadi — avval ular
        doim o'zbekcha chiqardi. Bu yerda profil tili yo'q (qurilmadagi
        tanlov yoki telefon tili); Shell ichidagi TilProvayder profilni
        ham hisobga oladi.
      */}
      <TilProvayder profilTili={undefined}>
      <ToastProvider>
        <OfflineBelgisi />
        <OfflineTahrirlashOynasi />
        {children}
      </ToastProvider>
      </TilProvayder>
    </PersistQueryClientProvider>
  )
}
