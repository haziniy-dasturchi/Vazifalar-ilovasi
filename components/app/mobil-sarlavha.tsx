'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Archive, Crown, Heart, LogOut, Settings } from 'lucide-react'
import { useFoydalanuvchi } from './foydalanuvchi'
import { useChiqish } from './use-chiqish'
import { useT } from './til-provayder'
import { QidiruvIkonkasi } from './qidiruv'
import { useProfil } from '@/lib/queries/profil'
import { useOrqagaYopish } from '@/lib/orqaga'

/** Telefon uchun yuqori panel — brend va profil menyusi */
export function MobilSarlavha() {
  const foydalanuvchi = useFoydalanuvchi()
  const { data: profil } = useProfil()
  const chiqish = useChiqish()
  const t = useT()
  const [ochiq, setOchiq] = useState(false)
  useOrqagaYopish(ochiq, () => setOchiq(false))

  // Foydalanuvchi o'zi qo'ygan ism va rasm ustun turadi
  const ism = profil?.full_name?.trim() || foydalanuvchi.ism
  const rasm = profil?.avatar_url ?? foydalanuvchi.rasm
  const bosh = ism.trim().charAt(0).toUpperCase() || 'S'

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border-subtle bg-surface px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 md:hidden">
      {/* Holat paneli balandligi (safe-area) FAQAT tepaga qo'shiladi.
          Avval `py-[calc(...+safe-area)]` edi — appda u pastga ham
          qo'shilib, logo ostida ortiqcha bo'sh joy qolardi. Veb'da
          safe-area 0, shuning uchun ko'rinish o'zgarmaydi. */}
      {/* Logo "Bugun" ga olib boradi — odam logoni bosganda odatda
          kunlik ro'yxatga qaytmoqchi bo'ladi */}
      <Link href="/bugun" className="flex items-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG, next/image optimallashtirmaydi */}
        <img
          src="/brand/logo-sidebar-light.svg"
          alt="Samara"
          width={96}
          height={26}
          className="faqat-yorug h-6 w-auto"
        />
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG, next/image optimallashtirmaydi */}
        <img
          src="/brand/logo-sidebar-dark.svg"
          alt=""
          aria-hidden
          width={96}
          height={26}
          className="faqat-qorongi h-6 w-auto"
        />
      </Link>

      <div className="relative flex items-center gap-1">
        {/* Qidiruv — telefonda ham bir bosishda */}
        <QidiruvIkonkasi />
        {/* Telefonda pastki menyu to'la — qo'llab-quvvatlash shu
            yerda, profil yonida doim ko'rinib turadi */}
        <Link
          href="/qollab-quvvatlash"
          aria-label={t('nav.qollab')}
          className="flex size-11 min-h-0 items-center justify-center rounded-full text-brand-accent transition hover:bg-surface-muted"
        >
          <Heart className="size-5" aria-hidden />
        </Link>
        <button
          type="button"
          onClick={() => setOchiq((v) => !v)}
          aria-expanded={ochiq}
          aria-label={t('nav.profilMenyusi')}
          data-tur="profil"
          className="flex size-11 min-h-0 items-center justify-center rounded-full"
        >
          {rasm ? (
            // Avatar Google'dan yoki Supabase storage'dan keladi
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={rasm}
              alt=""
              width={32}
              height={32}
              className="size-8 rounded-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className="flex size-8 items-center justify-center rounded-full bg-brand-primary text-sm font-semibold text-white">
              {bosh}
            </span>
          )}
        </button>

        {ochiq && (
          <>
            <button
              type="button"
              aria-label={t('umumiy.yopish')}
              onClick={() => setOchiq(false)}
              className="fixed inset-0 z-10 min-h-0 cursor-default"
            />
            <div className="absolute top-full right-0 z-20 mt-1 w-60 overflow-hidden rounded-xl border border-border-subtle bg-surface shadow-float">
              <div className="border-b border-border-subtle px-4 py-3">
                <p className="truncate text-sm font-medium text-text-strong">
                  {ism}
                </p>
                <p className="truncate text-xs text-text-faint">
                  {foydalanuvchi.email}
                </p>
              </div>
              <Link
                href="/sozlamalar"
                onClick={() => setOchiq(false)}
                className="flex min-h-touch items-center gap-3 px-4 text-sm text-text-strong transition hover:bg-surface-muted"
              >
                <Settings className="size-4" aria-hidden />
                {t('nav.sozlamalar')}
              </Link>
              <Link
                href="/arxiv"
                onClick={() => setOchiq(false)}
                className="flex min-h-touch items-center gap-3 px-4 text-sm text-text-strong transition hover:bg-surface-muted"
              >
                <Archive className="size-4" aria-hidden />
                {t('nav.arxiv')}
              </Link>
              <Link
                href="/obuna"
                onClick={() => setOchiq(false)}
                className="flex min-h-touch items-center gap-3 px-4 text-sm text-text-strong transition hover:bg-surface-muted"
              >
                <Crown className="size-4 text-amber-500" aria-hidden />
                {t('tarif.nav')}
              </Link>
              <Link
                href="/qollab-quvvatlash"
                onClick={() => setOchiq(false)}
                className="flex min-h-touch items-center gap-3 px-4 text-sm text-text-strong transition hover:bg-surface-muted"
              >
                <Heart className="size-4 text-brand-accent" aria-hidden />
                {t('nav.qollab')}
              </Link>
              <button
                type="button"
                onClick={chiqish}
                className="flex w-full min-h-touch items-center gap-3 px-4 text-sm text-danger transition hover:bg-danger-soft"
              >
                <LogOut className="size-4" aria-hidden />
                {t('nav.chiqish')}
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  )
}
