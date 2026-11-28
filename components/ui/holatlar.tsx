'use client'

import { useEffect, useState } from 'react'
import { onlineManager } from '@tanstack/react-query'
import { CircleAlert, CloudOff, type LucideIcon } from 'lucide-react'
import { useT } from '@/components/app/til-provayder'

/** Yuklanish skeleti — vazifa qatorlari shaklida */
export function Yuklanmoqda({ qator = 4 }: { qator?: number }) {
  const t = useT()
  return (
    <ul className="space-y-2" aria-label={t('umumiy.yuklanmoqda')} aria-busy="true">
      {Array.from({ length: qator }, (_, i) => (
        <li
          key={i}
          className="flex items-center gap-3 rounded-2xl bg-surface p-4 shadow-card"
        >
          <span className="size-6 shrink-0 animate-pulse rounded-full bg-surface-sunken" />
          <span className="flex-1 space-y-2">
            <span
              className="block h-4 animate-pulse rounded bg-surface-sunken"
              style={{ width: `${70 - i * 8}%` }}
            />
            <span className="block h-3 w-24 animate-pulse rounded bg-surface-sunken" />
          </span>
        </li>
      ))}
    </ul>
  )
}

/**
 * Bo'sh holat — har sahifada bir xil ko'rinadi.
 * `rasm` berilsa (masalan brend illyustratsiyasi), ikonka o'rniga
 * shu rasm ko'rsatiladi — faqat ayrim maxsus holatlar uchun (bugungi
 * ishlar tugaganda, Kiruvchi bo'sh bo'lganda) ishlatiladi.
 */
export function BoshHolat({
  ikonka: Ikonka,
  rasm,
  sarlavha,
  matn,
  harakat,
}: {
  ikonka?: LucideIcon
  rasm?: string
  sarlavha: string
  matn: string
  harakat?: { matn: string; bajar: () => void }
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl bg-surface px-6 py-16 text-center shadow-card">
      {rasm ? (
        // eslint-disable-next-line @next/next/no-img-element -- SVG, next/image optimallashtirmaydi
        <img src={rasm} alt="" className="h-28 w-auto" />
      ) : (
        Ikonka && (
          <span className="flex size-16 items-center justify-center rounded-2xl bg-brand-soft">
            <Ikonka className="size-8 text-brand-onsoft" aria-hidden />
          </span>
        )
      )}
      <h2 className="mt-5 text-lg font-semibold text-text-strong">
        {sarlavha}
      </h2>
      <p className="mt-2 max-w-xs text-base leading-relaxed text-text-muted">
        {matn}
      </p>
      {harakat && (
        <button
          type="button"
          onClick={harakat.bajar}
          className="mt-6 rounded-xl bg-brand-primary px-6 py-3 text-base font-semibold text-white transition hover:bg-brand-primary-hover"
        >
          {harakat.matn}
        </button>
      )}
    </div>
  )
}

/**
 * Xato holati.
 *
 * Internet yo'q paytdagi matn ALOHIDA. Sababi: "Ma'lumotni yuklab
 * bo'lmadi — qayta urinib ko'ring" degan xabar odamni aldaydi,
 * chunki qayta urinishdan foyda yo'q va u ilovani buzuq deb
 * o'ylaydi. Rost xabar esa nima bo'layotganini va nima qilish
 * mumkinligini aytadi: saqlangan ro'yxat ko'rinadi, yozganlari
 * yo'qolmaydi, internet qaytganda hammasi o'zi yuklanadi.
 */
export function XatoHolati({ qayta }: { qayta?: () => void }) {
  const t = useT()
  const [onlayn, setOnlayn] = useState(true)

  useEffect(() => {
    setOnlayn(onlineManager.isOnline())
    return onlineManager.subscribe((holat) => setOnlayn(holat))
  }, [])

  return (
    <div className="flex flex-col items-center justify-center rounded-3xl bg-surface px-6 py-14 text-center shadow-card">
      <span
        className={`flex size-14 items-center justify-center rounded-2xl ${
          onlayn ? 'bg-danger-soft' : 'bg-brand-soft'
        }`}
      >
        {onlayn ? (
          <CircleAlert className="size-7 text-danger" aria-hidden />
        ) : (
          <CloudOff className="size-7 text-brand-onsoft" aria-hidden />
        )}
      </span>

      <h2 className="mt-4 text-lg font-semibold text-text-strong">
        {onlayn ? t('xato.sarlavha') : t('xato.offlineSarlavha')}
      </h2>
      <p className="mt-2 max-w-sm text-base leading-relaxed text-text-muted">
        {onlayn ? t('xato.matn') : t('xato.offlineMatn')}
      </p>

      {/* Internet yo'q paytda "qayta urinish" dan foyda yo'q —
          tugma ko'rsatilmaydi, aks holda odam uni bosaverardi */}
      {qayta && onlayn && (
        <button
          type="button"
          onClick={qayta}
          className="mt-6 rounded-xl border border-border-subtle px-6 py-3 text-base font-medium text-text-strong transition hover:bg-surface-muted"
        >
          {t('umumiy.qaytaUrinish')}
        </button>
      )}
    </div>
  )
}
