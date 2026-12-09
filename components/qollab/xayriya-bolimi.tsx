'use client'

import { useEffect, useState } from 'react'
import { CircleCheck, Coffee, Loader2, ShieldCheck, Smile } from 'lucide-react'
import { ClickBelgisi, PaymeBelgisi } from '@/components/qollab/tolov-belgilari'
import { useToast } from '@/components/ui/toast'
import { useSupabase } from '@/lib/supabase/use-supabase'
import { OYLIK_HISSA } from '@/lib/qollab'
import {
  clickHavolasi,
  paymeHavolasi,
  tolovSozlamasi,
  type TolovTizimi,
} from '@/lib/xayriya'

/**
 * `xayriyalar` jadvali va `xayriya_yarat` generatsiya qilingan
 * tiplarda hali yo'q — loyihadagi boshqa yangi jadvallar kabi aniq
 * imzoli "xom" kirish (`lib/queries/topshiriq-jamoa.ts` ga qarang).
 */
type XomNatija<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>
function xom(supabase: ReturnType<typeof useSupabase>) {
  return supabase as unknown as {
    rpc: (
      n: 'xayriya_yarat',
      a: { p_summa_som: number; p_tizim: TolovTizimi; p_izoh: string | null; p_etirof: boolean }
    ) => XomNatija<string>
    from: (t: 'xayriyalar') => {
      select: (q: 'holat') => {
        order: (u: 'created_at', s: { ascending: boolean }) => {
          limit: (n: number) => { maybeSingle: () => XomNatija<{ holat: string }> }
        }
      }
    }
  }
}

const sonFormat = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')

/** Payme/Click'dan qaytgach shu belgi bilan keladi */
const QAYTISH_BELGISI = 'rahmat'

/** "Bu oy bepul" tanlovi — shu qurilmada, oy bo'yicha (masalan, `2026-12`) */
const BEPUL_OY_KALITI = 'samara:bepul-oy'
const joriyOy = () => new Date().toISOString().slice(0, 7)

function bepulOyMi(): boolean {
  try {
    return localStorage.getItem(BEPUL_OY_KALITI) === joriyOy()
  } catch {
    return false
  }
}

/**
 * Oylik hissa — bitta kichik summa (4 900 so'm) va ikki yo'l:
 *  - to'lash (Payme yoki Click — qaysi biri sozlangan bo'lsa);
 *  - "Bu oy imkonim yo'q" — to'lamasdan, bemalol foydalanaverish.
 *
 * Ehson so'rash ohangi ataylab yo'q: bu ilovaning oddiy oylik narxi,
 * faqat majburiy emas. To'lov tugmasi bosilganda bazada "kutilmoqda"
 * xayriyasi ochiladi va odam to'lov sahifasiga o'tadi; qaytganda
 * (`?rahmat=1`) holat tekshiriladi.
 */
export function XayriyaBolimi() {
  const supabase = useSupabase()
  const { korsat } = useToast()
  const sozlama = tolovSozlamasi()

  const [yuborilmoqda, setYuborilmoqda] = useState<TolovTizimi | null>(null)
  const [natija, setNatija] = useState<'tekshirilmoqda' | 'tolandi' | 'kutilmoqda' | null>(null)
  const [bepul, setBepul] = useState(false)

  useEffect(() => setBepul(bepulOyMi()), [])

  // To'lovdan qaytdikmi? Payme/Click tasdig'i serverga biroz kechikib
  // kelishi mumkin — bir necha marta qayta so'raymiz
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    if (!q.has(QAYTISH_BELGISI)) return
    window.history.replaceState(null, '', window.location.pathname)
    setNatija('tekshirilmoqda')

    let toxtat = false
    void (async () => {
      for (let urinish = 0; urinish < 6 && !toxtat; urinish++) {
        const { data } = await xom(supabase)
          .from('xayriyalar')
          .select('holat')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
        if (data?.holat === 'tolandi') {
          if (!toxtat) setNatija('tolandi')
          return
        }
        await new Promise((r) => setTimeout(r, 2000))
      }
      if (!toxtat) setNatija('kutilmoqda')
    })()
    return () => {
      toxtat = true
    }
  }, [supabase])

  async function tola(tizim: TolovTizimi) {
    if (yuborilmoqda) return
    setYuborilmoqda(tizim)
    try {
      const { data: id, error } = await xom(supabase).rpc('xayriya_yarat', {
        p_summa_som: OYLIK_HISSA,
        p_tizim: tizim,
        p_izoh: null,
        p_etirof: false,
      })
      if (error || typeof id !== 'string') throw error ?? new Error('ID qaytmadi')

      const qaytish = `${window.location.origin}${window.location.pathname}?${QAYTISH_BELGISI}=1`
      window.location.href =
        tizim === 'payme'
          ? paymeHavolasi(sozlama.payme!, id, OYLIK_HISSA, qaytish)
          : clickHavolasi(sozlama.click!, id, OYLIK_HISSA, qaytish)
    } catch {
      korsat({ matn: 'To‘lovni boshlab bo‘lmadi. Internetni tekshirib, qayta urining.', tone: 'xato' })
      setYuborilmoqda(null)
    }
  }

  function bepulTanla() {
    try {
      localStorage.setItem(BEPUL_OY_KALITI, joriyOy())
    } catch {
      // saqlab bo'lmadi — baribir shu safar ko'rsatamiz
    }
    setBepul(true)
  }

  function bepulniBekorQil() {
    try {
      localStorage.removeItem(BEPUL_OY_KALITI)
    } catch {
      // e'tiborsiz
    }
    setBepul(false)
  }

  const tizimlar: TolovTizimi[] = [
    ...(sozlama.payme ? (['payme'] as const) : []),
    ...(sozlama.click ? (['click'] as const) : []),
  ]
  if (tizimlar.length === 0) return null

  return (
    <section className="overflow-hidden rounded-2xl bg-surface shadow-card">
      <div className="flex flex-col items-center bg-brand-soft px-4 pt-6 pb-5 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-surface text-brand-onsoft shadow-card">
          <Coffee className="size-6" aria-hidden />
        </span>
        <p className="mt-3 text-sm font-medium text-text-muted">Oylik hissa</p>
        <p className="mt-0.5 text-4xl font-bold tracking-tight text-text-strong tabular-nums">
          {sonFormat(OYLIK_HISSA)}
          <span className="ml-1.5 text-lg font-semibold text-text-muted">so‘m</span>
        </p>
        <p className="mt-1 text-sm text-text-muted">bir piyola choy narxi</p>
      </div>

      <div className="space-y-3 p-4 md:p-5">
        {natija === 'tolandi' ? (
          <Xabar belgi={<CircleCheck className="size-5" aria-hidden />}>
            <span className="font-semibold">Katta rahmat!</span> To‘lovingiz qabul qilindi.
          </Xabar>
        ) : natija === 'tekshirilmoqda' ? (
          <p className="flex items-center justify-center gap-2 rounded-xl bg-surface-muted p-3 text-sm text-text-muted">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            To‘lov tekshirilmoqda…
          </p>
        ) : natija === 'kutilmoqda' ? (
          <p className="rounded-xl bg-surface-muted p-3 text-center text-sm text-text-muted">
            To‘lov hali tasdiqlanmadi. Pul yechilgan bo‘lsa, bir necha daqiqada tasdiqlanadi.
          </p>
        ) : null}

        {bepul && natija !== 'tolandi' ? (
          <Xabar belgi={<Smile className="size-5" aria-hidden />}>
            <span className="font-semibold">Bemalol!</span> Bu oy ham bepul foydalanavering.
            <button
              type="button"
              onClick={bepulniBekorQil}
              className="mt-1 block text-sm font-medium text-brand-onsoft underline underline-offset-2"
            >
              Baribir to‘layman
            </button>
          </Xabar>
        ) : (
          <>
            <div className={`grid gap-2 ${tizimlar.length > 1 ? 'grid-cols-2' : ''}`}>
              {tizimlar.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => tola(t)}
                  disabled={yuborilmoqda !== null}
                  aria-label={`${t === 'payme' ? 'Payme' : 'Click'} orqali ${sonFormat(OYLIK_HISSA)} so‘m to‘lash`}
                  className="flex min-h-[3.5rem] items-center justify-center gap-2 rounded-xl border-2 border-border-subtle px-3 transition hover:border-brand-primary hover:bg-brand-soft disabled:opacity-50"
                >
                  {yuborilmoqda === t ? (
                    <Loader2 className="size-5 animate-spin text-text-muted" aria-hidden />
                  ) : t === 'payme' ? (
                    <PaymeBelgisi className="h-7" />
                  ) : (
                    <ClickBelgisi className="h-7 text-text-strong" />
                  )}
                </button>
              ))}
            </div>

            {natija !== 'tolandi' && (
              <button
                type="button"
                onClick={bepulTanla}
                className="flex min-h-touch w-full items-center justify-center rounded-xl px-3 text-sm font-medium text-text-muted transition hover:bg-surface-muted hover:text-text-strong"
              >
                Bu oy imkonim yo‘q — bepul foydalanaman
              </button>
            )}
          </>
        )}

        <p className="flex items-center justify-center gap-1.5 text-xs text-text-faint">
          <ShieldCheck className="size-3.5" aria-hidden />
          Karta ma’lumotlari to‘lov tizimida kiritiladi — bizga ko‘rinmaydi
        </p>
      </div>
    </section>
  )
}

function Xabar({ belgi, children }: { belgi: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-brand-soft p-4 text-brand-onsoft">
      <span className="mt-0.5 shrink-0">{belgi}</span>
      <div className="text-sm text-text-strong">{children}</div>
    </div>
  )
}
