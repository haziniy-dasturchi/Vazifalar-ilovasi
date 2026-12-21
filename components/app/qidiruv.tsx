'use client'

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  CircleCheck,
  Circle,
  CloudOff,
  FolderKanban,
  SearchX,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { useT } from './til-provayder'
import { useSupabase } from '@/lib/supabase/use-supabase'
import { kalit } from '@/lib/queries/keys'
import { usePapkalar } from '@/lib/queries/papkalar'
import { useBarchaBolimlar } from '@/lib/queries/bolimlar'
import { useOnlaynmi } from '@/lib/queries/topshiriqlar'
import { VazifaOynasi } from '@/components/vazifa/vazifa-oynasi'
import { papkaYoli } from '@/lib/yollar'
import { bugunISO, kechikkanmi, sanaMatni } from '@/lib/sana'
import { papkaIkonkasi, MUHIMLIK_RANGI } from '@/lib/papka-stillari'
import { useOrqagaYopish } from '@/lib/orqaga'
import { aylantirishniQulfla } from '@/lib/aylantirish-qulfi'
import {
  BOSHLANGICH_FILTR,
  belgilanganQismlar,
  filtrFaolmi,
  qidir,
  type HolatFiltri,
  type MuddatFiltri,
  type Natija,
  type QidiruvFiltri,
  type QidiruvTuri,
} from '@/lib/qidiruv'
import {
  qidiruvOchiqmi,
  qidiruvgaObuna,
  qidiruvniOch,
  qidiruvniYop,
  qisqaTugmaMatni,
} from '@/lib/qidiruv-oynasi'
import type { MatnKaliti } from '@/lib/i18n'
import type { Task } from '@/types/vazifalar'

/**
 * Global qidiruv: vazifalar, bo'limlar va papkalar — bitta oynada,
 * filtrlar bilan.
 *
 * Ochiladi: yon paneldagi "Qidirish" tugmasi, telefon sarlavhasidagi
 * lupa, Ctrl+K (Mac'da ⌘K) yoki "/" tugmasi.
 *
 * Telefonda butun ekranni egallaydi (klaviatura ochilganda kichik
 * oyna noqulay), kompyuterda — tepada markaziy oyna.
 *
 * Internetsiz ham ishlaydi: qidiruv mijozda, ma'lumot — keshdan
 * (sahifalarda ko'rilgan va oldingi qidiruvda yuklangan vazifalar).
 */
export function GlobalQidiruv() {
  const ochiq = useSyncExternalStore(qidiruvgaObuna, qidiruvOchiqmi, () => false)
  const [tanlanganVazifa, setTanlanganVazifa] = useState<Task | null>(null)

  // Ctrl+K / ⌘K — istalgan joydan; "/" — matn yozilmayotgan bo'lsa
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (qidiruvOchiqmi()) qidiruvniYop()
        else qidiruvniOch()
        return
      }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !qidiruvOchiqmi()) {
        const el = e.target as HTMLElement | null
        const yozmoqda =
          el?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el?.tagName ?? '')
        if (yozmoqda || document.querySelector('[role="dialog"]')) return
        e.preventDefault()
        qidiruvniOch()
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])

  return (
    <>
      {ochiq && <QidiruvPaneli vazifaniOch={setTanlanganVazifa} />}
      {tanlanganVazifa && (
        <VazifaOynasi vazifa={tanlanganVazifa} yop={() => setTanlanganVazifa(null)} />
      )}
    </>
  )
}

/** Qidiruvni ochuvchi tugma — yon panel uchun (kompyuter) */
export function QidiruvTugmasi() {
  const t = useT()
  const [belgi, setBelgi] = useState('Ctrl K')
  useEffect(() => setBelgi(qisqaTugmaMatni()), [])
  return (
    <button
      type="button"
      onClick={qidiruvniOch}
      aria-keyshortcuts="Control+K Meta+K"
      className="flex min-h-touch w-full cursor-pointer items-center gap-3 rounded-xl border border-border-subtle px-3 text-base text-text-muted transition hover:border-border-control hover:bg-surface-muted hover:text-text-strong"
    >
      <Search className="size-5 shrink-0" aria-hidden />
      <span className="flex-1 truncate text-left">{t('qidiruv.tugma')}</span>
      <kbd className="rounded-md border border-border-subtle bg-surface-muted px-1.5 py-0.5 font-sans text-xs text-text-faint">
        {belgi}
      </kbd>
    </button>
  )
}

/** Telefon sarlavhasi uchun lupa */
export function QidiruvIkonkasi() {
  const t = useT()
  return (
    <button
      type="button"
      onClick={qidiruvniOch}
      aria-label={t('qidiruv.tugma')}
      className="flex size-11 min-h-0 items-center justify-center rounded-full text-text-strong transition hover:bg-surface-muted"
    >
      <Search className="size-5" aria-hidden />
    </button>
  )
}

// -------------------------------------------------------------
// Ma'lumot
// -------------------------------------------------------------

function vazifaShaklimi(x: unknown): x is Task {
  const v = x as Partial<Task> | null
  return Boolean(v && typeof v.id === 'string' && typeof v.title === 'string' && typeof v.folder_id === 'string')
}

/**
 * Barcha vazifalar: serverdan bitta so'rov (`vazifalar` prefiksi
 * ostida — har qanday o'zgarishda o'zi yangilanadi va keshda saqlanadi)
 * + keshdagi boshqa ro'yxatlar (internetsiz yoki hali yuklanmagan
 * paytda ham nimadir topilsin, yangi qo'shilgan vazifa ham).
 */
function useQidiruvVazifalari() {
  const supabase = useSupabase()
  const qc = useQueryClient()
  const sorov = useQuery({
    queryKey: [...kalit.vazifalar, 'qidiruv'],
    queryFn: async (): Promise<Task[]> => {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .is('deleted_at', null)
        .order('updated_at', { ascending: false })
        .limit(5000)
      if (error) throw error
      return (data ?? []) as Task[]
    },
    staleTime: 60_000,
  })

  const vazifalar = useMemo(() => {
    const xarita = new Map<string, Task>()
    for (const [, qiymat] of qc.getQueriesData<unknown>({ queryKey: kalit.vazifalar })) {
      if (!Array.isArray(qiymat)) continue
      for (const v of qiymat) if (vazifaShaklimi(v) && !xarita.has(v.id)) xarita.set(v.id, v)
    }
    return [...xarita.values()]
    // `sorov.data` o'zgarganda (yoki yangilanganda) keshni qayta yig'amiz
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qc, sorov.data, sorov.dataUpdatedAt])

  return { vazifalar, yuklanmoqda: sorov.isPending && vazifalar.length === 0 }
}

// -------------------------------------------------------------
// Panel
// -------------------------------------------------------------

const TURLAR: { kalit: QidiruvTuri; matn: MatnKaliti }[] = [
  { kalit: 'hammasi', matn: 'qidiruv.tur.hammasi' },
  { kalit: 'vazifa', matn: 'qidiruv.tur.vazifa' },
  { kalit: 'bolim', matn: 'qidiruv.tur.bolim' },
  { kalit: 'papka', matn: 'qidiruv.tur.papka' },
]
const HOLATLAR: HolatFiltri[] = ['faol', 'bajarilgan', 'hammasi']
const MUDDATLAR: MuddatFiltri[] = ['hammasi', 'bugun', 'kechikkan', 'hafta', 'sanasiz']
const MUHIMLIKLAR = [1, 2, 3, 4]

function QidiruvPaneli({ vazifaniOch }: { vazifaniOch: (v: Task) => void }) {
  const t = useT()
  const router = useRouter()
  const onlayn = useOnlaynmi()
  const [sorov, setSorov] = useState('')
  const [filtr, setFiltr] = useState<QidiruvFiltri>(BOSHLANGICH_FILTR)
  const [filtrOchiq, setFiltrOchiq] = useState(false)
  const [faolIndeks, setFaolIndeks] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const royxatRef = useRef<HTMLDivElement>(null)

  useOrqagaYopish(true, qidiruvniYop)
  useEffect(() => aylantirishniQulfla(), [])
  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const { data: papkalar = [] } = usePapkalar()
  const { data: bolimlar = [] } = useBarchaBolimlar()
  const { vazifalar, yuklanmoqda } = useQidiruvVazifalari()

  const papkaNomi = useMemo(() => new Map(papkalar.map((p) => [p.id, p])), [papkalar])
  const bolimNomi = useMemo(() => new Map(bolimlar.map((b) => [b.id, b.name])), [bolimlar])

  const bosh = sorov.trim() === '' && !filtrFaolmi(filtr)
  const natijalar = useMemo(
    () => (bosh ? [] : qidir(sorov, filtr, { vazifalar, papkalar, bolimlar }, bugunISO())),
    [bosh, sorov, filtr, vazifalar, papkalar, bolimlar]
  )

  // Guruhlab ko'rsatamiz (papka → bo'lim → vazifa), klaviatura esa
  // shu tartib bo'yicha yuradi
  const tartiblangan = useMemo(() => {
    const tartib = { papka: 0, bolim: 1, vazifa: 2 } as const
    return [...natijalar].sort((a, b) => tartib[a.tur] - tartib[b.tur])
  }, [natijalar])

  useEffect(() => setFaolIndeks(0), [sorov, filtr])
  useEffect(() => {
    royxatRef.current
      ?.querySelector(`[data-indeks="${faolIndeks}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [faolIndeks])

  function och(n: Natija) {
    qidiruvniYop()
    if (n.tur === 'vazifa') {
      vazifaniOch(n.vazifa as Task)
      return
    }
    if (n.tur === 'papka') {
      router.push(papkaYoli(n.id))
      return
    }
    // `scroll: false`: aks holda Next yangi sahifani chizgach uni tepaga
    // qaytarib, quyidagi aylantirishni bekor qilardi (sinovda kuzatildi)
    router.push(papkaYoli(n.bolim.folder_id), { scroll: false })
    // Bo'lim papka sahifasida — u chizilishi bilan unga aylantiramiz
    let urinish = 0
    const izla = window.setInterval(() => {
      const el = document.querySelector(`[data-konteyner="${CSS.escape(n.id)}"]`)
      // 10 soniyagacha: papka sahifasi sekin internetda kech chiziladi
      if (el || ++urinish > 100) {
        window.clearInterval(izla)
        if (!el) return
        // Birinchi topilgani — bo'limning butun `<section>`i (sarlavhasi bilan)
        window.setTimeout(() => el.scrollIntoView({ block: 'start', behavior: 'smooth' }), 150)
      }
    }, 100)
  }

  function klavisha(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      qidiruvniYop()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setFaolIndeks((i) => Math.min(i + 1, Math.max(0, tartiblangan.length - 1)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setFaolIndeks((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      const n = tartiblangan[faolIndeks]
      if (n) {
        e.preventDefault()
        och(n)
      }
    }
  }

  const ozgartir = (q: Partial<QidiruvFiltri>) => setFiltr((f) => ({ ...f, ...q }))
  const faolFiltrlar =
    (filtr.holat !== 'faol' ? 1 : 0) +
    (filtr.muddat !== 'hammasi' ? 1 : 0) +
    (filtr.muhimlik.length > 0 ? 1 : 0) +
    (filtr.papkaId ? 1 : 0)

  let oldingiTur: Natija['tur'] | null = null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('qidiruv.tugma')}
      onKeyDown={klavisha}
      className="fixed inset-0 z-[70] flex justify-center md:items-start md:p-6 md:pt-[10vh]"
    >
      <button
        type="button"
        aria-label={t('qidiruv.yopish')}
        tabIndex={-1}
        onClick={qidiruvniYop}
        className="absolute inset-0 hidden min-h-0 cursor-default bg-brand-ink/40 backdrop-blur-[2px] md:block"
      />

      <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-surface pt-[env(safe-area-inset-top)] md:h-auto md:max-h-[80vh] md:max-w-2xl md:rounded-3xl md:pt-0 md:shadow-float">
        {/* ---- Qidiruv maydoni ---- */}
        <div className="flex items-center gap-1 border-b border-border-subtle px-2 py-2 md:px-3">
          <button
            type="button"
            onClick={qidiruvniYop}
            aria-label={t('qidiruv.yopish')}
            className="flex size-11 min-h-0 shrink-0 items-center justify-center rounded-full text-text-muted transition hover:bg-surface-muted md:hidden"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </button>
          <Search className="ml-2 hidden size-5 shrink-0 text-text-faint md:block" aria-hidden />
          <input
            ref={inputRef}
            type="search"
            value={sorov}
            onChange={(e) => setSorov(e.target.value)}
            placeholder={t('qidiruv.joy')}
            aria-label={t('qidiruv.joy')}
            aria-controls="qidiruv-natijalari"
            aria-activedescendant={tartiblangan[faolIndeks] ? `qn-${faolIndeks}` : undefined}
            enterKeyHint="search"
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-base text-text-strong outline-none placeholder:text-text-faint [&::-webkit-search-cancel-button]:hidden"
          />
          {sorov && (
            <button
              type="button"
              onClick={() => {
                setSorov('')
                inputRef.current?.focus()
              }}
              aria-label={t('qidiruv.tozalashMatn')}
              className="flex size-10 min-h-0 shrink-0 items-center justify-center rounded-full text-text-faint transition hover:bg-surface-muted hover:text-text-strong"
            >
              <X className="size-4" aria-hidden />
            </button>
          )}
          <button
            type="button"
            onClick={() => setFiltrOchiq((v) => !v)}
            aria-expanded={filtrOchiq}
            aria-controls="qidiruv-filtrlari"
            className={`relative flex h-10 min-h-0 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition ${
              filtrOchiq || faolFiltrlar > 0
                ? 'bg-brand-soft text-brand-onsoft'
                : 'text-text-muted hover:bg-surface-muted'
            }`}
          >
            <SlidersHorizontal className="size-4" aria-hidden />
            <span className="hidden sm:inline">{t('qidiruv.filtr')}</span>
            {faolFiltrlar > 0 && (
              <span className="flex size-5 items-center justify-center rounded-full bg-brand-primary text-xs font-semibold text-white">
                {faolFiltrlar}
              </span>
            )}
          </button>
        </div>

        {/* ---- Tur: doim ko'rinadi, telefonda yonga suriladi ---- */}
        <div
          role="radiogroup"
          aria-label={t('qidiruv.turi')}
          className="flex shrink-0 gap-2 overflow-x-auto px-3 py-2.5 [scrollbar-width:none] md:px-4"
        >
          {TURLAR.map(({ kalit: k, matn }) => (
            <Chip key={k} tanlangan={filtr.tur === k} onClick={() => ozgartir({ tur: k })} radio>
              {t(matn)}
            </Chip>
          ))}
        </div>

        {/* ---- Qo'shimcha filtrlar ---- */}
        {filtrOchiq && (
          <div
            id="qidiruv-filtrlari"
            className="max-h-[45dvh] shrink-0 space-y-3 overflow-y-auto border-y border-border-subtle bg-surface-muted/50 px-3 py-3 md:max-h-none md:px-4"
          >
            <FiltrQatori nom={t('qidiruv.holat')}>
              {HOLATLAR.map((h) => (
                <Chip key={h} tanlangan={filtr.holat === h} onClick={() => ozgartir({ holat: h })} radio>
                  {t(`qidiruv.holat.${h}` as MatnKaliti)}
                </Chip>
              ))}
            </FiltrQatori>
            <FiltrQatori nom={t('qidiruv.muddat')}>
              {MUDDATLAR.map((m) => (
                <Chip key={m} tanlangan={filtr.muddat === m} onClick={() => ozgartir({ muddat: m })} radio>
                  {t(`qidiruv.muddat.${m}` as MatnKaliti)}
                </Chip>
              ))}
            </FiltrQatori>
            <FiltrQatori nom={t('qidiruv.muhimlik')}>
              {MUHIMLIKLAR.map((m) => {
                const tanlangan = filtr.muhimlik.includes(m)
                return (
                  <Chip
                    key={m}
                    tanlangan={tanlangan}
                    onClick={() =>
                      ozgartir({
                        muhimlik: tanlangan ? filtr.muhimlik.filter((x) => x !== m) : [...filtr.muhimlik, m],
                      })
                    }
                  >
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: MUHIMLIK_RANGI[m] }} aria-hidden />
                    {t(`muhimlik.${m}` as MatnKaliti)}
                  </Chip>
                )
              })}
            </FiltrQatori>
            <FiltrQatori nom={t('qidiruv.papka')}>
              <select
                value={filtr.papkaId ?? ''}
                onChange={(e) => ozgartir({ papkaId: e.target.value || null })}
                aria-label={t('qidiruv.papka')}
                className="h-9 max-w-full min-w-0 rounded-full border border-border-subtle bg-surface px-3 text-sm text-text-strong"
              >
                <option value="">{t('qidiruv.papka.hammasi')}</option>
                {papkalar
                  .filter((p) => !p.is_archived)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </FiltrQatori>
            {filtrFaolmi(filtr) && (
              <button
                type="button"
                onClick={() => setFiltr(BOSHLANGICH_FILTR)}
                className="text-sm font-medium text-brand-onsoft underline underline-offset-2"
              >
                {t('qidiruv.tozalash')}
              </button>
            )}
          </div>
        )}

        {!onlayn && (
          <p className="flex shrink-0 items-center gap-2 bg-surface-sunken px-4 py-1.5 text-xs text-text-muted">
            <CloudOff className="size-3.5 shrink-0" aria-hidden />
            {t('qidiruv.offline')}
          </p>
        )}

        {/* ---- Natijalar ---- */}
        <div
          ref={royxatRef}
          id="qidiruv-natijalari"
          role="listbox"
          aria-label={t('qidiruv.natijalar', { n: tartiblangan.length })}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-1 pb-[calc(1rem+env(safe-area-inset-bottom))] md:min-h-48"
        >
          {bosh ? (
            <BoshHolat matn={t('qidiruv.bosh')} />
          ) : tartiblangan.length === 0 ? (
            yuklanmoqda ? (
              <BoshHolat matn={t('qidiruv.yuklanmoqda')} />
            ) : (
              <BoshHolat matn={t('qidiruv.topilmadi')} izoh={t('qidiruv.topilmadiMaslahat')} ikonka />
            )
          ) : (
            tartiblangan.map((n, i) => {
              const sarlavha = n.tur !== oldingiTur
              oldingiTur = n.tur
              return (
                <div key={`${n.tur}-${n.id}`}>
                  {sarlavha && (
                    <p className="px-3 pt-3 pb-1 text-xs font-semibold tracking-wide text-text-faint uppercase">
                      {t(`qidiruv.tur.${n.tur}` as MatnKaliti)}
                    </p>
                  )}
                  <NatijaQatori
                    natija={n}
                    indeks={i}
                    faol={i === faolIndeks}
                    sorov={sorov}
                    papkaNomi={papkaNomi}
                    bolimNomi={bolimNomi}
                    onHover={() => setFaolIndeks(i)}
                    onClick={() => och(n)}
                  />
                </div>
              )
            })
          )}
        </div>

        <p className="hidden shrink-0 border-t border-border-subtle px-4 py-2 text-xs text-text-faint md:block">
          {t('qidiruv.maslahat')}
        </p>
      </div>
    </div>
  )
}

function Chip({
  tanlangan,
  onClick,
  radio = false,
  children,
}: {
  tanlangan: boolean
  onClick: () => void
  radio?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      role={radio ? 'radio' : undefined}
      aria-checked={radio ? tanlangan : undefined}
      aria-pressed={radio ? undefined : tanlangan}
      onClick={onClick}
      className={`flex h-9 min-h-0 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition ${
        tanlangan
          ? 'border-brand-primary bg-brand-soft text-brand-onsoft'
          : 'border-border-subtle bg-surface text-text-muted hover:border-border-control hover:text-text-strong'
      }`}
    >
      {children}
    </button>
  )
}

function FiltrQatori({ nom, children }: { nom: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={nom}>
      <p className="mb-1.5 text-xs font-semibold text-text-faint">{nom}</p>
      {/* Telefonda bir qatorda yonga suriladi — ekran bo'yi tejaladi */}
      <div className="-mx-3 flex gap-2 overflow-x-auto px-3 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
        {children}
      </div>
    </div>
  )
}

function BoshHolat({ matn, izoh, ikonka = false }: { matn: string; izoh?: string; ikonka?: boolean }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {ikonka ? (
        <SearchX className="size-8 text-text-faint" aria-hidden />
      ) : (
        <Search className="size-8 text-text-faint" aria-hidden />
      )}
      <p className="mt-3 text-sm text-text-muted">{matn}</p>
      {izoh && <p className="mt-1 text-xs text-text-faint">{izoh}</p>}
    </div>
  )
}

function Belgilangan({ matn, sorov }: { matn: string; sorov: string }) {
  return (
    <>
      {belgilanganQismlar(matn, sorov).map((q, i) =>
        q.mos ? (
          <mark key={i} className="rounded-sm bg-amber-300/50 text-inherit">
            {q.matn}
          </mark>
        ) : (
          <span key={i}>{q.matn}</span>
        )
      )}
    </>
  )
}

function NatijaQatori({
  natija: n,
  indeks,
  faol,
  sorov,
  papkaNomi,
  bolimNomi,
  onHover,
  onClick,
}: {
  natija: Natija
  indeks: number
  faol: boolean
  sorov: string
  papkaNomi: Map<string, { name: string; icon: string | null; color: string; is_inbox?: boolean }>
  bolimNomi: Map<string, string>
  onHover: () => void
  onClick: () => void
}) {
  const t = useT()
  let ikonka: React.ReactNode
  let nom: string
  let izoh: React.ReactNode = null

  if (n.tur === 'papka') {
    const p = papkaNomi.get(n.id)
    const Ikonka = papkaIkonkasi(p?.icon ?? null, Boolean(p?.is_inbox))
    ikonka = <Ikonka className="size-5" style={{ color: p?.color }} aria-hidden />
    nom = n.papka.name
    if (n.papka.is_archived) izoh = t('qidiruv.arxivda')
  } else if (n.tur === 'bolim') {
    ikonka = <FolderKanban className="size-5 text-brand-onsoft" aria-hidden />
    nom = n.bolim.name
    izoh = papkaNomi.get(n.bolim.folder_id)?.name ?? null
  } else {
    const v = n.vazifa
    const bajarilgan = v.status === 'done'
    ikonka = bajarilgan ? (
      <CircleCheck className="size-5 text-brand-primary" aria-hidden />
    ) : (
      <Circle className="size-5" style={{ color: MUHIMLIK_RANGI[v.priority] }} aria-hidden />
    )
    nom = v.title
    const joy = [papkaNomi.get(v.folder_id)?.name, v.section_id ? bolimNomi.get(v.section_id) : null]
      .filter(Boolean)
      .join(' › ')
    const kechikkan = !bajarilgan && kechikkanmi(v.due_date)
    izoh = (
      <>
        {joy}
        {v.due_date && (
          <span className={kechikkan ? 'text-danger' : undefined}>
            {joy ? ' · ' : ''}
            {sanaMatni(v.due_date)}
          </span>
        )}
      </>
    )
  }

  return (
    <button
      type="button"
      id={`qn-${indeks}`}
      role="option"
      aria-selected={faol}
      data-indeks={indeks}
      onMouseMove={onHover}
      onClick={onClick}
      className={`flex min-h-touch w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left transition ${
        faol ? 'bg-surface-muted' : 'hover:bg-surface-muted'
      }`}
    >
      <span className="flex size-8 shrink-0 items-center justify-center">{ikonka}</span>
      <span className="min-w-0 flex-1">
        <span
          className={`block truncate text-[15px] ${
            n.tur === 'vazifa' && n.vazifa.status === 'done' ? 'text-text-faint line-through' : 'text-text-strong'
          }`}
        >
          <Belgilangan matn={nom} sorov={sorov} />
        </span>
        {izoh && <span className="block truncate text-xs text-text-muted">{izoh}</span>}
      </span>
    </button>
  )
}
