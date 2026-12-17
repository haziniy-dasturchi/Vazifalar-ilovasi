'use client'

import { useEffect, useRef, useState } from 'react'
import { Trophy } from 'lucide-react'
import { Konfetti } from '@/components/tanishuv/konfetti'
import { useT } from './til-provayder'
import { useBugungiVazifalar } from '@/lib/queries/vazifalar'
import { bugungiBajarilganlar, iyerarxiya } from '@/lib/vazifa-yordam'
import { bugunISO } from '@/lib/sana'
import { galabaniTingla, kunlikTabrikMumkinmi, kunTugadi } from '@/lib/galaba'
import { useOrqagaYopish } from '@/lib/orqaga'

type Portlash = { id: number; x: number; y: number }

/**
 * G'alaba effektlari qatlami (izoh: lib/galaba.ts).
 *
 *  * Vazifa bajarilganda — doiracha ustida kichik konfetti;
 *  * Bugungi barcha ishlar tugaganda — katta tabrik oynasi.
 */
export function GalabaQatlami() {
  const t = useT()
  const [portlashlar, setPortlashlar] = useState<Portlash[]>([])
  const [tabrik, setTabrik] = useState(false)
  const keyingiId = useRef(0)

  useEffect(
    () =>
      galabaniTingla((h) => {
        if (h.tur === 'kunTugadi') {
          setTabrik(true)
          return
        }
        const id = ++keyingiId.current
        setPortlashlar((p) => [...p, { id, x: h.x, y: h.y }])
        setTimeout(() => setPortlashlar((p) => p.filter((z) => z.id !== id)), 1400)
      }),
    []
  )

  // ---- Bugungi ro'yxat bo'shab qolganini kuzatish ----
  const { data } = useBugungiVazifalar()
  const oldingiOchiq = useRef<number | null>(null)
  useEffect(() => {
    if (!data) return
    const bugun = bugunISO()
    const { otalar } = iyerarxiya(data)
    const ochiq = otalar.filter(
      (v) => v.status !== 'done' && v.due_date !== null && v.due_date <= bugun
    ).length
    const { bajarilgan } = bugungiBajarilganlar(otalar, bugun)
    const oldin = oldingiOchiq.current
    oldingiOchiq.current = ochiq
    if (oldin !== null && oldin > 0 && ochiq === 0 && bajarilgan.length > 0) {
      if (kunlikTabrikMumkinmi()) kunTugadi()
    }
  }, [data])

  // Tabrik o'zi yopiladi; odam bossa — darhol
  useEffect(() => {
    if (!tabrik) return
    const v = setTimeout(() => setTabrik(false), 6500)
    return () => clearTimeout(v)
  }, [tabrik])
  useOrqagaYopish(tabrik, () => setTabrik(false))

  return (
    <>
      {portlashlar.map((p) => (
        <span
          key={p.id}
          aria-hidden
          className="pointer-events-none fixed z-[70] size-0 motion-reduce:hidden"
          style={{ left: p.x, top: p.y }}
        >
          <Konfetti />
        </span>
      ))}

      {tabrik && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="galaba-sarlavha"
          onClick={() => setTabrik(false)}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-6 backdrop-blur-sm"
          style={{ animation: 'galaba-fon 0.3s ease-out both' }}
        >
          {/* Uch nuqtadan konfetti — markaz va ikki yon */}
          <span aria-hidden className="pointer-events-none fixed top-1/3 left-1/2 size-0 motion-reduce:hidden">
            <Konfetti kop />
          </span>
          <span aria-hidden className="pointer-events-none fixed top-1/4 left-1/4 size-0 motion-reduce:hidden">
            <Konfetti kop />
          </span>
          <span aria-hidden className="pointer-events-none fixed top-1/4 left-3/4 size-0 motion-reduce:hidden">
            <Konfetti kop />
          </span>

          <div
            className="tanishuv-pop relative w-full max-w-sm rounded-3xl bg-surface px-6 pt-8 pb-6 text-center shadow-float"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto flex size-20 items-center justify-center rounded-full bg-amber-500/15 text-amber-500">
              <Trophy className="size-10" aria-hidden style={{ animation: 'galaba-kubok 1.2s ease-in-out 0.2s both' }} />
            </div>
            <h2 id="galaba-sarlavha" className="mt-5 text-2xl font-bold text-text-strong">
              {t('galaba.sarlavha')}
            </h2>
            <p className="mt-2 text-base leading-relaxed text-text-muted">{t('galaba.matn')}</p>
            <button
              type="button"
              autoFocus
              onClick={() => setTabrik(false)}
              className="mt-6 min-h-touch w-full rounded-xl bg-brand-primary px-4 font-semibold text-white transition hover:opacity-90 active:scale-[0.98]"
            >
              {t('galaba.rahmat')}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
