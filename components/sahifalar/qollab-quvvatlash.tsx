'use client'

import { useEffect, useState } from 'react'
import { Heart } from 'lucide-react'
import { Sahifa } from '@/components/app/sahifa'
import { XayriyaBolimi } from '@/components/qollab/xayriya-bolimi'
import { KartaBolimi } from '@/components/qollab/karta-bolimi'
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
      tavsif={`${ILOVA_NOMI} hamma uchun bepul. Shunday qolishi sizga ham bog‘liq.`}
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
    <div className="space-y-5">
      {/* Asosiy xabar */}
      <section className="rounded-2xl bg-brand-soft p-5 md:p-6">
        <div className="flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-primary text-white">
            <Heart className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-brand-onsoft">
              {ILOVA_NOMI} mutlaqo bepul
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-text-strong">
              Reklama yo‘q, pulli tarif yo‘q, ma’lumotlaringiz sotilmaydi.
              Ilovani ishlatib turish xarajatlarini hozircha muallifning
              o‘zi ko‘tarib kelmoqda.
            </p>
          </div>
        </div>
      </section>

      {/* To'lov — darhol ko'rinadigan joyda, asosiy xabardan keyin */}
      {tolovKorinadi && ONLAYN_XAYRIYA_YOQILGAN && <XayriyaBolimi />}
      {tolovKorinadi && <KartaBolimi />}

      {/* Xarajatlar — ataylab summasiz: maqsad hisobot emas, odamga
          ilova bepul emasligini qisqa tushuntirish */}
      <section className="rounded-2xl bg-surface p-4 shadow-card md:p-5">
        <h2 className="font-semibold text-text-strong">
          Ilova nimaga xarajat qiladi
        </h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {XARAJATLAR.map((x) => (
            <li
              key={x.nom}
              className="rounded-xl bg-surface-muted px-3.5 py-2.5"
            >
              <p className="text-sm font-medium text-text-strong">{x.nom}</p>
              <p className="text-xs text-text-muted">{x.izoh}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm leading-relaxed text-text-muted">
          Bu xarajatlar har oy va har yili takrorlanadi. Sizning
          qo‘llab-quvvatlashingiz {ILOVA_NOMI} bepul va bardavom qolishiga
          yordam beradi.
        </p>
      </section>

      <PulsizYordam />

      <p className="px-1 text-center text-sm text-text-muted">
        {ILOVA_NOMI}dan foydalanayotganingiz uchun rahmat!
      </p>
    </div>
  )
}
