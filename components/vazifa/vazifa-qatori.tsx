'use client'

import { IshTaymeri } from '@/components/vazifa/ish-taymeri'
import { useState } from 'react'
import {
  Check,
  ChevronRight,
  CornerUpLeft,
  ListTree,
  Play,
  Repeat2,
} from 'lucide-react'
import { useVazifaHolati } from '@/lib/queries/vazifalar'
import { useFoydalanuvchi } from '@/components/app/foydalanuvchi'
import {
  bajarganlar,
  ijrochilarRoyxati,
  kopIjrochilimi,
  menBajardimmi,
  ozQismimmi,
} from '@/lib/ijrochilar'
import { useHamkorlar } from '@/lib/queries/ulashish'
import { HavolaliMatn } from '@/components/ui/havolali-matn'
import { useToast } from '@/components/ui/toast'
import { VazifaOynasi } from '@/components/vazifa/vazifa-oynasi'
import {
  KichikVazifalar,
  useKichikVazifalar,
  useOchiqAvlodBormi,
} from '@/components/vazifa/kichik-vazifalar'
import { SurishTutqichi, useSurilma } from '@/components/ui/surilma'
import { SuvDoira } from '@/components/vazifa/foiz-tanlagich'
import { MUHIMLIK_NOMI, MUHIMLIK_RANGI } from '@/lib/papka-stillari'
import {
  kechikishMatni,
  kechikkanmi,
  sanaMatni,
  vaqtHolati,
  vaqtMatni,
  type VaqtHolati,
} from '@/lib/sana'
import { eskidanRrule, takrorMatni, vazifaningKeyingiSanasi } from '@/lib/takrorlanish'
import { useT } from '@/components/app/til-provayder'
import { vazifaBajarildi } from '@/lib/galaba'
import type { Task } from '@/types/vazifalar'

/** Vaqt holatiga qarab rang: o'tgan — qizil, yaqin — sariq, kelgusi — yashil */
const VAQT_RANGI: Record<VaqtHolati, string> = {
  otgan: 'text-danger',
  hozir: 'text-amber-600',
  kelgusi: 'text-emerald-600',
}

export function VazifaQatori({
  vazifa,
  subtasklar: sahifaBergan,
  papkaNomi,
  papkaRangi,
  bolimNomi,
  chuqurlik = 0,
}: {
  vazifa: Task
  /**
   * Kichik vazifalar ro'yxatidagi daraja (0 — oddiy ro'yxat). 0 dan
   * katta bo'lsa qator IXCHAM chiziladi: karta va soyasiz, kichikroq
   * doira — ichma-ich bo'lganda ham tor joyga sig'adi (Todoist kabi).
   */
  chuqurlik?: number
  /**
   * Sahifa o'z ro'yxatidan topgan kichik vazifalar — faqat zaxira.
   * Asosiy manba umumiy kesh (`useKichikVazifalar`): "Bugun" kabi
   * ro'yxatlarda sanasiz kichik vazifalar umuman bo'lmaydi.
   */
  subtasklar?: Task[]
  papkaNomi?: string
  papkaRangi?: string
  /** Papka ichidagi bo'lim (Loyihalar papkasida — loyiha nomi) */
  bolimNomi?: string
}) {
  const t = useT()
  const holat = useVazifaHolati()
  const { korsat } = useToast()
  const [ochiq, setOchiq] = useState(false)
  const [tahrirOchiq, setTahrirOchiq] = useState(false)
  const surish = useSurilma()

  const ixcham = chuqurlik > 0
  // Kichik vazifaning ham kichik vazifalari bo'lishi mumkin (4 darajagacha)
  const subtasklar = useKichikVazifalar(vazifa.id, sahifaBergan)
  // Bajarilganda barcha darajadagi ochiq avlod ham yopiladi
  const ochiqAvlodBor = useOchiqAvlodBormi(vazifa.id)

  const bajarilgan = vazifa.status === 'done'
  const foiz = vazifa.progress ?? 0
  const jarayonda = vazifa.status === 'in_progress'
  const kechikkan = !bajarilgan && kechikkanmi(vazifa.due_date)
  const ochiqSubtask = subtasklar.filter((s) => s.status !== 'done').length
  // Eski yozuvlarda `rrule` hali bo'sh bo'lishi mumkin
  const takrorQoidasi = vazifa.rrule ?? eskidanRrule(vazifa.recurrence)
  // Ixcham qatorda bo'sh meta-qator joy olmasin
  // Ulashilgan papkada — kimga biriktirilgani
  const hamkorlar = useHamkorlar()
  const masul = vazifa.masul_id ? hamkorlar.get(vazifa.masul_id) : undefined
  // Ko'p ijrochi ("har biri bajaradi"): men faqat o'z qismimni belgilayman
  const { id: men } = useFoydalanuvchi()
  const kopIjrochi = kopIjrochilimi(vazifa)
  const ijrochilar = ijrochilarRoyxati(vazifa)
  const bajarganIdlar = bajarganlar(vazifa)
  const ozQismim = ozQismimmi(vazifa, men)
  const menBajardim = ozQismim && menBajardimmi(vazifa, men)
  // Doiracha: vazifa yopilgan YOKI mening qismim bajarilgan
  const belgilangan = bajarilgan || menBajardim
  const metaBor = Boolean(
    vazifa.due_date || takrorQoidasi || papkaNomi || masul || kopIjrochi || subtasklar.length > 0
  )

  async function harakat(
    tur: 'boshlash' | 'rejaga' | 'bajarish' | 'qaytarish'
  ) {
    try {
      await holat.mutateAsync({
        id: vazifa.id,
        harakat: tur,
        ijrochi: ozQismim && (tur === 'bajarish' || tur === 'qaytarish'),
        subtasklarBilan: tur === 'bajarish' && (ochiqSubtask > 0 || ochiqAvlodBor),
        /*
          Keyingi sana AYNAN SHU PAYTDA hisoblanadi, serverga
          yuborilayotganda emas. Internet yo'q bo'lsa yozuv navbatda
          kunlab turishi mumkin — o'shanda hisoblansa, sana vazifa
          bajarilgan kundan emas, sinxronlashgan kundan chiqardi.
        */
        keyingiSana:
          tur === 'bajarish' ? vazifaningKeyingiSanasi(vazifa) : null,
      })
    } catch {
      korsat({ matn: t('umumiy.bajarilmadi'), tone: 'xato' })
    }
  }

  return (
    <li ref={surish?.tugunRef} style={surish?.uslub}>
      {/*
        Surish tinglovchilari FAQAT shu kartada: `<li>` ichida vazifa
        oynasi va kichik vazifalar ro'yxati ham bor — ular ustida
        sichqoncha yoki barmoq qimirlasa, butun qator surilib ketmasin.
      */}
      <div
        {...surish?.tinglovchilar}
        data-vazifa-id={vazifa.id}
        data-vazifa-nomi={vazifa.title}
        data-vazifa-chuqurlik={chuqurlik}
        className={`group relative flex items-start transition ${
          ixcham
            ? `gap-1.5 rounded-lg py-0.5 pr-0.5 ${
                jarayonda ? 'bg-status-progress pl-1' : 'hover:bg-surface-muted/70'
              }`
            : `gap-2 rounded-2xl p-2.5 sm:gap-3 sm:p-3 ${
                jarayonda
                  ? 'border-l-4 border-status-progress-line bg-status-progress'
                  : 'bg-surface shadow-card'
              }`
        } ${bajarilgan && !surish?.surilmoqda ? 'opacity-55' : ''} ${
          surish ? 'surilma' : ''
        } ${surish?.surilmoqda ? 'bg-surface shadow-float ring-2 ring-brand-primary/40' : ''}`}
      >
        <SurishTutqichi
          className={`absolute top-1/2 -translate-y-1/2 group-hover:opacity-100 ${
            ixcham ? '-left-5 size-5' : '-left-6 size-6'
          }`}
        />

        {/* Belgilash doirasi — chegarasi muhimlik rangida, ichi esa
            bajarilgan foizga qarab "suv" bilan to'ladi */}
        <button
          type="button"
          onClick={(e) => {
            if (!belgilangan) {
              // "Pliq" va doiracha ustida kichik konfetti (lib/galaba.ts)
              const r = e.currentTarget.getBoundingClientRect()
              vazifaBajarildi(r.left + r.width / 2, r.top + r.height / 2)
            }
            void harakat(belgilangan ? 'qaytarish' : 'bajarish')
          }}
          aria-label={
            belgilangan
              ? t('vazifa.rejagaQaytarish')
              : foiz > 0
                ? t('vazifa.bajarildiFoiz', { foiz })
                : t('vazifa.bajarildiTugma')
          }
          title={t(MUHIMLIK_NOMI[vazifa.priority])}
          className={`flex min-h-0 shrink-0 items-center justify-center rounded-full ${
            ixcham ? 'size-9' : 'size-10 sm:mt-0.5 sm:size-11'
          }`}
        >
          <SuvDoira
            foiz={foiz}
            bajarilgan={belgilangan}
            chegaraRangi={MUHIMLIK_RANGI[vazifa.priority]}
            olcham="kichik"
          />
        </button>

        <div
          role="button"
          tabIndex={0}
          onClick={() => setTahrirOchiq(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setTahrirOchiq(true)
            }
          }}
          className={`min-w-0 flex-1 cursor-pointer ${ixcham ? 'py-1.5' : 'py-1 sm:py-1.5'}`}
        >
          {/* Uzun matn butun ekranni egallab ketmasin: telefonda
              3 qatordan keyin kesiladi (oldin 4 edi va bitta vazifa
              ekranning katta qismini egallardi). To‘lig‘ini ko‘rish
              uchun qatorni bosish kifoya — vazifa oynasi ochiladi. */}
          <p
            className={`text-[0.9375rem] leading-snug break-words ${
              ixcham ? 'line-clamp-2' : 'line-clamp-3 sm:line-clamp-4 sm:text-base'
            } ${
              bajarilgan
                ? 'text-text-muted line-through'
                : 'text-text-strong'
            }`}
          >
            {/* Nomdagi havola ("didox.uz") bir bosishda ochiladi;
                qatorning qolgan joyi bosilsa — avvalgidek oyna */}
            <HavolaliMatn matn={vazifa.title} toxtat />

          </p>

          {/* Izoh — bitta qatorda, kichik va xira. Bo'sh bo'lsa
              umuman ko'rinmaydi, shunda qator shishib ketmaydi. */}
          {vazifa.description?.trim() && (
            <p className="mt-0.5 truncate text-xs text-text-faint">
              <HavolaliMatn matn={vazifa.description} toxtat />
            </p>
          )}

          {/*
            Meta ma'lumot ataylab BITTA qatorda va o'ralmaydi.
            Oldin `flex-wrap` edi: loyiha nomi uzun bo'lsa u uch
            qatorga yoyilib, qator balandligini ikki baravar
            oshirib yuborardi (telefonda ayniqsa yomon ko'rinardi).
            Endi sig'magani uch nuqta bilan qisqaradi.
          */}
          {(!ixcham || metaBor) && (
          <div className="mt-1 flex items-center gap-x-2 overflow-hidden text-xs whitespace-nowrap sm:gap-x-3">
            {vazifa.due_date && (
              <span
                className={`shrink-0 ${kechikkan ? 'font-medium text-danger' : 'text-text-muted'}`}
              >
                {kechikkan
                  ? kechikishMatni(vazifa.due_date)
                  : sanaMatni(vazifa.due_date)}
              </span>
            )}

            {vazifa.due_date && vazifa.due_time && (
              <span
                className={
                  bajarilgan
                    ? 'shrink-0 text-text-muted'
                    : `shrink-0 font-medium ${VAQT_RANGI[vaqtHolati(vazifa.due_date, vazifa.due_time)]}`
                }
              >
                {vaqtMatni(vazifa.due_time)}
              </span>
            )}

            {takrorQoidasi && (
              <span
                className="flex shrink-0 items-center gap-1 text-text-muted"
                title={takrorMatni(takrorQoidasi, t)}
              >
                <Repeat2 className="size-3.5" aria-hidden />
              </span>
            )}

            {kopIjrochi ? (
              <span
                className="flex shrink-0 items-center gap-1.5 text-text-muted"
                title={ijrochilar
                  .map((id) => {
                    const h = hamkorlar.get(id)
                    const nom = h?.nom ?? '?'
                    return `${nom}: ${bajarganIdlar.includes(id) ? t('vazifa.ijrochiBajardi') : t('vazifa.ijrochiKutilmoqda')}`
                  })
                  .join(' · ')}
              >
                <span className="flex -space-x-1" aria-hidden>
                  {ijrochilar.slice(0, 3).map((id) => {
                    const bajardi = bajarganIdlar.includes(id)
                    return (
                      <span
                        key={id}
                        className={`flex size-4 items-center justify-center rounded-full text-[9px] font-bold uppercase ring-1 ring-surface ${
                          bajardi ? 'bg-brand-primary text-white' : 'bg-brand-primary/15 text-brand-primary'
                        }`}
                      >
                        {bajardi ? <Check className="size-2.5" strokeWidth={4} /> : (hamkorlar.get(id)?.nom ?? '?').slice(0, 1)}
                      </span>
                    )
                  })}
                </span>
                <span className={bajarganIdlar.length === ijrochilar.length ? 'text-brand-onsoft' : undefined}>
                  {t('vazifa.ijrochiSoni', { n: bajarganIdlar.length, jami: ijrochilar.length })}
                </span>
              </span>
            ) : masul && (
              <span
                className="flex max-w-[9rem] shrink-0 items-center gap-1 text-text-muted"
                title={`${t('vazifa.masul')}: ${masul.email ?? masul.nom}`}
              >
                <span
                  className="flex size-4 shrink-0 items-center justify-center rounded-full bg-brand-primary/15 text-[9px] font-bold text-brand-primary uppercase"
                  aria-hidden
                >
                  {masul.nom.slice(0, 1)}
                </span>
                <span className="truncate">{masul.nom}</span>
              </span>
            )}

            {papkaNomi && (
              <span
                className="flex min-w-0 items-center gap-1.5 text-text-muted"
                title={bolimNomi ? `${papkaNomi} › ${bolimNomi}` : papkaNomi}
              >
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: papkaRangi ?? '#9ca3af' }}
                  aria-hidden
                />
                {/*
                  Ikonka emas, oddiy "›" belgisi: SVG matn ichida
                  turganda uch nuqta (ellipsis) to'g'ri ishlamaydi.
                */}
                <span className="truncate">
                  {papkaNomi}
                  {bolimNomi && (
                    <>
                      <span className="px-1 opacity-60" aria-hidden>
                        ›
                      </span>
                      <span className="font-medium text-text-strong">
                        {bolimNomi}
                      </span>
                    </>
                  )}
                </span>
              </span>
            )}

            {subtasklar.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setOchiq((v) => !v)
                }}
                aria-expanded={ochiq}
                aria-label={`${ochiq ? t('kichik.yashirish') : t('kichik.korsatish')}: ${
                  subtasklar.length - ochiqSubtask
                }/${subtasklar.length}`}
                title={ochiq ? t('kichik.yashirish') : t('kichik.korsatish')}
                className={`-my-1 flex min-h-0 shrink-0 items-center gap-1 rounded-md px-1 py-1 transition hover:bg-surface-muted hover:text-brand-onsoft ${
                  ochiqSubtask === 0 ? 'text-brand-onsoft' : 'text-text-muted'
                }`}
              >
                <ChevronRight
                  className={`size-3.5 transition ${ochiq ? 'rotate-90' : ''}`}
                  aria-hidden
                />
                <ListTree className="size-3.5" aria-hidden />
                <span className="tabular-nums">
                  {subtasklar.length - ochiqSubtask}/{subtasklar.length}
                </span>
              </button>
            )}
          </div>
          )}
        </div>

        {/*
          Jarayondagi ish — o'ng burchakda jonli taymer. Bajarilgan
          ishda (Bugun, Hisobot) qancha vaqt ketgani qotgan holda.
        */}
        {(jarayonda || (bajarilgan && (vazifa.spent_seconds ?? 0) > 0)) && (
          <IshTaymeri
            jamgarma={vazifa.spent_seconds}
            boshlangan={vazifa.started_at}
            jarayonda={jarayonda}
            className="self-center"
          />
        )}

        {/* Holat tugmasi */}
        {!bajarilgan && (
          <button
            type="button"
            onClick={() => harakat(jarayonda ? 'rejaga' : 'boshlash')}
            aria-label={jarayonda ? t('vazifa.rejagaQaytarish') : t('vazifa.boshlash')}
            className={`flex min-h-0 shrink-0 items-center justify-center rounded-xl transition ${
              ixcham ? 'size-9' : 'size-10 sm:size-11'
            } ${
              jarayonda
                ? 'text-status-progress-text hover:bg-amber-200/60'
                : 'text-text-faint hover:bg-surface-muted hover:text-brand-onsoft'
            }`}
          >
            {jarayonda ? (
              <CornerUpLeft className={ixcham ? 'size-4' : 'size-5'} aria-hidden />
            ) : (
              <Play className={ixcham ? 'size-4' : 'size-5'} aria-hidden />
            )}
          </button>
        )}
      </div>

      {/* Kichik vazifalar — o'z ichida surib tartiblanadi */}
      {/*
        Kichik vazifalar — ixcham, chap chiziq bilan ichma-ich. Har daraja
        atigi ~1.25rem suriladi: 4 darajada ham telefonda o'qiladi.
        "Qo'shish" faqat birinchi darajada; chuqurroq qo'shish — vazifa oynasidan.
      */}
      {ochiq && subtasklar.length > 0 && (
        <div
          className={`border-l border-border-subtle ${
            ixcham ? 'ml-4 pl-1.5' : 'mt-1 ml-5 pl-2 sm:ml-6'
          }`}
        >
          <KichikVazifalar
            ota={vazifa}
            royxat={subtasklar}
            Qator={VazifaQatori}
            chuqurlik={chuqurlik + 1}
            qoshish={!ixcham}
          />
        </div>
      )}

      {tahrirOchiq && (
        <VazifaOynasi vazifa={vazifa} yop={() => setTahrirOchiq(false)} />
      )}
    </li>
  )
}
