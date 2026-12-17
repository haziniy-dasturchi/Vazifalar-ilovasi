'use client'

import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { BadgeCheck, CalendarRange, Check, CircleCheck, Crown, Loader2, Receipt, ShieldCheck, Sun } from 'lucide-react'
import { Sahifa } from '@/components/app/sahifa'
import { useT } from '@/components/app/til-provayder'
import { ClickBelgisi, PaymeBelgisi } from '@/components/qollab/tolov-belgilari'
import { SAMARALI_IMKONIYATLARI, useNative } from '@/components/tarif/tarif-qulfi'
import { useToast } from '@/components/ui/toast'
import { useSupabase } from '@/lib/supabase/use-supabase'
import { kalit } from '@/lib/queries/keys'
import {
  BEPUL_PAPKA_SONI,
  OYLIK_NARX,
  YILLIK_NARX,
  tolanganObunaFaolmi,
  useObunaTolovlari,
  useTarif,
  type ObunaTolovi,
} from '@/lib/queries/tarif'
import { toliqSana } from '@/lib/sana'
import { ILOVADA_TOLOV_KORSATILSIN } from '@/lib/qollab'
import { DOMEN } from '@/lib/huquqiy'
import { ilovaNativemi } from '@/lib/platform'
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
  const { data: tarif, samarali } = useTarif()
  const { data: tolovlar = [] } = useObunaTolovlari()
  const native = useNative()
  const tolovKorinadi = !native || ILOVADA_TOLOV_KORSATILSIN
  const tolangan = tolanganObunaFaolmi(tolovlar)

  const holat: ObunaHolati = !tarif
    ? 'yuklanmoqda'
    : !samarali
      ? 'oddiy'
      : tolangan
        ? 'obuna'
        : tarif.sinov && !tarif.sovga
          ? 'sinov'
          : 'sovga'

  return (
    <Sahifa sarlavha={t('tarif.sarlavha')} tavsif={t('tarif.tavsif')}>
      <div className="space-y-4">
        {tarif && <HolatKartasi holat={holat} tugash={tarif.tugash} />}

        <div className="grid gap-4 md:grid-cols-2">
          <TarifKartasi
            nom={t('tarif.oddiy')}
            narx={t('tarif.bepul')}
            belgi={<Sun className="size-5" aria-hidden />}
            imkoniyatlar={ODDIY_IMKONIYATLARI.map((k) => t(k, { n: BEPUL_PAPKA_SONI }))}
            belgiMatn={holat === 'oddiy' ? t('tarif.joriy') : null}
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
            belgiMatn={
              holat === 'obuna'
                ? t('tarif.obunaQilingan')
                : holat === 'sinov'
                  ? t('tarif.sinovDavri')
                  : holat === 'sovga'
                    ? t('tarif.joriy')
                    : null
            }
            tasdiqlangan={holat === 'obuna'}
            ajratilgan
          />
        </div>

        {tolovKorinadi && (
          <ObunaTolovi tugash={samarali ? (tarif?.tugash ?? null) : null} tolagan={tolangan} />
        )}

        {tolovlar.length > 0 && <TolovlarTarixi tolovlar={tolovlar} />}

        <p className="px-1 text-center text-xs text-text-faint">{t('tarif.malumotSaqlanadi')}</p>
      </div>
    </Sahifa>
  )
}

type ObunaHolati = 'yuklanmoqda' | 'oddiy' | 'obuna' | 'sinov' | 'sovga'

const KUN_MS = 86_400_000

/** Bugundan qancha kun qoldi (yaxlitlab yuqoriga, kamida 0) */
function qolganKun(iso: string): number {
  return Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / KUN_MS))
}

/**
 * Tepadagi holat: odam bir qarashda bilsin — obuna qilinganmi,
 * qachongacha va necha kun qoldi. Obunada muddat chizig'i ham bor.
 */
function HolatKartasi({ holat, tugash }: { holat: ObunaHolati; tugash: string | null }) {
  const t = useT()
  const qoldi = tugash ? qolganKun(tugash) : 0
  const faol = holat === 'obuna' || holat === 'sinov' || holat === 'sovga'

  const sarlavha =
    holat === 'obuna'
      ? t('tarif.h.obuna')
      : holat === 'sinov'
        ? t('tarif.h.sinov')
        : holat === 'sovga'
          ? t('tarif.h.sovga')
          : t('tarif.h.oddiy')

  return (
    <section
      className={`overflow-hidden rounded-2xl p-4 shadow-card md:p-5 ${
        holat === 'obuna' ? 'bg-brand-soft' : 'bg-surface'
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${
            faol ? 'bg-brand-primary text-white' : 'bg-surface-muted text-text-muted'
          }`}
        >
          {holat === 'obuna' ? (
            <BadgeCheck className="size-6" aria-hidden />
          ) : faol ? (
            <Crown className="size-5" aria-hidden />
          ) : (
            <Sun className="size-5" aria-hidden />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className={`font-semibold ${holat === 'obuna' ? 'text-brand-onsoft' : 'text-text-strong'}`}>
            {sarlavha}
          </p>
          {faol && tugash ? (
            <p className="text-sm text-text-muted">
              {t('tarif.h.gacha', { sana: toliqSana(tugash) })}
            </p>
          ) : (
            <p className="text-sm text-text-muted">{t('tarif.h.oddiyIzoh')}</p>
          )}
        </div>
        {faol && tugash && (
          <div className="shrink-0 text-right">
            <p className="text-2xl leading-none font-bold text-text-strong tabular-nums">{qoldi}</p>
            <p className="mt-1 text-xs text-text-muted">{t('tarif.h.kunQoldi')}</p>
          </div>
        )}
      </div>
      {faol && tugash && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
          <div
            className="h-full rounded-full bg-brand-primary"
            // 30 kunlik shkala: ko'p qolgan bo'lsa to'la
            style={{ width: `${Math.min(100, Math.max(4, (qoldi / 30) * 100))}%` }}
          />
        </div>
      )}
    </section>
  )
}

function TarifKartasi({
  nom,
  narx,
  belgi,
  imkoniyatlar,
  belgiMatn,
  tasdiqlangan,
  ajratilgan,
}: {
  nom: string
  narx: React.ReactNode
  belgi: React.ReactNode
  imkoniyatlar: string[]
  /** O'ng yuqoridagi belgi: "Joriy ta'rif", "Obuna qilingan"… */
  belgiMatn: string | null
  tasdiqlangan?: boolean
  ajratilgan?: boolean
}) {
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
        {belgiMatn && (
          <span
            className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
              tasdiqlangan ? 'bg-brand-primary text-white' : 'bg-brand-soft text-brand-onsoft'
            }`}
          >
            {tasdiqlangan && <Check className="size-3.5" aria-hidden />}
            {belgiMatn}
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
function ObunaTolovi({ tugash, tolagan }: { tugash: string | null; tolagan: boolean }) {
  const t = useT()
  const supabase = useSupabase()
  const qc = useQueryClient()
  const { korsat } = useToast()
  const sozlama = tolovSozlamasi()

  const [oylar, setOylar] = useState<1 | 12>(1)
  const [yuborilmoqda, setYuborilmoqda] = useState<TolovTizimi | null>(null)
  const [natija, setNatija] = useState<'tekshirilmoqda' | 'tolandi' | 'kutilmoqda' | null>(null)

  // Ilovada to'lov tizim brauzerida ochiladi — odam ilovaga qaytganda
  // (ekran yana ko'rinsa) natijani tekshiramiz
  const [ilovadaKutilmoqda, setIlovadaKutilmoqda] = useState(false)
  const [tekshiruv, setTekshiruv] = useState(0)
  useEffect(() => {
    if (!ilovadaKutilmoqda) return
    const qaytdi = () => {
      if (document.visibilityState !== 'visible') return
      setIlovadaKutilmoqda(false)
      setYuborilmoqda(null)
      setTekshiruv((n) => n + 1)
    }
    document.addEventListener('visibilitychange', qaytdi)
    return () => document.removeEventListener('visibilitychange', qaytdi)
  }, [ilovadaKutilmoqda])

  // To'lovdan qaytdikmi? Tasdiq serverga biroz kechikib kelishi mumkin
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    if (tekshiruv === 0) {
      if (!q.has(QAYTISH_BELGISI)) return
      window.history.replaceState(null, '', window.location.pathname)
    }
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
  }, [supabase, qc, tekshiruv])

  const summa = oylar === 12 ? YILLIK_NARX : OYLIK_NARX
  // Obuna faol bo'lsa — yangi to'lov joriy muddat TUGAGACH boshlanadi
  const uzaytirish = tugash !== null && Date.parse(tugash) > Date.now()
  const davrBoshi = uzaytirish ? Date.parse(tugash!) : Date.now()
  const davrOxiri = davrBoshi + (oylar === 12 ? 365 : 30) * KUN_MS

  async function tola(tizim: TolovTizimi) {
    if (yuborilmoqda) return
    setYuborilmoqda(tizim)
    try {
      const { data: id, error } = await xom(supabase).rpc('obuna_yarat', {
        p_tizim: tizim,
        p_oylar: oylar,
      })
      if (error || typeof id !== 'string') throw error ?? new Error('ID qaytmadi')
      const native = ilovaNativemi()
      // Ilovaning o'z manzili (https://localhost) tashqi brauzerdan
      // ochilmaydi — ilovada to'lovdan keyin sayt sahifasiga qaytiladi
      const qaytish = native
        ? `${DOMEN}/obuna?${QAYTISH_BELGISI}=1`
        : `${window.location.origin}${window.location.pathname}?${QAYTISH_BELGISI}=1`
      if (native) setIlovadaKutilmoqda(true)
      // Capacitor boshqa domenga o'tishni tizim brauzerida ochadi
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

      <div>
        <h2 className="font-semibold text-text-strong">
          {tolagan ? t('tarif.uzaytirish') : t('tarif.obunaBolish')}
        </h2>
        <p className="mt-0.5 text-sm text-text-muted">
          {tolagan
            ? t('tarif.uzaytirishIzoh')
            : uzaytirish
              ? t('tarif.sovgadanKeyinIzoh', { sana: toliqSana(tugash!) })
              : t('tarif.obunaBolishIzoh')}
        </p>
      </div>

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

      {/* Shu to'lov qaysi kunlar uchun — "keyingi oylar uchunmi?" degan savolga javob */}
      <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted px-3.5 py-2.5 text-sm">
        <span className="flex min-w-0 items-center gap-2 text-text-muted">
          <CalendarRange className="size-4 shrink-0" aria-hidden />
          {t('tarif.davrUchun')}
        </span>
        <span className="text-right font-semibold text-text-strong tabular-nums">
          {toliqSana(new Date(davrBoshi).toISOString())} — {toliqSana(new Date(davrOxiri).toISOString())}
        </span>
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

const DAVR_HOLATI = {
  faol: 'tarif.davrFaol',
  navbatda: 'tarif.davrNavbatda',
  tugagan: 'tarif.davrTugagan',
} as const satisfies Record<string, MatnKaliti>

/** To'lovlar tarixi: qachon, qancha, qaysi tizim, qaysi davr uchun */
function TolovlarTarixi({ tolovlar }: { tolovlar: ObunaTolovi[] }) {
  const t = useT()
  const hozir = Date.now()

  return (
    <section className="rounded-2xl bg-surface p-4 shadow-card md:p-5">
      <h2 className="flex items-center gap-2 font-semibold text-text-strong">
        <Receipt className="size-4 text-brand-onsoft" aria-hidden />
        {t('tarif.tarix')}
      </h2>
      <ul className="mt-3 divide-y divide-border-subtle">
        {tolovlar.map((x) => {
          const boshi = x.obuna_boshi ? Date.parse(x.obuna_boshi) : null
          const oxiri = x.obuna_oxiri ? Date.parse(x.obuna_oxiri) : null
          const holat =
            boshi === null || oxiri === null
              ? null
              : oxiri <= hozir
                ? 'tugagan'
                : boshi > hozir
                  ? 'navbatda'
                  : 'faol'
          const oy = (x.obuna_kun ?? 30) >= 365 ? t('tarif.oy12') : t('tarif.oy1')
          return (
            <li key={x.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <span className="flex w-16 shrink-0 justify-center">
                {x.tizim === 'payme' ? (
                  <PaymeBelgisi className="h-5" />
                ) : (
                  <ClickBelgisi className="h-5 text-text-strong" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-text-strong">
                  {oy} · {sonFormat(Math.round(x.summa_tiyin / 100))} so‘m
                </span>
                <span className="block text-xs text-text-muted">
                  {boshi !== null && oxiri !== null
                    ? `${toliqSana(x.obuna_boshi!)} — ${toliqSana(x.obuna_oxiri!)}`
                    : x.tolandi_at
                      ? t('tarif.tolanganSana', { sana: toliqSana(x.tolandi_at) })
                      : ''}
                </span>
              </span>
              {holat && (
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    holat === 'faol'
                      ? 'bg-brand-soft text-brand-onsoft'
                      : holat === 'navbatda'
                        ? 'bg-status-progress text-status-progress-text'
                        : 'bg-surface-muted text-text-muted'
                  }`}
                >
                  {t(DAVR_HOLATI[holat])}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
