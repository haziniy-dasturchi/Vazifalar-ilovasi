'use client'

import { useState } from 'react'
import {
  ChevronRight,
  CornerUpLeft,
  ListTree,
  Play,
  Repeat2,
} from 'lucide-react'
import { useVazifaHolati } from '@/lib/queries/vazifalar'
import { HavolaliMatn } from '@/components/ui/havolali-matn'
import { useToast } from '@/components/ui/toast'
import { VazifaOynasi } from '@/components/vazifa/vazifa-oynasi'
import { KichikVazifalar, useKichikVazifalar } from '@/components/vazifa/kichik-vazifalar'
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
}: {
  vazifa: Task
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

  // Iyerarxiya bir darajali: kichik vazifaning o'z kichik vazifasi bo'lmaydi
  const kichikmi = vazifa.parent_id !== null
  const bolalar = useKichikVazifalar(vazifa.id, sahifaBergan)
  const subtasklar = kichikmi ? [] : bolalar

  const bajarilgan = vazifa.status === 'done'
  const foiz = vazifa.progress ?? 0
  const jarayonda = vazifa.status === 'in_progress'
  const kechikkan = !bajarilgan && kechikkanmi(vazifa.due_date)
  const ochiqSubtask = subtasklar.filter((s) => s.status !== 'done').length
  // Eski yozuvlarda `rrule` hali bo'sh bo'lishi mumkin
  const takrorQoidasi = vazifa.rrule ?? eskidanRrule(vazifa.recurrence)

  async function harakat(
    tur: 'boshlash' | 'rejaga' | 'bajarish' | 'qaytarish'
  ) {
    try {
      await holat.mutateAsync({
        id: vazifa.id,
        harakat: tur,
        subtasklarBilan: tur === 'bajarish' && ochiqSubtask > 0,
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
        className={`group relative flex items-start gap-2 rounded-2xl p-2.5 transition sm:gap-3 sm:p-3 ${
          jarayonda
            ? 'border-l-4 border-status-progress-line bg-status-progress'
            : 'bg-surface shadow-card'
        } ${bajarilgan && !surish?.surilmoqda ? 'opacity-55' : ''} ${
          surish ? 'surilma' : ''
        } ${surish?.surilmoqda ? 'shadow-float ring-2 ring-brand-primary/40' : ''}`}
      >
        <SurishTutqichi className="absolute top-1/2 -left-6 size-6 -translate-y-1/2 group-hover:opacity-100" />

        {/* Belgilash doirasi — chegarasi muhimlik rangida, ichi esa
            bajarilgan foizga qarab "suv" bilan to'ladi */}
        <button
          type="button"
          onClick={() => harakat(bajarilgan ? 'qaytarish' : 'bajarish')}
          aria-label={
            bajarilgan
              ? t('vazifa.rejagaQaytarish')
              : foiz > 0
                ? t('vazifa.bajarildiFoiz', { foiz })
                : t('vazifa.bajarildiTugma')
          }
          title={t(MUHIMLIK_NOMI[vazifa.priority])}
          className="flex size-10 min-h-0 shrink-0 items-center justify-center rounded-full sm:mt-0.5 sm:size-11"
        >
          <SuvDoira
            foiz={foiz}
            bajarilgan={bajarilgan}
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
          className="min-w-0 flex-1 cursor-pointer py-1 sm:py-1.5"
        >
          {/* Uzun matn butun ekranni egallab ketmasin: telefonda
              3 qatordan keyin kesiladi (oldin 4 edi va bitta vazifa
              ekranning katta qismini egallardi). To‘lig‘ini ko‘rish
              uchun qatorni bosish kifoya — vazifa oynasi ochiladi. */}
          <p
            className={`line-clamp-3 text-[0.9375rem] leading-snug break-words sm:line-clamp-4 sm:text-base ${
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
        </div>

        {/* Holat tugmasi */}
        {!bajarilgan && (
          <button
            type="button"
            onClick={() => harakat(jarayonda ? 'rejaga' : 'boshlash')}
            aria-label={jarayonda ? t('vazifa.rejagaQaytarish') : t('vazifa.boshlash')}
            className={`flex size-10 min-h-0 shrink-0 items-center justify-center rounded-xl transition sm:size-11 ${
              jarayonda
                ? 'text-status-progress-text hover:bg-amber-200/60'
                : 'text-text-faint hover:bg-surface-muted hover:text-brand-onsoft'
            }`}
          >
            {jarayonda ? (
              <CornerUpLeft className="size-5" aria-hidden />
            ) : (
              <Play className="size-5" aria-hidden />
            )}
          </button>
        )}
      </div>

      {/* Kichik vazifalar — o'z ichida surib tartiblanadi */}
      {ochiq && subtasklar.length > 0 && (
        <div className="mt-2 ml-5 border-l-2 border-border-subtle pl-3 sm:ml-7">
          <KichikVazifalar ota={vazifa} royxat={subtasklar} Qator={VazifaQatori} />
        </div>
      )}

      {tahrirOchiq && (
        <VazifaOynasi vazifa={vazifa} yop={() => setTahrirOchiq(false)} />
      )}
    </li>
  )
}
