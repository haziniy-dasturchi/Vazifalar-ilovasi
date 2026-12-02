'use client'

import { useEffect, useRef, useState } from 'react'
import { Link2 } from 'lucide-react'
import { Oyna } from '@/components/ui/oyna'
import { useToast } from '@/components/ui/toast'
import { useT } from '@/components/app/til-provayder'
import { useBolimYangilash, useBolimYaratish } from '@/lib/queries/bolimlar'
import { havolaniTozala } from '@/lib/havolalar'
import type { Section } from '@/types/vazifalar'

/**
 * Bo'lim (Loyihalar papkasida — loyiha) qo'shish yoki tahrirlash: nomi,
 * izohi va (faqat loyihada) havolasi. `bolim` berilmasa — yangisi.
 *
 * Yangi loyiha ham shu oynada qo'shiladi: avval faqat nom so'ralardi,
 * izoh va havolani keyin alohida tahrirlash kerak edi.
 *
 * Havola ixtiyoriy: masalan "Kanalni 1000 obunachiga yetkazish"
 * loyihasiga @haziniyilmmaskani ulab qo'yiladi va loyiha kartasida
 * uni bir bosishda ochadigan tugma chiqadi.
 */
export function BolimOynasi({
  bolim,
  papkaId,
  loyihami,
  yop,
}: {
  bolim?: Section
  papkaId: string
  loyihami: boolean
  yop: () => void
}) {
  const t = useT()
  const { korsat } = useToast()
  const yangilash = useBolimYangilash(papkaId)
  const yaratish = useBolimYaratish(papkaId)
  const yangimi = !bolim

  const [nom, setNom] = useState(bolim?.name ?? '')
  const [izoh, setIzoh] = useState(bolim?.izoh ?? '')
  const [havola, setHavola] = useState(bolim?.havola ?? '')
  const [havolaXatosi, setHavolaXatosi] = useState(false)
  const nomRef = useRef<HTMLInputElement>(null)

  /*
    Yangi loyihada kursor darhol nom maydonida bo'lsin. `autoFocus` yetmaydi:
    `Oyna` ochilgach fokusni o'z paneliga oladi (ota effekti bola effektidan
    keyin ishlaydi), shuning uchun keyingi kadrda qaytaramiz.
  */
  useEffect(() => {
    if (!yangimi) return
    const k = requestAnimationFrame(() => nomRef.current?.focus())
    return () => cancelAnimationFrame(k)
  }, [yangimi])

  const nomToliq = nom.trim().length > 0

  function saqla() {
    if (!nomToliq) return
    const toza = loyihami ? havolaniTozala(havola) : null
    if (toza === undefined) {
      setHavolaXatosi(true)
      return
    }
    const xato = () => korsat({ matn: t('umumiy.saqlanmadi'), tone: 'xato' })
    // Natija kutilmaydi: offline'da ham navbatga tushadi (boshqa oynalardagidek)
    if (bolim) {
      yangilash.mutate(
        {
          id: bolim.id,
          name: nom.trim(),
          izoh: izoh.trim() || null,
          ...(loyihami ? { havola: toza } : {}),
        },
        { onError: xato }
      )
    } else {
      yaratish.mutate(
        {
          folder_id: papkaId,
          name: nom.trim(),
          izoh: izoh.trim() || null,
          havola: loyihami ? toza : null,
        },
        { onError: xato }
      )
    }
    yop()
  }

  return (
    <Oyna
      sarlavha={
        yangimi
          ? loyihami
            ? t('loyiha.yangiSarlavha')
            : t('bolim.yangiSarlavha')
          : loyihami
            ? t('loyiha.tahrirSarlavha')
            : t('bolim.tahrirSarlavha')
      }
      yop={yop}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          saqla()
        }}
      >
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-text-muted">
            {t('bolim.nomi')}
          </span>
          <input
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            maxLength={120}
            ref={nomRef}
            className="min-h-touch w-full rounded-xl border border-border-control bg-surface px-4 py-3 text-base text-text-strong outline-none focus:border-brand-onsoft"
          />
        </label>

        <label className="mt-5 block">
          <span className="mb-2 block text-sm font-medium text-text-muted">
            {t('papka.izoh')}
          </span>
          <textarea
            value={izoh}
            onChange={(e) => setIzoh(e.target.value)}
            placeholder={loyihami ? t('loyiha.izohJoy') : t('bolim.izohJoy')}
            maxLength={2000}
            rows={2}
            className="block w-full resize-y rounded-xl border border-border-control bg-surface px-4 py-3 text-base leading-relaxed text-text-strong outline-none placeholder:text-text-faint focus:border-brand-onsoft"
          />
        </label>

        {loyihami && (
          <label className="mt-5 block">
            <span className="mb-2 block text-sm font-medium text-text-muted">
              {t('loyiha.havola')}
            </span>
            <div
              className={`flex items-center gap-3 rounded-xl border bg-surface px-4 focus-within:border-brand-onsoft ${
                havolaXatosi ? 'border-danger' : 'border-border-control'
              }`}
            >
              <Link2 className="size-5 shrink-0 text-text-faint" aria-hidden />
              <input
                value={havola}
                onChange={(e) => {
                  setHavola(e.target.value)
                  setHavolaXatosi(false)
                }}
                placeholder={t('loyiha.havolaJoy')}
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={500}
                aria-invalid={havolaXatosi}
                className="min-h-touch min-w-0 flex-1 bg-transparent py-3 text-base text-text-strong outline-none placeholder:text-text-faint"
              />
            </div>
            <span
              className={`mt-1.5 block text-xs ${havolaXatosi ? 'text-danger' : 'text-text-faint'}`}
            >
              {havolaXatosi ? t('loyiha.havolaXato') : t('loyiha.havolaIzoh')}
            </span>
          </label>
        )}

        <button
          type="submit"
          disabled={!nomToliq}
          className="mt-7 w-full rounded-xl bg-brand-primary px-6 py-4 text-base font-semibold text-white transition hover:bg-brand-primary-hover disabled:opacity-40"
        >
          {yangimi ? t('umumiy.qoshish') : t('umumiy.saqlash')}
        </button>
      </form>
    </Oyna>
  )
}
