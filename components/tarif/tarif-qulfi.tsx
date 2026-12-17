'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, Crown, Lock } from 'lucide-react'
import { Oyna } from '@/components/ui/oyna'
import { useT } from '@/components/app/til-provayder'
import { ilovaNativemi } from '@/lib/platform'
import { BEPUL_PAPKA_SONI, useTarif, type Imkoniyat } from '@/lib/queries/tarif'
import type { MatnKaliti } from '@/lib/i18n'

/**
 * "Bu imkoniyat Samarali kunda" — qulf kartasi va oynasi.
 *
 * Android/iOS ilovasida to'lovga olib boruvchi tugma YO'Q: do'kon
 * qoidalariga ko'ra ilova ichidagi imkoniyatni tashqi to'lov orqali
 * sotishga yo'naltirib bo'lmaydi. Ilovada faqat nima ochilishi
 * ko'rsatiladi; obuna (saytda olingan bo'lsa) hisob bir xil bo'lgani
 * uchun ilovada ham avtomatik ochiladi.
 */

const TAVSIF: Record<Imkoniyat, MatnKaliti> = {
  hisobot: 'tarif.qulf.hisobot',
  loyiha: 'tarif.qulf.loyiha',
  topshiriq: 'tarif.qulf.topshiriq',
  papka: 'tarif.qulf.papka',
}

export const SAMARALI_IMKONIYATLARI: MatnKaliti[] = [
  'tarif.imk.papkaCheksiz',
  'tarif.imk.hisobot',
  'tarif.imk.loyihalar',
  'tarif.imk.topshiriqlar',
]

/** Hydration xatosiz: app ekanini faqat yuklangandan keyin bilamiz */
export function useNative() {
  const [native, setNative] = useState(false)
  useEffect(() => setNative(ilovaNativemi()), [])
  return native
}

function QulfMazmuni({ imkoniyat, yop }: { imkoniyat: Imkoniyat; yop?: () => void }) {
  const t = useT()
  const native = useNative()
  return (
    <div className="flex flex-col items-center text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-onsoft">
        <Lock className="size-6" aria-hidden />
      </span>
      <p className="mt-3 text-base font-bold text-text-strong">{t('tarif.qulf.sarlavha')}</p>
      <p className="mt-1 max-w-sm text-sm text-text-muted">
        {t(TAVSIF[imkoniyat], { n: BEPUL_PAPKA_SONI })}
      </p>

      <ul className="mt-4 w-full max-w-sm space-y-2 text-left">
        {SAMARALI_IMKONIYATLARI.map((k) => (
          <li key={k} className="flex items-center gap-2 text-sm text-text-strong">
            <Check className="size-4 shrink-0 text-brand-primary" aria-hidden />
            {t(k)}
          </li>
        ))}
      </ul>

      {!native && (
        <Link
          href="/obuna"
          onClick={yop}
          className="mt-5 flex min-h-touch w-full max-w-sm items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 text-sm font-semibold text-white transition hover:opacity-90"
        >
          <Crown className="size-4" aria-hidden />
          {t('tarif.korish')}
        </Link>
      )}
      {yop && (
        <button
          type="button"
          onClick={yop}
          className="mt-2 flex min-h-touch w-full max-w-sm items-center justify-center rounded-xl text-sm font-medium text-text-muted transition hover:bg-surface-muted"
        >
          {t('tarif.keyinroq')}
        </button>
      )}
    </div>
  )
}

/** Sahifa o'rnida turadigan karta (Hisobot, Loyihalar) */
export function TarifQulfiKartasi({ imkoniyat }: { imkoniyat: Imkoniyat }) {
  return (
    <section className="rounded-2xl bg-surface p-6 shadow-card md:p-8">
      <QulfMazmuni imkoniyat={imkoniyat} />
    </section>
  )
}

/** Harakat paytida chiqadigan oyna (papka ochish, topshiriq yuborish) */
export function TarifOynasi({ imkoniyat, yop }: { imkoniyat: Imkoniyat; yop: () => void }) {
  const t = useT()
  return (
    <Oyna sarlavha={t('tarif.samarali')} yop={yop}>
      <div className="pb-2">
        <QulfMazmuni imkoniyat={imkoniyat} yop={yop} />
      </div>
    </Oyna>
  )
}

/**
 * Samarali kun bo'lsa — ichidagini, aks holda qulf kartasini ko'rsatadi.
 */
export function TarifQulfi({
  imkoniyat,
  children,
}: {
  imkoniyat: Imkoniyat
  children: React.ReactNode
}) {
  const { samarali } = useTarif()
  if (samarali) return <>{children}</>
  return <TarifQulfiKartasi imkoniyat={imkoniyat} />
}
