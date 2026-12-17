'use client'

import Link from 'next/link'
import { ChevronRight, Copy, Crown, Heart, MessageCircleHeart, Send, Star } from 'lucide-react'
import { Sahifa } from '@/components/app/sahifa'
import { FikrFormasi } from '@/components/qollab/fikr-formasi'
import { useToast } from '@/components/ui/toast'
import { DOMEN, ILOVA_NOMI, PLAY_STORE_HAVOLASI } from '@/lib/huquqiy'

/**
 * "Loyihani qo'llab-quvvatlash".
 *
 * Tuzilishi (eng ta'sirlisidan boshlab):
 *   1. Bosh blok — nega bu muhim, bitta iliq jumla.
 *   2. Uch yo'l: do'stga ulashish, baho qo'yish, Samarali kun.
 *      Pulsiz yo'llar birinchi — ko'pchilik shuni qila oladi.
 *   3. Fikr formasi — eng qimmatli yordam: ilova shu fikrlar bilan o'sadi.
 *
 * Narx va to'lov bu yerda yo'q — ular "Obuna" sahifasida (`/obuna`).
 * Matn faqat o'zbekcha — yo'riqnoma kabi.
 */

const ULASHISH_MATNI = `${ILOVA_NOMI} — kunni rejalashtirish uchun qulay ilova. Men ishlatyapman, sizga ham tavsiya qilaman:`

/** Alohida sahifa — yon panel va telefon panelidagi havola shu yerga */
export function QollabQuvvatlashKorinishi() {
  return (
    <Sahifa sarlavha="Loyihani qo‘llab-quvvatlash">
      <QollabQuvvatlashMazmuni />
    </Sahifa>
  )
}

/** Sahifa karkasisiz mazmun — Sozlamalar tabi ham shuni ishlatadi */
export function QollabQuvvatlashMazmuni() {
  const { korsat } = useToast()
  const telegramHavola = `https://t.me/share/url?url=${encodeURIComponent(DOMEN)}&text=${encodeURIComponent(ULASHISH_MATNI)}`

  async function nusxala() {
    try {
      await navigator.clipboard.writeText(`${ULASHISH_MATNI} ${DOMEN}`)
      korsat({ matn: 'Havola nusxalandi — istalgan joyga qo‘ying', tone: 'muvaffaqiyat' })
    } catch {
      korsat({ matn: `Nusxa olib bo‘lmadi: ${DOMEN}`, tone: 'xato' })
    }
  }

  return (
    <div className="space-y-5">
      {/* 1. Bosh blok */}
      <section className="relative overflow-hidden rounded-3xl bg-brand-primary px-5 py-7 text-white shadow-card md:px-8 md:py-9">
        {/* Bezak: katta, xira yurak — sahifaga "yuz" beradi */}
        <Heart
          className="pointer-events-none absolute -right-6 -bottom-8 size-44 rotate-12 fill-white/10 text-white/10 md:size-56"
          aria-hidden
        />
        <span className="flex size-12 items-center justify-center rounded-2xl bg-white/15">
          <Heart className="size-6 fill-brand-accent text-brand-accent" aria-hidden />
        </span>
        <h2 className="mt-4 max-w-md text-2xl leading-tight font-bold md:text-3xl">
          {ILOVA_NOMI} siz bilan birga o‘sadi
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-white/85 md:text-base">
          Har bir fikr, ulashish va baho ilovani yaxshilaydi. Bizga yordam
          berishning eng oson yo‘llari quyida.
        </p>
      </section>

      {/* 2. Yordam yo'llari */}
      <section>
        <h2 className="mb-3 px-1 text-sm font-semibold text-text-faint">Qanday yordam bera olasiz</h2>
        <div className={`grid gap-3 ${PLAY_STORE_HAVOLASI ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
          <YolKartasi
            belgi={<Send className="size-5" aria-hidden />}
            sarlavha="Do‘stlarga ulashing"
            matn="Kunini tartibga solmoqchi bo‘lgan bitta tanishingizga yuboring."
          >
            <div className="grid grid-cols-2 gap-2">
              <a
                href={telegramHavola}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-touch items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-3 text-sm font-semibold text-white transition hover:bg-brand-primary-hover"
              >
                <Send className="size-4" aria-hidden />
                Telegram
              </a>
              <button
                type="button"
                onClick={nusxala}
                className="flex min-h-touch items-center justify-center gap-1.5 rounded-xl border border-border-subtle px-3 text-sm font-semibold text-text-strong transition hover:bg-surface-muted"
              >
                <Copy className="size-4" aria-hidden />
                Havola
              </button>
            </div>
          </YolKartasi>

          {PLAY_STORE_HAVOLASI && (
            <YolKartasi
              belgi={<Star className="size-5" aria-hidden />}
              sarlavha="Baho qo‘ying"
              matn="Play Market’dagi bahoyingiz ilovani boshqalarga ko‘rsatadi."
            >
              <a
                href={PLAY_STORE_HAVOLASI}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-touch items-center justify-center gap-1.5 rounded-xl border border-border-subtle px-3 text-sm font-semibold text-text-strong transition hover:bg-surface-muted"
              >
                <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden />
                Baho qo‘yish
              </a>
            </YolKartasi>
          )}

          <YolKartasi
            belgi={<Crown className="size-5" aria-hidden />}
            sarlavha="Samarali kun"
            matn="Obuna ilovani reklamasiz va mustaqil ushlab turadi."
          >
            <Link
              href="/obuna"
              className="flex min-h-touch items-center justify-center gap-1 rounded-xl border border-border-subtle px-3 text-sm font-semibold text-text-strong transition hover:bg-surface-muted"
            >
              Ta’riflarni ko‘rish
              <ChevronRight className="size-4" aria-hidden />
            </Link>
          </YolKartasi>
        </div>
      </section>

      {/* 3. Fikr */}
      <section className="rounded-2xl bg-surface p-4 shadow-card md:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-onsoft">
            <MessageCircleHeart className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-text-strong">Fikringizni yozing</h2>
            <p className="mt-0.5 text-sm text-text-muted">
              Taklif, topilgan xato yoki savol — har birini o‘qiymiz va javob beramiz.
            </p>
          </div>
        </div>
        <FikrFormasi />
      </section>

      <p className="flex items-center justify-center gap-1.5 px-1 pb-2 text-sm text-text-muted">
        <Heart className="size-4 fill-brand-accent text-brand-accent" aria-hidden />
        {ILOVA_NOMI}dan foydalanayotganingiz uchun rahmat!
      </p>
    </div>
  )
}

function YolKartasi({
  belgi,
  sarlavha,
  matn,
  children,
}: {
  belgi: React.ReactNode
  sarlavha: string
  matn: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col rounded-2xl bg-surface p-4 shadow-card">
      <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand-onsoft">
        {belgi}
      </span>
      <h3 className="mt-3 font-semibold text-text-strong">{sarlavha}</h3>
      <p className="mt-1 mb-4 flex-1 text-sm leading-relaxed text-text-muted">{matn}</p>
      {children}
    </div>
  )
}
