'use client'

import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Check, CircleCheck, Crown, Loader2, ShieldCheck, Sun } from 'lucide-react'
import { Sahifa } from '@/components/app/sahifa'
import { useT, useTil } from '@/components/app/til-provayder'
import { ClickBelgisi, PaymeBelgisi } from '@/components/qollab/tolov-belgilari'
import { SAMARALI_IMKONIYATLARI, useNative } from '@/components/tarif/tarif-qulfi'
import { useToast } from '@/components/ui/toast'
import { useSupabase } from '@/lib/supabase/use-supabase'
import { kalit } from '@/lib/queries/keys'
import {
  BEPUL_PAPKA_SONI,
  OYLIK_NARX,
  YILLIK_NARX,
  useTarif,
} from '@/lib/queries/tarif'
import { ILOVADA_TOLOV_KORSATILSIN } from '@/lib/qollab'
import {
  clickHavolasi,
  paymeHavolasi,
  tolovSozlamasi,
  type TolovTizimi,
} from '@/lib/xayriya'
import type { MatnKaliti } from '@/lib/i18n'

/**
 * Ta'riflar: "Oddiy kun" va "Samarali kun".
 *
 * To'lov — mavjud Payme/Click oqimi (`obuna_yarat` → to'lov sahifasi →
 * server tasdig'i). Tasdiq kelgach bazadagi trigger obunani uzaytiradi.
 *
 * Ilovada (Android/iOS) to'lov bloki yo'q — do'kon qoidasi
 * (`lib/qollab.ts`: ILOVADA_TOLOV_KORSATILSIN). Obuna hisobga bog'langan,
 * shuning uchun saytda olingan obuna ilovada ham darhol ochiladi.
 */

const QAYTISH_BELGISI = 'obuna'

type XomNatija<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>
function xom(supabase: ReturnType<typeof useSupabase>) {
  return supabase as unknown as {
    rpc: (n: 'obuna_yarat', a: { p_tizim: TolovTizimi; p_oylar: number }) => XomNatija<string>
    from: (t: 'xayriyalar') => {
      select: (q: 'holat') => {
        eq: (u: 'maqsad', q: 'obuna') => {
          order: (u: 'created_at', s: { ascending: boolean }) => {
            limit: (n: number) => { maybeSingle: () => XomNatija<{ holat: string }> }
          }
        }
      }
    }
  }
}

const sonFormat = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')

const ODDIY_IMKONIYATLARI: MatnKaliti[] = ['tarif.imk.vazifalar', 'tarif.imk.eslatma', 'tarif.imk.papka3']

export function TariflarKorinishi() {
  const t = useT()
  const { til } = useTil()
  const { data: tarif, samarali } = useTarif()
  const native = useNative()
  const tolovKorinadi = !native || ILOVADA_TOLOV_KORSATILSIN

  const sana = (iso: string) =>
    new Date(iso).toLocaleDateString(til === 'uz' ? 'uz-UZ' : til, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })

  return (
    <Sahifa sarlavha={t('tarif.sarlavha')} tavsif={t('tarif.tavsif')}>
      <div className="space-y-4">
        {/* Joriy holat */}
        {tarif && (
          <div className="flex items-center gap-3 rounded-2xl bg-surface p-4 shadow-card">
            <span
              className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
                samarali ? 'bg-brand-soft text-brand-onsoft' : 'bg-surface-muted text-text-muted'
              }`}
            >
              {samarali ? <Crown className="size-5" aria-hidden /> : <Sun className="size-5" aria-hidden />}
            </span>
            <div className="min-w-0">
              <p className="text-xs text-text-muted">{t('tarif.joriy')}</p>
              <p className="font-semibold text-text-strong">
                {samarali ? t('tarif.samarali') : t('tarif.oddiy')}
              </p>
              {samarali && tarif.tugash && (
                <p className="text-xs text-text-muted">
                  {tarif.sinov
                    ? t('tarif.sinov', { sana: sana(tarif.tugash) })
                    : t('tarif.gacha', { sana: sana(tarif.tugash) })}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <TarifKartasi
            nom={t('tarif.oddiy')}
            narx={t('tarif.bepul')}
            belgi={<Sun className="size-5" aria-hidden />}
            imkoniyatlar={ODDIY_IMKONIYATLARI.map((k) => t(k, { n: BEPUL_PAPKA_SONI }))}
            faol={tarif !== undefined && !samarali}
          />
          <TarifKartasi
            nom={t('tarif.samarali')}
            narx={
              <>
                {sonFormat(OYLIK_NARX)}
                <span className="ml-1 text-sm font-medium text-text-muted">{t('tarif.somOyiga')}</span>
              </>
            }
            belgi={<Crown className="size-5" aria-hidden />}
            imkoniyatlar={[
              ...ODDIY_IMKONIYATLARI.slice(0, 2).map((k) => t(k)),
              ...SAMARALI_IMKONIYATLARI.map((k) => t(k)),
            ]}
            faol={tarif !== undefined && samarali}
            ajratilgan
          />
        </div>

        {tolovKorinadi && <ObunaTolovi />}

        <p className="px-1 text-center text-xs text-text-faint">{t('tarif.malumotSaqlanadi')}</p>
      </div>
    </Sahifa>
  )
}

function TarifKartasi({
  nom,
  narx,
  belgi,
  imkoniyatlar,
  faol,
  ajratilgan,
}: {
  nom: string
  narx: React.ReactNode
  belgi: React.ReactNode
  imkoniyatlar: string[]
  faol: boolean
  ajratilgan?: boolean
}) {
  const t = useT()
  return (
    <section
      className={`rounded-2xl bg-surface p-5 shadow-card ${
        ajratilgan ? 'ring-2 ring-brand-primary' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-xl bg-brand-soft text-brand-onsoft">
            {belgi}
          </span>
          <h2 className="text-base font-bold text-text-strong">{nom}</h2>
        </div>
        {faol && (
          <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand-onsoft">
            {t('tarif.joriy')}
          </span>
        )}
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-text-strong tabular-nums">{narx}</p>
      <ul className="mt-4 space-y-2">
        {imkoniyatlar.map((m) => (
          <li key={m} className="flex items-start gap-2 text-sm text-text-strong">
            <Check className="mt-0.5 size-4 shrink-0 text-brand-primary" aria-hidden />
            {m}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Saytda: davr tanlash va Payme/Click orqali to'lash */
function ObunaTolovi() {
  const t = useT()
  const supabase = useSupabase()
  const qc = useQueryClient()
  const { korsat } = useToast()
  const sozlama = tolovSozlamasi()

  const [oylar, setOylar] = useState<1 | 12>(1)
  const [yuborilmoqda, setYuborilmoqda] = useState<TolovTizimi | null>(null)
  const [natija, setNatija] = useState<'tekshirilmoqda' | 'tolandi' | 'kutilmoqda' | null>(null)

  // To'lovdan qaytdikmi? Tasdiq serverga biroz kechikib kelishi mumkin
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    if (!q.has(QAYTISH_BELGISI)) return
    window.history.replaceState(null, '', window.location.pathname)
    setNatija('tekshirilmoqda')

    let toxtat = false
    void (async () => {
      for (let urinish = 0; urinish < 8 && !toxtat; urinish++) {
        const { data } = await xom(supabase)
          .from('xayriyalar')
          .select('holat')
          .eq('maqsad', 'obuna')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
        if (data?.holat === 'tolandi') {
          await qc.invalidateQueries({ queryKey: kalit.tarif })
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
  }, [supabase, qc])

  const summa = oylar === 12 ? YILLIK_NARX : OYLIK_NARX

  async function tola(tizim: TolovTizimi) {
    if (yuborilmoqda) return
    setYuborilmoqda(tizim)
    try {
      const { data: id, error } = await xom(supabase).rpc('obuna_yarat', {
        p_tizim: tizim,
        p_oylar: oylar,
      })
      if (error || typeof id !== 'string') throw error ?? new Error('ID qaytmadi')
      const qaytish = `${window.location.origin}${window.location.pathname}?${QAYTISH_BELGISI}=1`
      window.location.href =
        tizim === 'payme'
          ? paymeHavolasi(sozlama.payme!, id, summa, qaytish)
          : clickHavolasi(sozlama.click!, id, summa, qaytish)
    } catch {
      korsat({ matn: t('tarif.boshlanmadi'), tone: 'xato' })
      setYuborilmoqda(null)
    }
  }

  const tizimlar: TolovTizimi[] = [
    ...(sozlama.payme ? (['payme'] as const) : []),
    ...(sozlama.click ? (['click'] as const) : []),
  ]
  if (tizimlar.length === 0) return null

  return (
    <section className="space-y-3 rounded-2xl bg-surface p-4 shadow-card md:p-5">
      {natija === 'tolandi' ? (
        <div className="flex items-start gap-3 rounded-xl bg-brand-soft p-4 text-sm font-semibold text-text-strong">
          <CircleCheck className="size-5 shrink-0 text-brand-onsoft" aria-hidden />
          {t('tarif.tolandi')}
        </div>
      ) : natija === 'tekshirilmoqda' ? (
        <p className="flex items-center justify-center gap-2 rounded-xl bg-surface-muted p-3 text-sm text-text-muted">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          {t('tarif.tekshirilmoqda')}
        </p>
      ) : natija === 'kutilmoqda' ? (
        <p className="rounded-xl bg-surface-muted p-3 text-center text-sm text-text-muted">
          {t('tarif.kutilmoqda')}
        </p>
      ) : null}

      {/* Davr */}
      <div role="radiogroup" aria-label={t('tarif.davr')} className="grid grid-cols-2 gap-2">
        {([1, 12] as const).map((o) => {
          const tanlangan = oylar === o
          return (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={tanlangan}
              onClick={() => setOylar(o)}
              className={`flex min-h-[3.5rem] flex-col items-center justify-center rounded-xl border-2 px-3 py-2 transition ${
                tanlangan
                  ? 'border-brand-primary bg-brand-soft'
                  : 'border-border-subtle hover:border-brand-primary/50'
              }`}
            >
              <span className="text-sm font-semibold text-text-strong">
                {o === 1 ? t('tarif.oy1') : t('tarif.oy12')}
              </span>
              <span className="text-xs text-text-muted tabular-nums">
                {sonFormat(o === 1 ? OYLIK_NARX : YILLIK_NARX)} so‘m
                {o === 12 && (
                  <span className="ml-1 font-semibold text-brand-onsoft">· {t('tarif.yillikTejov')}</span>
                )}
              </span>
            </button>
          )
        })}
      </div>

      <p className="pt-1 text-sm font-medium text-text-muted">{t('tarif.tolashSarlavha')}</p>
      <div className={`grid gap-2 ${tizimlar.length > 1 ? 'grid-cols-2' : ''}`}>
        {tizimlar.map((tz) => (
          <button
            key={tz}
            type="button"
            onClick={() => tola(tz)}
            disabled={yuborilmoqda !== null}
            aria-label={t('tarif.orqaliTolash', {
              tizim: tz === 'payme' ? 'Payme' : 'Click',
              summa: sonFormat(summa),
            })}
            className="flex min-h-[3.5rem] items-center justify-center gap-2 rounded-xl border-2 border-border-subtle px-3 transition hover:border-brand-primary hover:bg-brand-soft disabled:opacity-50"
          >
            {yuborilmoqda === tz ? (
              <Loader2 className="size-5 animate-spin text-text-muted" aria-hidden />
            ) : tz === 'payme' ? (
              <PaymeBelgisi className="h-7" />
            ) : (
              <ClickBelgisi className="h-7 text-text-strong" />
            )}
          </button>
        ))}
      </div>

      <p className="flex items-center justify-center gap-1.5 text-xs text-text-faint">
        <ShieldCheck className="size-3.5" aria-hidden />
        {t('tarif.karta')}
      </p>
    </section>
  )
}
