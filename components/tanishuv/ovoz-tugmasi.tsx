'use client'

import { Volume2, VolumeX } from 'lucide-react'
import { useTil } from '@/components/app/til-provayder'
import { ovozBormi, ovozniIjro, ovozniToxtat, ovozniYoq, useOvozHolati } from '@/lib/ovoz'

/**
 * 🔊 — ovozli tushuntirishni yoqish/o'chirish.
 *
 * Ovoz yoqiq: bosilsa o'chadi (va to'xtaydi). O'chiq: bosilsa yoqiladi
 * va shu ekranning ovozi darhol ijro etiladi. Faqat o'zbek tilida va
 * shu kalitning fayli bo'lsa ko'rinadi.
 */
export function OvozTugmasi({
  kalit,
  className = '',
  och = false,
}: {
  kalit: string | null | undefined
  className?: string
  /** To'q fon ustida (maslahat pufagi) */
  och?: boolean
}) {
  const { til } = useTil()
  const { yoqilgan, joriy } = useOvozHolati()
  if (til !== 'uz' || !ovozBormi(kalit)) return null
  const gapiryapti = joriy === kalit

  function bos() {
    if (!ovozBormi(kalit)) return
    if (yoqilgan && gapiryapti) {
      ovozniYoq(false)
      return
    }
    if (!yoqilgan) ovozniYoq(true)
    // Yoqiq, lekin jim (bloklangan yoki tugagan) — qayta eshittiramiz
    ovozniIjro(kalit, true)
  }

  const Belgi = yoqilgan ? Volume2 : VolumeX
  return (
    <button
      type="button"
      onClick={bos}
      aria-label={yoqilgan ? (gapiryapti ? 'Ovozni o‘chirish' : 'Qayta eshitish') : 'Ovozni yoqish'}
      aria-pressed={yoqilgan}
      className={`flex size-10 min-h-0 shrink-0 cursor-pointer items-center justify-center rounded-xl transition ${
        och
          ? 'text-white/80 hover:bg-white/10 hover:text-white'
          : 'text-text-muted hover:bg-surface-muted hover:text-text-strong'
      } ${gapiryapti ? 'animate-pulse' : ''} ${className}`}
    >
      <Belgi className="size-5" aria-hidden />
    </button>
  )
}

export { ovozniToxtat }
