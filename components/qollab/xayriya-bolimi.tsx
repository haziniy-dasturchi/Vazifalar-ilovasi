'use client'

import { useEffect, useState } from 'react'
import { CircleCheck, Gift, Heart, Loader2, ShieldCheck } from 'lucide-react'
import { ClickBelgisi, PaymeBelgisi } from '@/components/qollab/tolov-belgilari'
import { useToast } from '@/components/ui/toast'
import { useSupabase } from '@/lib/supabase/use-supabase'
import {
  IZOH_ENG_KOP,
  ENG_KAM_SUMMA,
  ENG_KOP_SUMMA,
  TAYYOR_SUMMALAR,
  clickHavolasi,
  paymeHavolasi,
  summaTogrimi,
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

/**
 * Bir teginishda xayriya: summa -> Payme yoki Click -> to'lov.
 *
 * Tugma bosilganda bazada "kutilmoqda" holatidagi xayriya ochiladi va
 * odam to'lov sahifasiga o'tadi. Telefonda Payme/Click ilovasi bo'lsa,
 * u o'zi ochiladi. To'lovdan keyin shu sahifaga `?rahmat=1` bilan
 * qaytadi — u yerda xayriya holati tekshiriladi.
 */
export function XayriyaBolimi() {
  const supabase = useSupabase()
  const { korsat } = useToast()
  const sozlama = tolovSozlamasi()

  const [summa, setSumma] = useState<number>(TAYYOR_SUMMALAR[1])
  const [boshqa, setBoshqa] = useState('')
  const [izoh, setIzoh] = useState('')
  const [etirof, setEtirof] = useState(false)
  const [tizim, setTizim] = useState<TolovTizimi>('payme')
  const [yuborilmoqda, setYuborilmoqda] = useState<TolovTizimi | null>(null)
  const [natija, setNatija] = useState<'tekshirilmoqda' | 'tolandi' | 'kutilmoqda' | null>(null)

  const tanlangan = boshqa ? Number(boshqa.replace(/\D/g, '')) : summa
  const togri = summaTogrimi(tanlangan)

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
    if (!togri || yuborilmoqda) return
    setYuborilmoqda(tizim)
    try {
      const { data: id, error } = await xom(supabase).rpc('xayriya_yarat', {
        p_summa_som: tanlangan,
        p_tizim: tizim,
        p_izoh: izoh.trim() || null,
        p_etirof: etirof,
      })
      if (error || typeof id !== 'string') throw error ?? new Error('ID qaytmadi')

      const qaytish = `${window.location.origin}${window.location.pathname}?${QAYTISH_BELGISI}=1`
      const manzil =
        tizim === 'payme'
          ? paymeHavolasi(sozlama.payme!, id, tanlangan, qaytish)
          : clickHavolasi(sozlama.click!, id, tanlangan, qaytish)
      window.location.href = manzil
    } catch {
      korsat({ matn: 'To‘lovni boshlab bo‘lmadi. Internetni tekshirib, qayta urining.', tone: 'xato' })
      setYuborilmoqda(null)
    }
  }

  // Bitta tizim sozlangan bo'lsa — u tanlangan; ikkalasi bo'lsa Payme birinchi
  const tizimlar: TolovTizimi[] = [
    ...(sozlama.payme ? (['payme'] as const) : []),
    ...(sozlama.click ? (['click'] as const) : []),
  ]
  const faolTizim: TolovTizimi | undefined = tizimlar.includes(tizim) ? tizim : tizimlar[0]

  if (!faolTizim) return null

  return (
    <section className="overflow-hidden rounded-2xl bg-surface shadow-card">
      {/* Sarlavha va tanlangan summa — sahifaning eng ko'zga tashlanadigan joyi */}
      <div className="bg-brand-soft px-4 pt-4 pb-5 md:px-5">
        <h2 className="flex items-center gap-2 font-semibold text-brand-onsoft">
          <Gift className="size-4" aria-hidden />
          Onlayn qo‘llab-quvvatlash
        </h2>
        <p className="mt-1 text-sm text-text-muted">
          Summani tanlang va bir teginishda to‘lang.
        </p>
        <p
          className="mt-4 text-center text-4xl font-bold tracking-tight text-text-strong tabular-nums"
          aria-live="polite"
        >
          {togri || !boshqa ? sonFormat(tanlangan) : '—'}
          <span className="ml-2 text-lg font-semibold text-text-muted">so‘m</span>
        </p>
      </div>

      <div className="p-4 md:p-5">
        {natija === 'tolandi' ? (
          <div className="mb-4 flex items-start gap-3 rounded-xl bg-brand-soft p-4">
            <CircleCheck className="mt-0.5 size-5 shrink-0 text-brand-onsoft" aria-hidden />
            <p className="text-sm text-text-strong">
              <span className="font-semibold">Katta rahmat!</span> To‘lovingiz
              qabul qilindi. Siz loyihaning davom etishiga hissa qo‘shdingiz.
            </p>
          </div>
        ) : natija === 'tekshirilmoqda' ? (
          <p className="mb-4 flex items-center gap-2 rounded-xl bg-surface-muted p-3 text-sm text-text-muted">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            To‘lov tekshirilmoqda…
          </p>
        ) : natija === 'kutilmoqda' ? (
          <p className="mb-4 rounded-xl bg-surface-muted p-3 text-sm text-text-muted">
            To‘lov hali tasdiqlanmadi. Agar pul yechilgan bo‘lsa, bir necha
            daqiqada tasdiqlanadi.
          </p>
        ) : null}

        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {TAYYOR_SUMMALAR.map((s) => {
            const faol = !boshqa && summa === s
            return (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setSumma(s)
                  setBoshqa('')
                }}
                aria-pressed={faol}
                className={`min-h-touch rounded-xl border-2 px-2 text-sm font-semibold tabular-nums transition ${
                  faol
                    ? 'border-brand-primary bg-brand-soft text-brand-onsoft'
                    : 'border-border-subtle text-text-strong hover:bg-surface-muted'
                }`}
              >
                {sonFormat(s)}
              </button>
            )
          })}
        </div>

        <label
          className={`mt-2 flex min-h-touch items-center gap-2 rounded-xl border-2 px-3 transition ${
            boshqa ? 'border-brand-primary' : 'border-border-subtle'
          } focus-within:border-brand-primary`}
        >
          <span className="shrink-0 text-sm text-text-muted">Boshqa summa</span>
          <input
            inputMode="numeric"
            value={boshqa ? sonFormat(Number(boshqa)) : ''}
            onChange={(e) => setBoshqa(e.target.value.replace(/\D/g, '').slice(0, 8))}
            placeholder="masalan, 15 000"
            className="min-w-0 flex-1 bg-transparent text-right text-sm font-semibold text-text-strong tabular-nums outline-none placeholder:font-normal placeholder:text-text-faint"
          />
          <span className="shrink-0 text-sm text-text-muted">so‘m</span>
        </label>
        {boshqa && !togri && (
          <p className="mt-1 text-xs text-danger">
            {sonFormat(ENG_KAM_SUMMA)} dan {sonFormat(ENG_KOP_SUMMA)} so‘mgacha
          </p>
        )}

        {/* To'lov tizimi — kartalar, tanlangani belgili */}
        <p className="mt-5 text-sm font-medium text-text-strong">To‘lov tizimi</p>
        <div role="radiogroup" aria-label="To‘lov tizimi" className={`mt-2 grid gap-2 ${tizimlar.length > 1 ? 'sm:grid-cols-2' : ''}`}>
          {tizimlar.map((t) => {
            const faol = faolTizim === t
            return (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={faol}
                onClick={() => setTizim(t)}
                className={`flex min-h-[3.5rem] items-center justify-between gap-3 rounded-xl border-2 px-4 transition ${
                  faol
                    ? 'border-brand-primary bg-brand-soft'
                    : 'border-border-subtle hover:bg-surface-muted'
                }`}
              >
                {t === 'payme' ? (
                  <PaymeBelgisi className="h-7" />
                ) : (
                  <ClickBelgisi className="h-7 text-text-strong" />
                )}
                <span
                  aria-hidden
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${
                    faol ? 'border-brand-primary' : 'border-border-control'
                  }`}
                >
                  {faol && <span className="size-2.5 rounded-full bg-brand-primary" />}
                </span>
              </button>
            )
          })}
        </div>

        {/*
          Izoh — ixtiyoriy. To'lov tasdiqlangach Samara jamoasining fikrlar
          guruhiga boradi. Ism kanalda faqat odam rozi bo'lsa tilga olinadi.
        */}
        <label className="mt-5 block">
          <span className="text-sm font-medium text-text-strong">
            Nima uchun Samara’ni qo‘llab-quvvatlayapsiz?
          </span>
          <span className="ml-1 text-xs text-text-faint">(ixtiyoriy)</span>
          <textarea
            value={izoh}
            onChange={(e) => setIzoh(e.target.value.slice(0, IZOH_ENG_KOP))}
            rows={2}
            maxLength={IZOH_ENG_KOP}
            placeholder="Masalan: ilova kunimni tartibga solishga yordam berdi"
            className="mt-1.5 block w-full resize-none rounded-xl border-2 border-border-subtle bg-transparent px-3 py-2.5 text-sm text-text-strong outline-none placeholder:text-text-faint focus:border-brand-primary"
          />
        </label>

        <label className="mt-2 flex cursor-pointer items-start gap-2.5 text-sm text-text-muted">
          <input
            type="checkbox"
            checked={etirof}
            onChange={(e) => setEtirof(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-[var(--brand-primary)]"
          />
          <span>
            Ismimni Samara’ning Telegram kanalida minnatdorchilik bilan tilga
            olishlariga roziman
          </span>
        </label>

        <button
          type="button"
          onClick={() => tola(faolTizim)}
          disabled={!togri || yuborilmoqda !== null}
          className="mt-5 flex min-h-[3.25rem] w-full items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 font-semibold text-white transition hover:bg-brand-primary-hover disabled:opacity-50"
        >
          {yuborilmoqda ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Heart className="size-4" aria-hidden />
          )}
          {togri ? `${sonFormat(tanlangan)} so‘m to‘lash` : 'To‘lash'}
        </button>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-text-faint">
          <ShieldCheck className="size-3.5" aria-hidden />
          Karta ma’lumotlari {faolTizim === 'payme' ? 'Payme' : 'Click'} sahifasida
          kiritiladi — bizga ko‘rinmaydi
        </p>
      </div>
    </section>
  )
}
