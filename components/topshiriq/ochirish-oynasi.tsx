'use client'

import { useState } from 'react'
import { Archive, Loader2 } from 'lucide-react'
import { Oyna } from '@/components/ui/oyna'
import { useT } from '@/components/app/til-provayder'

/**
 * Topshiriqni o'chirish — aslida ARXIVGA olib o'tish.
 *
 * Odam ikki narsani bilishi kerak: (1) topshiriq yo'qolmaydi, arxivda
 * va hisobotda qoladi; (2) xohlasa, qarshi tomon uchun ham o'chiradi.
 * Belgi sukut bo'yicha o'chiq — boshqa odamning ro'yxatiga tegish
 * ongli tanlov bo'lsin.
 */
export function TopshiriqOchirishOynasi({
  kim,
  tasdiqla,
  yop,
  bajarilmoqda,
}: {
  /** Qarshi tomon ismi yoki emaili */
  kim: string
  tasdiqla: (ikkalasi: boolean) => void
  yop: () => void
  bajarilmoqda: boolean
}) {
  const t = useT()
  const [ikkalasi, setIkkalasi] = useState(false)

  return (
    <Oyna sarlavha={t('tk.och.sarlavha')} yop={yop}>
      <div className="flex items-start gap-3 rounded-xl bg-surface-muted p-3.5">
        <Archive className="mt-0.5 size-5 shrink-0 text-text-muted" aria-hidden />
        <p className="text-sm leading-relaxed text-text-muted">{t('tk.och.izoh')}</p>
      </div>

      <label
        className={`mt-3 flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition ${
          ikkalasi ? 'border-danger bg-danger-soft' : 'border-border-subtle hover:bg-surface-muted'
        }`}
      >
        <input
          type="checkbox"
          checked={ikkalasi}
          onChange={(e) => setIkkalasi(e.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-[var(--danger)]"
        />
        <span className="min-w-0">
          <span className="block text-base font-semibold break-words text-text-strong">
            {t('tk.och.ikkalasi', { kim })}
          </span>
          <span className="mt-0.5 block text-sm text-text-muted">{t('tk.och.ikkalasiIzoh')}</span>
        </span>
      </label>

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={yop}
          className="rounded-xl border border-border-subtle px-5 py-3 text-base font-medium text-text-strong transition hover:bg-surface-muted"
        >
          {t('umumiy.bekor')}
        </button>
        <button
          type="button"
          onClick={() => tasdiqla(ikkalasi)}
          disabled={bajarilmoqda}
          className="flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-base font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
        >
          {bajarilmoqda && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {ikkalasi ? t('tk.och.ikkalasiTugma') : t('umumiy.ochirish')}
        </button>
      </div>
    </Oyna>
  )
}
