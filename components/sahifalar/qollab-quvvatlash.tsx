'use client'

import { Heart } from 'lucide-react'
import { Sahifa } from '@/components/app/sahifa'
import { PulsizYordam } from '@/components/qollab/pulsiz-yordam'
import { ILOVA_NOMI } from '@/lib/huquqiy'

/**
 * "Loyihani qo'llab-quvvatlash" — PULSIZ: ilovani do'stlarga ulashish
 * va fikr-mulohaza yozish. To'lov va narxlar bu yerda ataylab yo'q —
 * ular "Obuna" sahifasida (`/obuna`).
 *
 * Matn faqat o'zbekcha — yo'riqnoma kabi.
 */

/** Alohida sahifa — yon panel va telefon panelidagi havola shu yerga */
export function QollabQuvvatlashKorinishi() {
  return (
    <Sahifa
      sarlavha="Loyihani qo‘llab-quvvatlash"
      tavsif={`${ILOVA_NOMI}ni do‘stlaringizga ulashing va fikringizni yozing`}
    >
      <QollabQuvvatlashMazmuni />
    </Sahifa>
  )
}

/** Sahifa karkasisiz mazmun — Sozlamalar tabi ham shuni ishlatadi */
export function QollabQuvvatlashMazmuni() {
  return (
    <div className="space-y-4">
      <PulsizYordam />

      <p className="flex items-center justify-center gap-1.5 px-1 text-sm text-text-muted">
        <Heart className="size-4 text-brand-onsoft" aria-hidden />
        {ILOVA_NOMI}dan foydalanayotganingiz uchun rahmat!
      </p>
    </div>
  )
}
