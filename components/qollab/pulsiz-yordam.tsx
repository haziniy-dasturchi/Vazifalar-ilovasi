'use client'

import { Copy, MessageCircleHeart, Send, Star } from 'lucide-react'
import { FikrFormasi } from '@/components/qollab/fikr-formasi'
import { useToast } from '@/components/ui/toast'
import { DOMEN, ILOVA_NOMI, PLAY_STORE_HAVOLASI } from '@/lib/huquqiy'

const ULASHISH_MATNI = `${ILOVA_NOMI} — kunni rejalash uchun bepul ilova. Men ishlatyapman, sizga ham tavsiya qilaman:`

/**
 * "Ilova haqida fikringizni yuborib, bizga yordam bering!" — fikr
 * formasi va ulashish/baho tugmalari.
 *
 * Ataylab tizimning "Ulashish" oynasi (navigator.share) va `mailto:`
 * ishlatilmaydi: kompyuterda birinchisi ko'pincha bo'sh oyna ochadi,
 * ikkinchisi esa pochta dasturi o'rnatilmagan bo'lsa hech narsa
 * qilmaydi. Fikr ilova ichida yoziladi (`FikrFormasi`).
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

  const tugma =
    'flex min-h-touch flex-1 items-center justify-center gap-2 rounded-xl border border-border-subtle px-3 text-sm font-medium text-text-strong transition hover:bg-surface-muted'

  return (
    <section className="rounded-2xl bg-surface p-4 shadow-card md:p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-onsoft">
          <MessageCircleHeart className="size-5" aria-hidden />
        </span>
        <h2 className="font-semibold text-text-strong">
          Ilova haqida fikringizni yuborib, bizga yordam bering!
        </h2>
      </div>

      <FikrFormasi />

      {/* Ulashish va baho — faqat belgili tugmalar */}
      <div className="mt-4 flex flex-wrap gap-2 border-t border-border-subtle pt-4">
        <a href={telegramHavola} target="_blank" rel="noopener noreferrer" className={tugma}>
          <Send className="size-4 text-[#229ED9]" aria-hidden />
          Ulashish
        </a>
        <button
          type="button"
          onClick={() => nusxala(`${ULASHISH_MATNI} ${DOMEN}`, 'Havola nusxalandi — istalgan joyga qo‘ying')}
          className={tugma}
        >
          <Copy className="size-4 text-brand-onsoft" aria-hidden />
          Havola
        </button>
        {PLAY_STORE_HAVOLASI && (
          <a href={PLAY_STORE_HAVOLASI} target="_blank" rel="noopener noreferrer" className={tugma}>
            <Star className="size-4 text-amber-500" aria-hidden />
            Baho qo‘yish
          </a>
        )}
      </div>
    </section>
  )
}
