'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useOrqagaYopish } from '@/lib/orqaga'
import { useT } from '@/components/app/til-provayder'
import { aylantirishniQulfla } from '@/lib/aylantirish-qulfi'

/**
 * Bir nechta oyna ustma-ust ochilishi mumkin (masalan vazifani
 * tahrirlash oynasi ustida o'chirishni tasdiqlash). Escape bosilganda
 * faqat eng tepadagi oyna yopilishi uchun umumiy stek.
 */
const ochiqOynalarStegi: symbol[] = []

/**
 * Oyna: telefonda pastdan chiqadi, kompyuterda markazda turadi.
 */
export function Oyna({
  sarlavha,
  tavsif,
  yop,
  children,
  kenglik = 'oddiy',
  sarlavhaOsti,
  sarlavhaAmali,
}: {
  sarlavha: string
  tavsif?: string
  /**
   * Sarlavha ostida, AYLANMAYDIGAN qismda turadigan narsa (masalan
   * progress chizig'i). Ro'yxat aylantirilganda ham sarlavha bilan
   * birga joyida qoladi.
   */
  sarlavhaOsti?: React.ReactNode
  /** Yopish (X) tugmasi yonidagi qo'shimcha tugma — masalan "Saqlash" */
  sarlavhaAmali?: React.ReactNode
  yop: () => void
  children: React.ReactNode
  kenglik?: 'oddiy' | 'keng'
}) {
  const t = useT()
  const panelRef = useRef<HTMLDivElement>(null)
  const [id] = useState(() => Symbol('oyna'))

  useEffect(() => {
    ochiqOynalarStegi.push(id)
    return () => {
      const i = ochiqOynalarStegi.indexOf(id)
      if (i !== -1) ochiqOynalarStegi.splice(i, 1)
    }
  }, [id])

  /*
    `yop` ref'da saqlanadi, chunki quyidagi effekt FAQAT bir marta —
    oyna ochilganda ishlashi kerak.

    Muammo (mijoz aytgan): oyna ichida matn yozilganda telefonda
    klaviatura har harfdan keyin yopilib qolardi. Sabab zanjiri:
    chaqiruvchilar `yop={() => setOchiq(false)}` deb inline funksiya
    beradi → u har renderda YANGI bo'ladi → effekt `[yop]` ga
    bog'langani uchun qayta ishga tushadi → ichidagi
    `panelRef.current?.focus()` fokusni kiritish maydonidan oynaga
    tortib oladi → brauzer klaviaturani yopadi.

    Ref bilan effekt bog'liqligidan `yop` chiqib ketadi, lekin
    Escape bosilganda doim eng oxirgi funksiya chaqiriladi.
  */
  const yopRef = useRef(yop)
  yopRef.current = yop

  // Android "orqaga" tugmasi ilovani emas, shu oynani yopadi
  useOrqagaYopish(true, () => yopRef.current())

  // Escape bilan yopish (faqat eng tepadagi oyna uchun) va orqa fonni qotirish
  useEffect(() => {
    function klavisha(e: KeyboardEvent) {
      const engTepadagi = ochiqOynalarStegi[ochiqOynalarStegi.length - 1]
      /*
        `defaultPrevented`: Escape'ni oyna ichidagi maydon o'zi ishlatgan
        (masalan "Kichik vazifa qo'shish" qatori faqat o'zini yopadi).
        React hodisalari ham `document`da tinglanadi, shuning uchun
        `stopPropagation` bu yerga yetib kelishni to'xtata olmaydi.
      */
      if (e.key === 'Escape' && engTepadagi === id && !e.defaultPrevented) yopRef.current()
    }
    document.addEventListener('keydown', klavisha)

    const qulfniOch = aylantirishniQulfla()

    // Fokusni oyna ichiga olib kiramiz — faqat ochilganda
    panelRef.current?.focus()

    return () => {
      document.removeEventListener('keydown', klavisha)
      qulfniOch()
    }
  }, [id])

  /*
    Oyna DOIM `document.body` ga portal orqali chiqariladi.

    Xato (mijoz rasmi bilan): yon paneldagi "Yangi papka" oynasi
    ochilganda Bugun sahifasidagi vazifa qatorlari oyna USTIDA
    chizilardi. Sabab: yon panel `sticky` — u o'z stacking context'ini
    hosil qiladi va ichidagi `z-50` shu panel chegarasidan chiqa
    olmaydi; DOM'da keyin keladigan asosiy sahifa qatorlari esa uning
    ustiga chiziladi. Portal bilan oyna qayerda ochilmasin, eng
    yuqori qatlamda turadi.
  */
  // Oyna faqat brauzerda (foydalanuvchi harakati bilan) ochiladi —
  // `document` birinchi renderdayoq bor, shuning uchun fokus effekti
  // panelni topadi.
  const tana = typeof document === 'undefined' ? null : document.body
  if (!tana) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label={t('umumiy.yopish')}
        onClick={yop}
        className="absolute inset-0 min-h-0 cursor-default bg-brand-ink/40 backdrop-blur-[2px]"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={sarlavha}
        tabIndex={-1}
        className={`relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-surface shadow-float outline-none sm:rounded-3xl ${
          kenglik === 'keng' ? 'sm:max-w-3xl' : 'sm:max-w-xl'
        }`}
      >
        {/* Telefonda sudrash uchun chiziqcha */}
        <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-surface-sunken sm:hidden" />

        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-1">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-text-strong">{sarlavha}</h2>
            {tavsif && (
              <p className="mt-1 text-sm text-text-muted">{tavsif}</p>
            )}
          </div>
          <div className="-mt-1 -mr-2 flex shrink-0 items-center gap-1">
          {sarlavhaAmali}
          <button
            type="button"
            onClick={yop}
            aria-label={t('umumiy.yopish')}
            className="flex size-10 min-h-0 shrink-0 items-center justify-center rounded-xl text-text-faint transition hover:bg-surface-muted hover:text-text-strong"
          >
            <X className="size-5" aria-hidden />
          </button>
          </div>
        </div>

        {sarlavhaOsti && <div className="px-6 pt-3">{sarlavhaOsti}</div>}

        <div className="flex-1 overflow-y-auto px-6 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </div>,
    tana
  )
}
