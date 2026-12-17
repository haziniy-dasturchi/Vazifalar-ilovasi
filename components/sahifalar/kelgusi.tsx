'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { Sahifa } from '@/components/app/sahifa'
import { XatoHolati, Yuklanmoqda } from '@/components/ui/holatlar'
import { VazifaQatori } from '@/components/vazifa/vazifa-qatori'
import { useKelgusiVazifalar } from '@/lib/queries/vazifalar'
import { usePapkalar } from '@/lib/queries/papkalar'
import { useBolimNomlari } from '@/lib/queries/bolimlar'
import { bugunISO, isoDan, isoGa, oyNomi, sanaMatni, toliqSana } from '@/lib/sana'
import { iyerarxiya, kunTartibi, saralash, subtasklar } from '@/lib/vazifa-yordam'
import { TartibliVazifalar } from '@/components/vazifa/tartibli-vazifalar'
import type { Task } from '@/types/vazifalar'
import type { MatnKaliti } from '@/lib/i18n'
import { useT } from '@/components/app/til-provayder'
import { useOrqagaYopish } from '@/lib/orqaga'

/** Dushanbadan boshlab hafta kunlari qisqartmasi */
const HAFTA_KUNLARI: MatnKaliti[] = [
  'kun.1.qisqa', 'kun.2.qisqa', 'kun.3.qisqa', 'kun.4.qisqa',
  'kun.5.qisqa', 'kun.6.qisqa', 'kun.7.qisqa',
]

/** Ro'yxat kamida shuncha kunni ko'rsatadi (asosiy kesh oralig'i) */
const ASOSIY_ORALIQ = 30

/**
 * Kelgusi — Todoist'ning "Upcoming"iga o'xshash:
 *
 *  * tepada oy nomi (bosilsa — oy kalendari) va hafta kunlari qatori;
 *  * pastda ertadan boshlab har bir kun o'z sarlavhasi bilan — ishi yo'q
 *    kunlar ham ixcham ko'rinadi, shunda istalgan sanaga "sakrash" mumkin;
 *  * aylantirilganda tepadagi tanlangan kun o'zi siljiydi.
 */
export function KelgusiKorinishi() {
  const t = useT()
  const bugun = bugunISO()
  const ertaga = isoGa(addDays(isoDan(bugun), 1))
  const [tanlangan, setTanlangan] = useState(ertaga)
  const [oyOchiq, setOyOchiq] = useState(false)
  // Hafta qatori qaysi haftani ko'rsatyapti (tanlangan kunga ergashadi,
  // lekin strelkalar bilan alohida varaqlanadi)
  const [hafta, setHafta] = useState(() => isoGa(startOfWeek(isoDan(ertaga), { weekStartsOn: 1 })))

  // Ro'yxat oralig'i: 30 kun yoki tanlangan haftaning oxirigacha
  const oraliq = (kun: string) =>
    Math.max(
      ASOSIY_ORALIQ,
      differenceInCalendarDays(endOfWeek(isoDan(kun), { weekStartsOn: 1 }), isoDan(bugun)) + 7
    )
  const kunSoni = oraliq(tanlangan)
  const { data, isPending, isError, isPlaceholderData, refetch } = useKelgusiVazifalar(kunSoni)
  const { data: papkalar } = usePapkalar()
  const bolimNomlari = useBolimNomlari()
  const papkaMap = new Map(papkalar?.map((p) => [p.id, p]))

  const { otalar, bolalar } = iyerarxiya(data ?? [])

  // Sana bo'yicha guruhlash
  const kunlar = useMemo(() => {
    const m = new Map<string, Task[]>()
    for (const v of saralash(otalar)) {
      if (!v.due_date) continue
      const royxat = m.get(v.due_date)
      if (royxat) royxat.push(v)
      else m.set(v.due_date, [v])
    }
    return m
    // `otalar` har chizishda yangi massiv — ma'lumot o'zgarganda qayta hisoblaymiz
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  // Ertadan oraliq oxirigacha uzluksiz kunlar
  const barchaKunlar = useMemo(
    () =>
      eachDayOfInterval({
        start: isoDan(ertaga),
        end: addDays(isoDan(bugun), kunSoni),
      }).map(isoGa),
    [ertaga, bugun, kunSoni]
  )

  // ---- Aylantirish ↔ tanlangan kun ----
  const kunRef = useRef(new Map<string, HTMLElement>())
  const qolda = useRef(0) // dastur aylantirayotgan payt (ms) — kuzatuvchi aralashmasin
  const tepaRef = useRef<HTMLDivElement>(null)

  const kungaOt = useCallback((iso: string, silliq = true) => {
    const el = kunRef.current.get(iso)
    if (!el) return false
    // Yopishqoq kalendar YOPISHGANDAGI pastki cheti (hozir sahifa
    // tepasida bo'lsa ham): uning `top` qiymati + balandligi
    const t = tepaRef.current
    const tepa = t ? (parseFloat(getComputedStyle(t).top) || 0) + t.offsetHeight : 0
    const y = window.scrollY + el.getBoundingClientRect().top - tepa - 8
    qolda.current = Date.now()
    window.scrollTo({ top: y, behavior: silliq ? 'smooth' : 'auto' })
    return true
  }, [])

  function tanla(iso: string) {
    const kun = iso < ertaga ? ertaga : iso
    setTanlangan(kun)
    setHafta(isoGa(startOfWeek(isoDan(kun), { weekStartsOn: 1 })))
    setOyOchiq(false)
    // Uzoq sana tanlansa ro'yxat kengayadi va yangi ishlar yuklanib,
    // kunlar pastga siljiydi — ma'lumot to'liq kelgach yana o'tamiz
    if (oraliq(kun) > kunSoni) kutilayotgan.current = kun
    kungaOt(kun)
  }
  const kutilayotgan = useRef<string | null>(null)
  useEffect(() => {
    const kun = kutilayotgan.current
    if (!kun || isPlaceholderData || isPending) return
    // Ro'yxat chizilib bo'lgach (keyingi kadrda) — siljish hisobga olinadi
    const kadr = requestAnimationFrame(() => {
      if (kungaOt(kun, false)) kutilayotgan.current = null
    })
    return () => cancelAnimationFrame(kadr)
  }, [data, isPlaceholderData, isPending, kungaOt])

  useEffect(() => {
    function aylantirildi() {
      if (Date.now() - qolda.current < 1200) return
      const tepa = (tepaRef.current?.getBoundingClientRect().bottom ?? 0) + 16
      let joriy: string | null = null
      for (const iso of barchaKunlar) {
        const el = kunRef.current.get(iso)
        if (!el) continue
        if (el.getBoundingClientRect().top <= tepa) joriy = iso
        else break
      }
      const kun = joriy ?? ertaga
      setTanlangan((eski) => (eski === kun ? eski : kun))
      setHafta(isoGa(startOfWeek(isoDan(kun), { weekStartsOn: 1 })))
    }
    window.addEventListener('scroll', aylantirildi, { passive: true })
    return () => window.removeEventListener('scroll', aylantirildi)
  }, [barchaKunlar, ertaga])

  // "Ertaga · 18-dekabr", uzoqroq kunlarda — "Seshanba · 9-fevral 2027"
  function kunSarlavhasi(sana: string) {
    const toliq = toliqSana(sana)
    const qisqa = sanaMatni(sana)
    if (qisqa !== toliq) return `${qisqa} · ${toliq}`
    const n = isoDan(sana).getDay() || 7
    return `${t(`kun.${n}.toliq` as MatnKaliti)} · ${toliq}`
  }

  const haftaKunlari = eachDayOfInterval({
    start: isoDan(hafta),
    end: addDays(isoDan(hafta), 6),
  }).map(isoGa)
  const korinishOy = isoDan(tanlangan)

  return (
    <Sahifa sarlavha={t('nav.kelgusi')}>
      {/* Yopishqoq kalendar: telefonda mobil sarlavha ostida */}
      <div
        ref={tepaRef}
        className="sticky top-[calc(3.8rem+env(safe-area-inset-top))] z-20 -mx-4 mb-4 border-b border-border-subtle bg-surface-muted px-4 pt-1 pb-3 md:top-0 md:-mx-8 md:px-8 md:pt-3"
      >
        <div className="relative flex items-center gap-1">
          <button
            type="button"
            onClick={() => setOyOchiq((v) => !v)}
            aria-expanded={oyOchiq}
            aria-haspopup="dialog"
            aria-label={t('kelgusi.oyniTanlash')}
            className="-ml-2 flex min-h-touch items-center gap-1.5 rounded-xl px-2 text-lg font-bold text-text-strong transition hover:bg-surface"
          >
            <span className="first-letter:uppercase">
              {oyNomi(isoDan(hafta).getMonth())} {isoDan(hafta).getFullYear()}
            </span>
            <ChevronDown
              className={`size-5 text-text-muted transition ${oyOchiq ? 'rotate-180' : ''}`}
              aria-hidden
            />
          </button>

          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => setHafta((h) => isoGa(addDays(isoDan(h), -7)))}
              disabled={addDays(isoDan(hafta), 6) < isoDan(ertaga)}
              aria-label={t('kelgusi.oldingiHafta')}
              className="flex size-9 min-h-0 items-center justify-center rounded-lg text-text-muted transition hover:bg-surface hover:text-text-strong disabled:opacity-30"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setHafta((h) => isoGa(addDays(isoDan(h), 7)))}
              aria-label={t('kelgusi.keyingiHafta')}
              className="flex size-9 min-h-0 items-center justify-center rounded-lg text-text-muted transition hover:bg-surface hover:text-text-strong"
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => tanla(ertaga)}
              className="min-h-0 rounded-lg border border-border-subtle px-3 py-1.5 text-sm font-medium text-text-strong transition hover:bg-surface"
            >
              {t('kelgusi.ertaga')}
            </button>
          </div>

          {oyOchiq && (
            <OyKalendari
              boshlangich={korinishOy}
              tanlangan={tanlangan}
              ertaga={ertaga}
              ishliKunlar={kunlar}
              tanla={tanla}
              yop={() => setOyOchiq(false)}
            />
          )}
        </div>

        {/* Hafta qatori */}
        <div className="mt-1 grid grid-cols-7 gap-1">
          {haftaKunlari.map((iso, i) => {
            const d = isoDan(iso)
            const otgan = iso < ertaga
            const faol = iso === tanlangan
            const bugunmi = iso === bugun
            const ishBor = kunlar.has(iso)
            return (
              <button
                key={iso}
                type="button"
                disabled={otgan}
                onClick={() => tanla(iso)}
                aria-pressed={faol}
                aria-label={toliqSana(iso)}
                className="group flex min-h-0 flex-col items-center gap-1 rounded-xl py-1 transition enabled:hover:bg-surface disabled:cursor-default"
              >
                <span className={`text-xs font-medium ${otgan ? 'text-text-faint' : 'text-text-muted'}`}>
                  {t(HAFTA_KUNLARI[i])}
                </span>
                <span
                  className={`flex size-9 items-center justify-center rounded-full text-base font-semibold transition ${
                    faol
                      ? 'bg-brand-primary text-white'
                      : bugunmi
                        ? 'text-brand-onsoft ring-2 ring-brand-primary/50'
                        : otgan
                          ? 'text-text-faint'
                          : 'text-text-strong'
                  }`}
                >
                  {d.getDate()}
                </span>
                <span
                  aria-hidden
                  className={`size-1 rounded-full ${ishBor && !faol ? 'bg-brand-primary' : 'bg-transparent'}`}
                />
              </button>
            )
          })}
        </div>
      </div>

      {isPending ? (
        <Yuklanmoqda qator={3} />
      ) : isError ? (
        <XatoHolati qayta={() => refetch()} />
      ) : (
        barchaKunlar.map((sana) => {
          const royxat = kunlar.get(sana)
          return (
            <section
              key={sana}
              ref={(el) => {
                if (el) kunRef.current.set(sana, el)
                else kunRef.current.delete(sana)
              }}
              aria-label={toliqSana(sana)}
              className={royxat ? 'mb-7' : 'mb-3'}
            >
              <h2
                className={`mb-2 flex items-center gap-2 border-b border-border-subtle px-1 pb-1.5 text-sm font-semibold ${
                  sana === tanlangan ? 'text-brand-onsoft' : 'text-text-muted'
                }`}
              >
                {kunSarlavhasi(sana)}
                {royxat && <span className="text-text-faint">{royxat.length}</span>}
              </h2>
              {royxat ? (
                // Har kun o'z ichida suriladi; boshqa kunga — sana orqali
                <TartibliVazifalar
                  vazifalar={kunTartibi(royxat)}
                  tur="kun"
                  qator={(v) => {
                    const papka = papkaMap.get(v.folder_id)
                    return (
                      <VazifaQatori
                        key={v.id}
                        vazifa={v}
                        subtasklar={subtasklar(bolalar, v.id)}
                        papkaNomi={papka?.name}
                        papkaRangi={papka?.color}
                        bolimNomi={v.section_id ? bolimNomlari.get(v.section_id) : undefined}
                      />
                    )
                  }}
                />
              ) : (
                <p className="px-1 text-sm text-text-faint">{t('kelgusi.ishYoq')}</p>
              )}
            </section>
          )
        })
      )}
      {/* Oxirgi kunga ham tepaga chiqib o'tish uchun joy */}
      <div aria-hidden className="h-[50vh]" />
    </Sahifa>
  )
}

/** Oy nomi bosilganda ochiladigan oy kalendari */
function OyKalendari({
  boshlangich,
  tanlangan,
  ertaga,
  ishliKunlar,
  tanla,
  yop,
}: {
  boshlangich: Date
  tanlangan: string
  ertaga: string
  ishliKunlar: Map<string, Task[]>
  tanla: (iso: string) => void
  yop: () => void
}) {
  const t = useT()
  const [oy, setOy] = useState(() => startOfMonth(boshlangich))
  useOrqagaYopish(true, yop)

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && yop()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [yop])

  const kunlar = eachDayOfInterval({
    start: startOfWeek(oy, { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(oy), { weekStartsOn: 1 }),
  })
  const birinchiOy = startOfMonth(isoDan(ertaga))

  return (
    <>
      <button
        type="button"
        aria-label={t('umumiy.yopish')}
        onClick={yop}
        className="fixed inset-0 z-30 min-h-0 cursor-default"
      />
      <div
        role="dialog"
        aria-label={t('kelgusi.oyniTanlash')}
        className="absolute top-full left-0 z-40 mt-1 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-border-subtle bg-surface p-3 shadow-float"
      >
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setOy((o) => addMonths(o, -1))}
            disabled={oy <= birinchiOy}
            aria-label={t('sana.oldingiOy')}
            className="flex size-9 min-h-0 items-center justify-center rounded-lg text-text-muted transition hover:bg-surface-muted disabled:opacity-30"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <span className="font-semibold text-text-strong first-letter:uppercase">
            {oyNomi(oy.getMonth())} {oy.getFullYear()}
          </span>
          <button
            type="button"
            onClick={() => setOy((o) => addMonths(o, 1))}
            aria-label={t('sana.keyingiOy')}
            className="flex size-9 min-h-0 items-center justify-center rounded-lg text-text-muted transition hover:bg-surface-muted"
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {HAFTA_KUNLARI.map((k) => (
            <span key={k} className="py-1 text-xs font-medium text-text-faint">
              {t(k)}
            </span>
          ))}
          {kunlar.map((d) => {
            const iso = isoGa(d)
            const otgan = iso < ertaga
            const faol = iso === tanlangan
            return (
              <button
                key={iso}
                type="button"
                disabled={otgan}
                onClick={() => tanla(iso)}
                aria-pressed={faol}
                aria-label={toliqSana(iso)}
                className={`relative flex aspect-square min-h-0 items-center justify-center rounded-full text-sm transition ${
                  faol
                    ? 'bg-brand-primary font-semibold text-white'
                    : otgan
                      ? 'text-text-faint opacity-50'
                      : isSameMonth(d, oy)
                        ? 'text-text-strong hover:bg-surface-muted'
                        : 'text-text-faint hover:bg-surface-muted'
                }`}
              >
                {d.getDate()}
                {ishliKunlar.has(iso) && !faol && (
                  <span aria-hidden className="absolute bottom-1 size-1 rounded-full bg-brand-primary" />
                )}
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}
