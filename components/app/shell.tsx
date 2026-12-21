'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { Plus } from 'lucide-react'
import { FoydalanuvchiProvider } from './foydalanuvchi'
import { VidjetSinxroni } from './vidjet-sinxroni'
import { YonPanel } from './yon-panel'
import { PastkiMenyu } from './pastki-menyu'
import { MobilSarlavha } from './mobil-sarlavha'
import { GlobalQidiruv } from './qidiruv'
import { TilProvayder, useT } from './til-provayder'
import { PwaOrnatish } from './pwa-ornatish'
import { BildirishnomaEslatmasi } from './bildirishnoma-eslatmasi'
import { YangiVersiya } from './yangi-versiya'
import { IlovaYangilanishi } from './ilova-yangilanishi'
import { GalabaQatlami } from './galaba-qatlami'
import { VazifaOynasi } from '@/components/vazifa/vazifa-oynasi'
import { IchigaSurish } from '@/components/vazifa/ichiga-surish'
import { TanishuvProvayder } from '@/components/tanishuv/tanishuv-provayder'
import { useFoydalanuvchiSorovi, useProfil } from '@/lib/queries/profil'
import { useAsosiyRoyxatlarniOldindanYuklash } from '@/lib/queries/vazifalar'
import { MAVZU_KALITI, mavzuniOrnat } from '@/lib/mavzu'
import type { Theme } from '@/types/vazifalar'
import { ilovaNativemi } from '@/lib/platform'
import { createClient, faolSessiya } from '@/lib/supabase/client'
import { useQueryClient } from '@tanstack/react-query'
import { del } from 'idb-keyval'
import { kalit } from '@/lib/queries/keys'
import { qolibKetganQulfniTozala } from '@/lib/aylantirish-qulfi'
import type { Foydalanuvchi } from './foydalanuvchi'

/** providers.tsx dagi persister kaliti bilan bir xil */
const SAQLANGAN_KESH = 'samara-query-cache'

export function Shell({ children }: { children: React.ReactNode }) {
  const [qoshishOchiq, setQoshishOchiq] = useState(false)
  const { data: foydalanuvchi, isError: sessiyaYoq } = useFoydalanuvchiSorovi()
  const { data: profil } = useProfil()
  const router = useRouter()
  const qc = useQueryClient()

  /*
    Keshdagi foydalanuvchi joriy sessiyaga mosmi.

    Foydalanuvchi so'rovi (`kalit.profil`) keshda muddatsiz turadi va
    IndexedDB'ga yoziladi. Akkaunt o'chirilib, shu email bilan qayta
    ochilsa (yoki boshqa akkauntga o'tilib, kesh tozalanmay qolsa),
    unda ESKI id qolardi: topshiriq "yuboruvchi_id = auth.uid()"
    shartidan o'tmasdi, mashq papkasi yaratilmasdi — chunki ilova
    boshqa odam nomidan yozishga urinardi. Sessiya bilan solishtirib,
    mos kelmasa boshqa odamning keshini butunlay tozalaymiz.
  */
  useEffect(() => {
    const { data } = createClient().auth.onAuthStateChange((_hodisa, sessiya) => {
      const keshdagi = qc.getQueryData<Foydalanuvchi>(kalit.profil)
      if (sessiya?.user && keshdagi && keshdagi.id !== sessiya.user.id) {
        // Faqat xotiradagi keshni tozalash yetmaydi: ishlab turgan
        // komponentlar eski natijani ushlab turadi, IndexedDB'dagi nusxa
        // esa keyingi ochilishda qaytib keladi. Saqlanganini ham o'chirib,
        // bir marta qayta yuklaymiz — keyin id'lar mos, takrorlanmaydi.
        qc.getMutationCache().clear()
        qc.clear()
        void del(SAQLANGAN_KESH)
          .catch(() => {})
          .finally(() => window.location.reload())
      }
    })
    return () => data.subscription.unsubscribe()
  }, [qc])

  // Appda middleware yo'q: sessiya haqiqatan yo'q bo'lsa (chiqilgan
  // yoki refresh token bekor qilingan) bo'sh ekran o'rniga kirishga
  useEffect(() => {
    if (sessiyaYoq && ilovaNativemi()) router.replace('/kirish')
  }, [sessiyaYoq, router])

  /**
   * Yangi qurilmada mavzuni hisobdan tiklash.
   *
   * Faqat bu qurilmada hali tanlov qilinmagan bo'lsa ishlaydi: aks
   * holda odam shu qurilmada "yorug'" deb qo'ygan bo'lsa ham, hisobdagi
   * eski qiymat uni bosib ketardi.
   */
  useEffect(() => {
    const saqlangan = profil?.theme as Theme | undefined
    if (!saqlangan) return
    try {
      if (window.localStorage.getItem(MAVZU_KALITI)) return
    } catch {
      return
    }
    mavzuniOrnat(saqlangan)
  }, [profil?.theme])

  /*
    Ilova qayta ochilganda yoki internet qaytganda sessiyani tekshiramiz.
    Token fonda yangilanmay qolgan bo'lsa (telefon uxlab qolgan, aloqa
    uzilgan), mijoz sessiyasiz qolib, barcha so'rovlar anonim ketardi.
  */
  useEffect(() => {
    const tekshir = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void faolSessiya().catch(() => {})
      }
    }
    document.addEventListener('visibilitychange', tekshir)
    window.addEventListener('online', tekshir)
    return () => {
      document.removeEventListener('visibilitychange', tekshir)
      window.removeEventListener('online', tekshir)
    }
  }, [])

  // Sahifa almashganda qolib ketgan aylantirish qulfini olib tashlash —
  // oyna yopilmay turib boshqa sahifaga o'tilgan holatlar uchun
  const yol = usePathname()
  useEffect(() => {
    qolibKetganQulfniTozala()
  }, [yol])

  // Boshqa bo'limlarni fonda oldindan yuklab qo'yish — shunda ularga
  // o'tilganda ma'lumot allaqachon keshda tayyor turadi.
  useAsosiyRoyxatlarniOldindanYuklash(foydalanuvchi?.id)
  const yangiVazifaOch = useCallback(() => setQoshishOchiq(true), [])

  // Sessiya o'qilishi tarmoqsiz, deyarli zudlik bilan hal bo'ladi —
  // middleware kirish huquqini allaqachon tasdiqlagan.
  if (!foydalanuvchi) return null

  return (
    <FoydalanuvchiProvider qiymat={foydalanuvchi}>
      <TilProvayder profilTili={profil?.lang}>
        <TanishuvProvayder>
        <div className="flex min-h-dvh">
          {/* YonPanel `useSearchParams` ishlatadi (appdagi papka manzili) */}
          <Suspense fallback={null}>
            <YonPanel />
          </Suspense>

          <div className="min-w-0 flex-1 pb-24 md:pb-0">
            <MobilSarlavha />
            {children}
          </div>
        </div>

        {/* Telefonda asosiy harakat — har doim ko'rinib turadi */}
        <QoshishTugmasi onClick={() => setQoshishOchiq(true)} />

        <PastkiMenyu />

        {/* Ikkalasi ham kirishni talab qiladi — izoh `providers.tsx` da */}
        <PwaOrnatish />
        <BildirishnomaEslatmasi />
        <IchigaSurish />
        <YangiVersiya />
        <IlovaYangilanishi />
        <GalabaQatlami />

        {/* Android bosh ekrani vidjeti: bugungi ro'yxatni yozadi, "+" → yangi vazifa */}
        <VidjetSinxroni onYangi={yangiVazifaOch} />

        {qoshishOchiq && <VazifaOynasi yop={() => setQoshishOchiq(false)} />}

        {/* Ctrl+K / lupa: vazifa, bo'lim va papkalar bo'yicha qidiruv */}
        <GlobalQidiruv />
        </TanishuvProvayder>
      </TilProvayder>
    </FoydalanuvchiProvider>
  )
}

/**
 * Alohida komponent, chunki `useT()` faqat `TilProvayder` ichida
 * ishlaydi — `Shell` ning o'zi provayderdan tashqarida turadi.
 */
function QoshishTugmasi({ onClick }: { onClick: () => void }) {
  const t = useT()
  const yol = usePathname()
  // Topshiriqlarda bu tugma keraksiz va xalaqit beradi: u yerda o'z
  // "Yuborish" tugmasi bor, chatda esa yuborish tugmasi ustiga tushardi
  if (yol.startsWith('/topshiriq')) return null
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t('vazifa.yangi')}
      data-tur="qoshish"
      className="fixed right-5 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 flex size-14 items-center justify-center rounded-full bg-brand-primary text-white shadow-float transition active:scale-95 md:right-8 md:bottom-8"
    >
      <Plus className="size-7" aria-hidden />
    </button>
  )
}
