'use client'

import { Suspense } from 'react'
import { KirishTugmalari, KirishXatosi } from '@/components/auth/kirish-tugmalari'
import { TilProvayder, useTil } from '@/components/app/til-provayder'
import { TILLAR } from '@/lib/i18n'
import { tilniSaqla } from '@/lib/til-saqlash'

/**
 * Kirish sahifasining mazmuni — uch tilda.
 *
 * Nega til tanlash shu yerda: bu ilovaning BIRINCHI ekrani. Avval u
 * faqat o'zbekcha edi va tilni faqat kirgandan keyin, Sozlamalarda
 * o'zgartirish mumkin edi — rus yoki ingliz tilidagi odam birinchi
 * ekrandayoq adashardi. Sukut bo'yicha qurilma tili olinadi
 * (`brauzerTili`), tanlov esa saqlanadi va kirgandan keyin ham qoladi.
 */
export function KirishKorinishi() {
  return (
    <TilProvayder profilTili={undefined}>
      <Mazmun />
    </TilProvayder>
  )
}

function Mazmun() {
  const { til, t } = useTil()

  return (
    <>
      <div
        className="flex justify-end gap-1"
        role="group"
        aria-label={t('kirish.til')}
      >
        {TILLAR.map((x) => (
          <button
            key={x.kod}
            type="button"
            lang={x.kod}
            onClick={() => tilniSaqla(x.kod)}
            aria-pressed={til === x.kod}
            className={`min-h-12 min-w-12 rounded-xl px-3 text-sm font-semibold transition ${
              til === x.kod
                ? 'bg-brand-soft text-brand-onsoft'
                : 'text-text-muted hover:bg-surface-muted'
            }`}
          >
            {x.kod.toUpperCase()}
            <span className="sr-only"> — {x.nomOzTilida}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-1 flex-col items-center justify-center">
        <div className="w-full max-w-sm text-center">
          <h1 className="sr-only">Samara</h1>
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG, next/image optimallashtirmaydi */}
          <img
            src="/brand/logo-login-light.svg"
            alt="Samara"
            width={224}
            height={168}
            className="faqat-yorug mx-auto h-auto w-56"
          />
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG, next/image optimallashtirmaydi */}
          <img
            src="/brand/logo-login-dark.svg"
            alt=""
            aria-hidden
            width={224}
            height={168}
            className="faqat-qorongi mx-auto h-auto w-56"
          />
          {/* Logotipda o'zbekcha shior bor — o'zbek tilida takrorlanmasin */}
          {til !== 'uz' && (
            <p className="mt-2 text-sm font-semibold text-brand-onsoft">{t('kirish.shior')}</p>
          )}
          <p className="mt-3 text-base leading-relaxed text-text-muted">{t('kirish.tavsif')}</p>

          {/*
            `useSearchParams()` ishlatadigan qismlar Suspense ichida
            bo'lishi shart — aks holda statik eksportda build yiqiladi.
          */}
          <Suspense fallback={null}>
            <KirishXatosi />
          </Suspense>

          <div className="mt-9">
            <Suspense fallback={null}>
              <KirishTugmalari />
            </Suspense>
          </div>

          <p className="mt-5 text-sm text-text-muted">{t('kirish.izoh')}</p>
        </div>
      </div>
    </>
  )
}
