'use client'

import { useEffect, useState } from 'react'
import { Cloud, Globe, Heart, Server, Store } from 'lucide-react'
import { Sahifa } from '@/components/app/sahifa'
import { XayriyaBolimi } from '@/components/qollab/xayriya-bolimi'
import { PulsizYordam } from '@/components/qollab/pulsiz-yordam'
import { ILOVA_NOMI } from '@/lib/huquqiy'
import { ilovaNativemi } from '@/lib/platform'
import { ILOVADA_TOLOV_KORSATILSIN, ONLAYN_XAYRIYA_YOQILGAN, XARAJATLAR } from '@/lib/qollab'

/**
 * "Loyihani qo'llab-quvvatlash".
 *
 * Maqsad — odamga ilova bepul ekanini, lekin uni ushlab turish
 * xarajat talab qilishini ODDIY tilda ko'rsatish. "Supabase", "Vercel"
 * kabi so'zlar ataylab yo'q: odam uchun bu "server" va "sayt".
 *
 * Matn faqat o'zbekcha — yo'riqnoma kabi. Xarajatlar ro'yxati
 * `lib/qollab.ts` da, to'lov — `components/qollab/xayriya-bolimi.tsx`.
 */

/** Alohida sahifa — yon panel va telefon panelidagi havola shu yerga */
export function QollabQuvvatlashKorinishi() {
  return (
    <Sahifa
      sarlavha="Loyihani qo‘llab-quvvatlash"
      tavsif={`${ILOVA_NOMI}ni rivojlantirishga oz bo‘lsa ham hissa qo‘shing`}
    >
      <QollabQuvvatlashMazmuni />
    </Sahifa>
  )
}

/** Sahifa karkasisiz mazmun — Sozlamalar tabi ham shuni ishlatadi */
export function QollabQuvvatlashMazmuni() {
  // Sahifa build paytida (veb sifatida) chiziladi — app ekanini
  // faqat yuklangandan keyin bilamiz, aks holda hydration xatosi
  const [native, setNative] = useState(false)
  useEffect(() => setNative(ilovaNativemi()), [])
  const tolovKorinadi = !native || ILOVADA_TOLOV_KORSATILSIN

  return (
    <div className="space-y-4">
      {/* To'lov — eng yuqorida, kam matn bilan */}
      {tolovKorinadi && ONLAYN_XAYRIYA_YOQILGAN && <XayriyaBolimi />}

      {/* Pul nimaga ketadi — matn emas, belgilar */}
      <section className="rounded-2xl bg-surface p-4 shadow-card md:p-5">
        <h2 className="text-sm font-semibold text-text-strong">Hissangiz nimaga ketadi</h2>
        <ul className="mt-3 grid grid-cols-4 gap-2">
          {XARAJATLAR.map((x) => {
            const Belgi = BELGILAR[x.belgi]
            return (
              <li key={x.nom} className="flex flex-col items-center gap-1.5 text-center">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-brand-soft text-brand-onsoft">
                  <Belgi className="size-5" aria-hidden />
                </span>
                <span className="text-xs font-medium text-text-muted">{x.nom}</span>
              </li>
            )
          })}
        </ul>
      </section>

      <PulsizYordam />

      <p className="flex items-center justify-center gap-1.5 px-1 text-sm text-text-muted">
        <Heart className="size-4 text-brand-onsoft" aria-hidden />
        {ILOVA_NOMI}dan foydalanayotganingiz uchun rahmat!
      </p>
    </div>
  )
}

const BELGILAR = { server: Server, globe: Globe, cloud: Cloud, store: Store } as const
