'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { onlineManager } from '@tanstack/react-query'
import { BarChart3, CloudOff, Download, RefreshCw } from 'lucide-react'
import { Sahifa } from '@/components/app/sahifa'
import { useT } from '@/components/app/til-provayder'
import { useToast } from '@/components/ui/toast'
import { useAdminHolati, useAdminStatistika } from '@/lib/queries/admin'
import {
  DAVRLAR,
  foiz,
  statistikaCsv,
  type AdminStatistika,
  type Davr,
  type KunlikNuqta,
} from '@/lib/admin-statistika'
import { ilovaNativemi } from '@/lib/platform'
import type { MatnKaliti } from '@/lib/i18n'

/** Admin bo'lmagan foydalanuvchi shu yerga qaytariladi (middleware'dagi bosh sahifa) */
const BOSH_SAHIFA = '/jarayonda'

const DAVR_KALITI: Record<string, MatnKaliti> = {
  '7': 'admin.davr.7',
  '30': 'admin.davr.30',
  '90': 'admin.davr.90',
  hammasi: 'admin.davr.hammasi',
}

function useOnlayn() {
  const [onlayn, setOnlayn] = useState(true)
  useEffect(() => {
    setOnlayn(onlineManager.isOnline())
    return onlineManager.subscribe(setOnlayn)
  }, [])
  return onlayn
}

/** "2026-11-28" → "28.11" (qisqa) yoki "28.11.2026" */
function sanaMatni(iso: string, toliq = false) {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return toliq ? `${d}.${m}.${y}` : `${d}.${m}`
}

function soatDaqiqa(iso: string) {
  const s = new Date(iso)
  return `${String(s.getHours()).padStart(2, '0')}:${String(s.getMinutes()).padStart(2, '0')}`
}

export function AdminStatistikaKorinishi() {
  const t = useT()
  const router = useRouter()
  const holat = useAdminHolati()
  const admin = holat.data?.admin === true
  const [davr, setDavr] = useState<Davr>(30)
  const stat = useAdminStatistika(davr, admin)
  const onlayn = useOnlayn()

  /*
    Himoya asosan SERVERDA: admin bo'lmagan chaqiruvchiga RPC xato
    qaytaradi, shuning uchun bu sahifa hech qachon begona raqamlarni
    ko'rsata olmaydi. Bu yerdagi qaytarish — faqat interfeys: URL'ni
    qo'lda yozgan oddiy foydalanuvchi bo'sh sahifa emas, bosh sahifani
    ko'radi. Holat noma'lum (xato) bo'lsa ham qaytariladi.
  */
  const qaytarish = holat.isError || (holat.isSuccess && !admin)
  useEffect(() => {
    if (qaytarish) router.replace(BOSH_SAHIFA)
  }, [qaytarish, router])

  if (!admin) {
    // Tekshiruv tugaguncha (yoki qaytarilayotganda) hech narsa ko'rsatilmaydi
    return <div className="min-h-dvh" aria-busy="true" />
  }

  const s = stat.data
  // Kesh ko'rsatilmoqda, yangisi olinmadi: internet yo'q yoki so'rov yiqildi
  const oflaynMalumot = Boolean(s) && (!onlayn || stat.isError)

  return (
    <Sahifa
      keng
      sarlavha={t('admin.sarlavha')}
      tavsif={t('admin.tavsif')}
      belgi={
        <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft">
          <BarChart3 className="size-5 text-brand-onsoft" aria-hidden />
        </span>
      }
    >
      <Boshqaruv
        davr={davr}
        setDavr={setDavr}
        statistika={s}
        yuklanmoqda={stat.isFetching}
        oflaynMalumot={oflaynMalumot}
        onlayn={onlayn}
        yangila={() => stat.refetch()}
      />

      {!s ? (
        stat.isError || !onlayn ? (
          <div className="rounded-2xl bg-surface p-6 text-center shadow-card">
            <p className="text-base font-semibold text-text-strong">
              {onlayn ? t('admin.xato') : t('admin.oflayn')}
            </p>
            <p className="mt-1 text-sm text-text-muted">
              {onlayn ? '' : t('admin.oflaynBosh')}
            </p>
            {onlayn && (
              <button
                type="button"
                onClick={() => stat.refetch()}
                className="mt-4 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-primary-hover"
              >
                {t('admin.qaytaUrinish')}
              </button>
            )}
          </div>
        ) : (
          <Skelet />
        )
      ) : (
        <Mazmun s={s} />
      )}
    </Sahifa>
  )
}

// -------------------------------------------------------------
// Boshqaruv qatori: davr, yangilash, CSV
// -------------------------------------------------------------

function Boshqaruv({
  davr,
  setDavr,
  statistika,
  yuklanmoqda,
  oflaynMalumot,
  onlayn,
  yangila,
}: {
  davr: Davr
  setDavr: (d: Davr) => void
  statistika: AdminStatistika | undefined
  yuklanmoqda: boolean
  oflaynMalumot: boolean
  onlayn: boolean
  yangila: () => void
}) {
  const t = useT()
  const { korsat } = useToast()

  async function csvYukla() {
    if (!statistika) return
    const matn = statistikaCsv(statistika, (k) => t(`admin.csv.${k}` as MatnKaliti))
    const nom = `samara-statistika-${statistika.davr.boshi}_${statistika.davr.oxiri}.csv`
    try {
      if (ilovaNativemi()) {
        /*
          Android WebView `<a download>` va blob havolalarini
          yuklab olmaydi (fayl tizimi plagini o'rnatilmagan).
          Shuning uchun appda CSV buferga nusxalanadi — Sheets yoki
          Excel'ga to'g'ridan-to'g'ri joylashtirish mumkin.
        */
        await navigator.clipboard.writeText(matn.replace(/^﻿/, ''))
        korsat({ matn: t('admin.csvNusxalandi'), tone: 'muvaffaqiyat' })
        return
      }
      const url = URL.createObjectURL(new Blob([matn], { type: 'text/csv;charset=utf-8' }))
      const a = document.createElement('a')
      a.href = url
      a.download = nom
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      korsat({ matn: t('admin.csvXato'), tone: 'xato' })
    }
  }

  return (
    <div className="mb-5 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="radiogroup"
          aria-label={t('admin.davr')}
          className="flex rounded-xl bg-surface-sunken p-1"
        >
          {DAVRLAR.map((d) => {
            const kalit = d === null ? 'hammasi' : String(d)
            const faol = d === davr
            return (
              <button
                key={kalit}
                type="button"
                role="radio"
                aria-checked={faol}
                onClick={() => setDavr(d)}
                className={`min-h-0 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition ${
                  faol
                    ? 'bg-surface text-text-strong shadow-card'
                    : 'text-text-muted hover:text-text-strong'
                }`}
              >
                {t(DAVR_KALITI[kalit])}
              </button>
            )
          })}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={yangila}
            disabled={yuklanmoqda || !onlayn}
            className="flex min-h-0 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-text-strong transition hover:bg-surface-muted disabled:opacity-50"
          >
            <RefreshCw className={`size-4 ${yuklanmoqda ? 'animate-spin' : ''}`} aria-hidden />
            {t('admin.yangilash')}
          </button>
          <button
            type="button"
            onClick={csvYukla}
            disabled={!statistika}
            aria-label={t('admin.csvTola')}
            title={t('admin.csvTola')}
            className="flex min-h-0 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-text-strong transition hover:bg-surface-muted disabled:opacity-50"
          >
            <Download className="size-4" aria-hidden />
            {t('admin.csv')}
          </button>
        </div>
      </div>

      {statistika && (
        <p className="flex flex-wrap items-center gap-2 text-xs text-text-faint" aria-live="polite">
          {oflaynMalumot && (
            <span className="inline-flex items-center gap-1 rounded-full bg-status-progress px-2 py-0.5 font-semibold text-status-progress-text">
              <CloudOff className="size-3.5" aria-hidden />
              {t('admin.oflayn')}
            </span>
          )}
          {t('admin.oxirgiYangilanish', { vaqt: soatDaqiqa(statistika.yangilangan) })}
        </p>
      )}
    </div>
  )
}

// -------------------------------------------------------------
// Mazmun
// -------------------------------------------------------------

function Mazmun({ s }: { s: AdminStatistika }) {
  const t = useT()
  const bajarilganFoiz = foiz(s.vazifalar.bajarilgan, s.vazifalar.jami)

  return (
    <>
      <section aria-label={t('admin.kpi.jami')} className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kartochka
          nom={t('admin.kpi.jami')}
          son={s.foydalanuvchilar.jami}
          izoh={t('admin.kpi.davrda', { son: s.foydalanuvchilar.davrda })}
          asosiy
        />
        <Kartochka nom={`${t('admin.kpi.yangi')} · ${t('admin.kpi.bugun')}`} son={s.foydalanuvchilar.bugun} />
        <Kartochka nom={`${t('admin.kpi.yangi')} · ${t('admin.kpi.hafta')}`} son={s.foydalanuvchilar.hafta} />
        <Kartochka nom={`${t('admin.kpi.yangi')} · ${t('admin.kpi.oy')}`} son={s.foydalanuvchilar.oy} />
        <Kartochka nom={t('admin.kpi.dau')} son={s.faollik.dau} />
        <Kartochka nom={t('admin.kpi.wau')} son={s.faollik.wau} />
        <Kartochka nom={t('admin.kpi.mau')} son={s.faollik.mau} />
        <Kartochka
          nom={t('admin.kpi.vazifalar')}
          son={s.vazifalar.jami}
          izoh={t('admin.kpi.bajarilgan', {
            foiz: bajarilganFoiz ?? 0,
            son: s.vazifalar.bajarilgan.toLocaleString(),
          })}
        />
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <GrafikKarta sarlavha={t('admin.grafik.yangi')} nuqtalar={s.kunlik} maydon="yangi" />
        <GrafikKarta sarlavha={t('admin.grafik.faol')} nuqtalar={s.kunlik} maydon="faol" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Karta sarlavha={t('admin.retention.sarlavha')} izoh={t('admin.retention.izoh')}>
          <ul className="space-y-4">
            {s.retention.map((r) => {
              const f = foiz(r.qaytgan, r.asos)
              return (
                <li key={r.kun}>
                  <Chiziq
                    nom={t('admin.retention.kun', { n: r.kun })}
                    qiymat={f === null ? '—' : `${f}%`}
                    ulush={f ?? 0}
                    pastki={f === null ? t('admin.retention.erta') : t('admin.retention.kishi', { qaytgan: r.qaytgan, asos: r.asos })}
                  />
                </li>
              )
            })}
          </ul>
        </Karta>

        <Karta sarlavha={t('admin.platforma.sarlavha')} izoh={t('admin.platforma.izoh')}>
          <Taqsimot
            qiymatlar={s.platformalar}
            tartib={['web', 'android', 'ios', 'nomalum']}
            nom={(k) => t(`admin.platforma.${k}` as MatnKaliti)}
          />
        </Karta>

        <Karta sarlavha={t('admin.til.sarlavha')} izoh={t('admin.til.izoh')}>
          <Taqsimot
            qiymatlar={s.tillar}
            tartib={['uz', 'en', 'ru']}
            nom={(k) => ({ uz: 'O‘zbekcha', en: 'English', ru: 'Русский' })[k] ?? k}
          />
        </Karta>
      </div>

      <p className="mt-6 text-xs leading-relaxed text-text-faint">{t('admin.izoh')}</p>
    </>
  )
}

function Kartochka({
  nom,
  son,
  izoh,
  asosiy,
}: {
  nom: string
  son: number
  izoh?: string
  asosiy?: boolean
}) {
  return (
    <div className={`rounded-2xl p-4 shadow-card ${asosiy ? 'bg-brand-soft' : 'bg-surface'}`}>
      <p className={`text-xs font-medium ${asosiy ? 'text-brand-onsoft' : 'text-text-muted'}`}>{nom}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight text-text-strong tabular-nums md:text-3xl">
        {son.toLocaleString()}
      </p>
      {izoh && <p className="mt-0.5 truncate text-xs text-text-faint">{izoh}</p>}
    </div>
  )
}

function Karta({
  sarlavha,
  izoh,
  amal,
  children,
}: {
  sarlavha: string
  izoh?: string
  amal?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="min-w-0 rounded-2xl bg-surface p-4 shadow-card md:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-text-strong">{sarlavha}</h2>
          {izoh && <p className="mt-0.5 text-xs leading-snug text-text-faint">{izoh}</p>}
        </div>
        {amal}
      </div>
      {children}
    </section>
  )
}

/** Gorizontal ulush chizig'i: bitta rang, matn — matn ranglarida */
function Chiziq({
  nom,
  qiymat,
  ulush,
  pastki,
}: {
  nom: string
  qiymat: string
  ulush: number
  pastki?: string
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="truncate text-text-strong">{nom}</span>
        <span className="shrink-0 font-semibold text-text-strong tabular-nums">{qiymat}</span>
      </div>
      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-sunken">
        <div
          className="h-full rounded-full bg-brand-accent transition-all"
          style={{ width: `${Math.max(0, Math.min(100, ulush))}%` }}
        />
      </div>
      {pastki && <p className="mt-1 text-xs text-text-faint">{pastki}</p>}
    </div>
  )
}

function Taqsimot<K extends string>({
  qiymatlar,
  tartib,
  nom,
}: {
  qiymatlar: Partial<Record<K, number>>
  tartib: K[]
  nom: (k: K) => string
}) {
  const t = useT()
  const jami = tartib.reduce((a, k) => a + (qiymatlar[k] ?? 0), 0)
  // "Noma'lum" kabi 0 qiymatli ixtiyoriy qatorlar yashiriladi,
  // asosiylari (Web/Android, uz/en/ru) 0 bo'lsa ham ko'rinadi
  const korinadigan = tartib.filter((k, i) => i < 3 || (qiymatlar[k] ?? 0) > 0)
  if (jami === 0) return <p className="text-sm text-text-muted">{t('admin.malumotYoq')}</p>
  return (
    <ul className="space-y-4">
      {korinadigan.map((k) => {
        const son = qiymatlar[k] ?? 0
        const f = foiz(son, jami) ?? 0
        return (
          <li key={k}>
            <Chiziq nom={nom(k)} qiymat={`${son.toLocaleString()} · ${f}%`} ulush={f} />
          </li>
        )
      })}
    </ul>
  )
}

function Skelet() {
  return (
    <div aria-busy="true" aria-label="…">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl bg-surface shadow-card" />
        ))}
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="h-64 animate-pulse rounded-2xl bg-surface shadow-card" />
        <div className="h-64 animate-pulse rounded-2xl bg-surface shadow-card" />
      </div>
    </div>
  )
}

// -------------------------------------------------------------
// Chiziqli grafik — kutubxonasiz, yengil SVG
// -------------------------------------------------------------
// Loyihada grafik kutubxonasi yo'q; bitta seriya uchun yuzlab KB
// qo'shish o'rniga oddiy SVG yetarli. Bitta seriya — legenda
// shart emas (sarlavha nomlaydi), sichqoncha/barmoq bilan nuqta
// ustiga borilganda vertikal chiziq + qiymat ko'rinadi, raqamlarni
// aniq ko'rish uchun jadval ko'rinishi bor.

function useKenglik<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [kenglik, setKenglik] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const kuzat = new ResizeObserver(([e]) => setKenglik(e.contentRect.width))
    kuzat.observe(el)
    setKenglik(el.getBoundingClientRect().width)
    return () => kuzat.disconnect()
  }, [])
  return [ref, kenglik] as const
}

/** Y o'qi uchun "chiroyli" yuqori chegara va qadam (1, 2, 5 × 10ⁿ) */
function yShkala(eng: number): { yuqori: number; qadam: number } {
  if (eng <= 0) return { yuqori: 4, qadam: 1 }
  const xom = eng / 4
  const daraja = 10 ** Math.floor(Math.log10(xom))
  const qadam = ([1, 2, 5, 10].find((m) => m * daraja >= xom) ?? 10) * daraja
  const butun = Math.max(1, Math.round(qadam))
  return { yuqori: Math.ceil(eng / butun) * butun, qadam: butun }
}

function GrafikKarta({
  sarlavha,
  nuqtalar,
  maydon,
}: {
  sarlavha: string
  nuqtalar: KunlikNuqta[]
  maydon: 'yangi' | 'faol'
}) {
  const t = useT()
  const [jadval, setJadval] = useState(false)
  const qiymatlar = nuqtalar.map((n) => n[maydon])
  const jami = qiymatlar.reduce((a, b) => a + b, 0)
  const ortacha = nuqtalar.length ? Math.round((jami / nuqtalar.length) * 10) / 10 : 0

  return (
    <Karta
      sarlavha={sarlavha}
      izoh={
        maydon === 'yangi'
          ? t('admin.grafik.jami', { son: jami.toLocaleString() })
          : t('admin.grafik.ortacha', { son: ortacha.toLocaleString() })
      }
      amal={
        <button
          type="button"
          onClick={() => setJadval((v) => !v)}
          aria-pressed={jadval}
          className="min-h-0 shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-text-muted transition hover:bg-surface-muted hover:text-text-strong"
        >
          {t('admin.grafik.jadval')}
        </button>
      }
    >
      {jadval ? (
        <div className="max-h-64 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface text-xs text-text-faint">
              <tr>
                <th className="py-1 text-left font-medium">{t('admin.grafik.kun')}</th>
                <th className="py-1 text-right font-medium">{t('admin.grafik.soni')}</th>
              </tr>
            </thead>
            <tbody>
              {[...nuqtalar].reverse().map((n) => (
                <tr key={n.kun} className="border-t border-border-subtle">
                  <td className="py-1 text-text-muted tabular-nums">{sanaMatni(n.kun, true)}</td>
                  <td className="py-1 text-right font-medium text-text-strong tabular-nums">{n[maydon]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ChiziqliGrafik nuqtalar={nuqtalar} maydon={maydon} nom={sarlavha} />
      )}
    </Karta>
  )
}

function ChiziqliGrafik({
  nuqtalar,
  maydon,
  nom,
}: {
  nuqtalar: KunlikNuqta[]
  maydon: 'yangi' | 'faol'
  nom: string
}) {
  const t = useT()
  const [ref, kenglik] = useKenglik<HTMLDivElement>()
  const [tanlangan, setTanlangan] = useState<number | null>(null)
  const gradientId = useId()

  const B = 200 // balandlik
  const chap = 32
  const ong = 8
  const tepa = 8
  const past = 24
  const W = Math.max(kenglik, 240)
  const ichkiW = W - chap - ong
  const ichkiH = B - tepa - past

  const qiymatlar = nuqtalar.map((n) => n[maydon])
  const { yuqori, qadam } = yShkala(Math.max(0, ...qiymatlar))
  const n = nuqtalar.length
  const x = (i: number) => chap + (n <= 1 ? ichkiW / 2 : (i / (n - 1)) * ichkiW)
  const y = (v: number) => tepa + ichkiH - (v / yuqori) * ichkiH

  if (n === 0) {
    return <p className="py-10 text-center text-sm text-text-muted">{t('admin.malumotYoq')}</p>
  }

  const yol = qiymatlar.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
  const maydonYoli = `${yol}L${x(n - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z`
  const toriqlar: number[] = []
  for (let v = 0; v <= yuqori; v += qadam) toriqlar.push(v)

  // X o'qida 3–5 ta sana: boshi, oxiri va oralig'i teng bo'laklar
  const belgiSoni = Math.min(n, W < 400 ? 3 : 5)
  const xBelgilar = Array.from(new Set(
    Array.from({ length: belgiSoni }, (_, i) => Math.round((i / Math.max(1, belgiSoni - 1)) * (n - 1)))
  ))

  function tanla(clientX: number, el: SVGSVGElement) {
    const r = el.getBoundingClientRect()
    const nisbat = (clientX - r.left - chap) / ichkiW
    setTanlangan(Math.max(0, Math.min(n - 1, Math.round(nisbat * (n - 1)))))
  }

  const tn = tanlangan === null ? null : nuqtalar[tanlangan]
  const tx = tanlangan === null ? 0 : x(tanlangan)

  return (
    <div ref={ref} className="relative">
      {kenglik > 0 && (
        <svg
          width={W}
          height={B}
          viewBox={`0 0 ${W} ${B}`}
          role="img"
          aria-label={nom}
          className="block touch-pan-y select-none"
          onPointerMove={(e) => tanla(e.clientX, e.currentTarget)}
          onPointerDown={(e) => tanla(e.clientX, e.currentTarget)}
          onPointerLeave={() => setTanlangan(null)}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand-accent)" stopOpacity="0.18" />
              <stop offset="100%" stopColor="var(--brand-accent)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {toriqlar.map((v) => (
            <g key={v}>
              <line x1={chap} x2={W - ong} y1={y(v)} y2={y(v)} stroke="var(--border-subtle)" strokeWidth={1} />
              <text x={chap - 6} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--text-faint)">
                {v}
              </text>
            </g>
          ))}

          {xBelgilar.map((i) => (
            <text
              key={i}
              x={x(i)}
              y={B - 6}
              fontSize={11}
              fill="var(--text-faint)"
              textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}
            >
              {sanaMatni(nuqtalar[i].kun)}
            </text>
          ))}

          <path d={maydonYoli} fill={`url(#${gradientId})`} />
          <path d={yol} fill="none" stroke="var(--brand-accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

          {/* Oxirgi nuqta — bugungi qiymat ko'zga tashlansin */}
          <circle cx={x(n - 1)} cy={y(qiymatlar[n - 1])} r={4} fill="var(--brand-accent)" stroke="var(--surface)" strokeWidth={2} />

          {tn && (
            <g pointerEvents="none">
              <line x1={tx} x2={tx} y1={tepa} y2={tepa + ichkiH} stroke="var(--border-control)" strokeWidth={1} strokeDasharray="3 3" />
              <circle cx={tx} cy={y(tn[maydon])} r={5} fill="var(--brand-accent)" stroke="var(--surface)" strokeWidth={2} />
            </g>
          )}
        </svg>
      )}

      {tn && (
        <div
          className="pointer-events-none absolute top-0 z-10 rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 text-xs shadow-float"
          style={{
            left: Math.min(Math.max(tx - 50, 0), W - 100),
            width: 100,
          }}
        >
          <p className="text-text-faint tabular-nums">{sanaMatni(tn.kun, true)}</p>
          <p className="text-sm font-semibold text-text-strong tabular-nums">{tn[maydon]}</p>
        </div>
      )}
    </div>
  )
}
