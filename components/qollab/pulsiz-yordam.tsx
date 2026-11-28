'use client'

import { Copy, Mail, Send, Star } from 'lucide-react'
import { useToast } from '@/components/ui/toast'
import { ALOQA_EMAIL, DOMEN, ILOVA_NOMI, PLAY_STORE_HAVOLASI } from '@/lib/huquqiy'

const ULASHISH_MATNI = `${ILOVA_NOMI} — kunni rejalash uchun bepul ilova. Men ishlatyapman, sizga ham tavsiya qilaman:`

/**
 * "Pulsiz ham yordam bera olasiz".
 *
 * Ataylab tizimning "Ulashish" oynasi (navigator.share) va `mailto:`
 * ishlatilmaydi: kompyuterda birinchisi ko'pincha bo'sh oyna ochadi,
 * ikkinchisi esa pochta dasturi o'rnatilmagan bo'lsa hech narsa
 * qilmaydi. O'rniga har doim ishlaydigan aniq tugmalar.
 */
export function PulsizYordam() {
  const { korsat } = useToast()

  async function nusxala(matn: string, xabar: string) {
    try {
      await navigator.clipboard.writeText(matn)
      korsat({ matn: xabar, tone: 'muvaffaqiyat' })
    } catch {
      korsat({ matn: `Nusxa olib bo‘lmadi: ${matn}`, tone: 'xato' })
    }
  }

  const telegramHavola = `https://t.me/share/url?url=${encodeURIComponent(DOMEN)}&text=${encodeURIComponent(ULASHISH_MATNI)}`
  const gmailHavola = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(ALOQA_EMAIL)}&su=${encodeURIComponent(`${ILOVA_NOMI}: taklif`)}`

  const tugma =
    'flex min-h-touch items-center justify-center gap-2 rounded-xl border border-border-subtle px-3 text-sm font-medium text-text-strong transition hover:bg-surface-muted'

  return (
    <section className="rounded-2xl bg-surface p-4 shadow-card md:p-5">
      <h2 className="font-semibold text-text-strong">Pulsiz ham yordam bera olasiz</h2>

      <div className="mt-4 space-y-5">
        <div>
          <p className="text-sm font-medium text-text-strong">Do‘stlarga ulashing</p>
          <p className="text-xs text-text-muted">
            Ko‘proq odam ishlatsa, loyiha shuncha uzoq yashaydi.
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <a href={telegramHavola} target="_blank" rel="noopener noreferrer" className={tugma}>
              <Send className="size-4 text-[#229ED9]" aria-hidden />
              Telegram’da ulashish
            </a>
            <button
              type="button"
              onClick={() => nusxala(`${ULASHISH_MATNI} ${DOMEN}`, 'Havola nusxalandi — istalgan joyga qo‘ying')}
              className={tugma}
            >
              <Copy className="size-4 text-brand-onsoft" aria-hidden />
              Havolani nusxalash
            </button>
          </div>
        </div>

        {PLAY_STORE_HAVOLASI && (
          <div>
            <p className="text-sm font-medium text-text-strong">Play Market’da baho qo‘ying</p>
            <p className="text-xs text-text-muted">
              Yaxshi baho ilovani boshqalarga ko‘rinadigan qiladi.
            </p>
            <a
              href={PLAY_STORE_HAVOLASI}
              target="_blank"
              rel="noopener noreferrer"
              className={`mt-2 ${tugma}`}
            >
              <Star className="size-4 text-amber-500" aria-hidden />
              Baho qo‘yish
            </a>
          </div>
        )}

        <div>
          <p className="text-sm font-medium text-text-strong">Fikr va taklif yuboring</p>
          <p className="text-xs text-text-muted">
            Xato topdingizmi yoki biror narsa yetishmayaptimi — yozing.
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <a href={gmailHavola} target="_blank" rel="noopener noreferrer" className={tugma}>
              <Mail className="size-4 text-brand-onsoft" aria-hidden />
              Xat yozish
            </a>
            <button
              type="button"
              onClick={() => nusxala(ALOQA_EMAIL, 'Email manzil nusxalandi')}
              className={`${tugma} min-w-0`}
              title={ALOQA_EMAIL}
            >
              <Copy className="size-4 shrink-0 text-brand-onsoft" aria-hidden />
              <span className="truncate">{ALOQA_EMAIL}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
