'use client'

import { useT } from '@/components/app/til-provayder'

/**
 * Bugungi ishlar progressi — Zeigarnik effekti.
 *
 * Odam boshlangan, lekin tugallanmagan ishni yaxshiroq eslab qoladi va
 * uni oxiriga yetkazishga ichki ehtiyoj sezadi. "3/7" va to'lmagan
 * chiziq ana shu "ochiq halqa"ni ko'rinadigan qiladi: qolgan bo'lak
 * ko'zga tashlanib turadi va tugatishga undaydi.
 *
 * Chiziq faqat bajarilganlar soni bilan emas, boshlangan ishlarning
 * foizi bilan ham to'ladi — yarmigacha qilingan ish ham ko'rinsin
 * ("ozgina qoldi" hissi). Matndagi hisob esa butun vazifalar bo'yicha.
 */
export function BugunProgress({
  bajarilgan,
  ochiqlar,
}: {
  bajarilgan: number
  /** Bugun va kechikkan, hali bajarilmagan vazifalar (foizi bilan) */
  ochiqlar: { progress: number }[]
}) {
  const t = useT()
  const jami = bajarilgan + ochiqlar.length
  if (jami === 0) return null

  const qisman = ochiqlar.reduce(
    (s, v) => s + Math.min(Math.max(v.progress ?? 0, 0), 100) / 100,
    0
  )
  const ulush = Math.round(((bajarilgan + qisman) / jami) * 100)
  const qoldi = ochiqlar.length
  const tugadi = qoldi === 0

  const xabar = tugadi
    ? t('sahifa.bugun.progressTugadi')
    : bajarilgan === 0 && qisman === 0
      ? t('sahifa.bugun.progressBoshla', { soni: qoldi })
      : qoldi === 1
        ? t('sahifa.bugun.progressBitta')
        : t('sahifa.bugun.progressQoldi', { soni: qoldi })

  return (
    <div className="-mt-3 mb-6">
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 truncate text-text-muted">{xabar}</span>
        <span className="shrink-0 font-semibold tabular-nums text-text-strong">
          {t('sahifa.bugun.progressSoni', { bajarildi: bajarilgan, jami })}
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={ulush}
        aria-label={t('sahifa.bugun.progressSoni', { bajarildi: bajarilgan, jami })}
        className="h-2 overflow-hidden rounded-full bg-surface-sunken"
      >
        <div
          className="h-full rounded-full bg-brand-primary transition-[width] duration-500 ease-out"
          style={{ width: `${ulush}%` }}
        />
      </div>
    </div>
  )
}
