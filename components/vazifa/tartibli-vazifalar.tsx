'use client'

import {
  useVazifalarniKunBoyichaTartiblash,
  useVazifalarniTartiblash,
} from '@/lib/queries/vazifalar'
import { SurilmaElement, SurilmaRoyxat } from '@/components/ui/surilma'
import { useToast } from '@/components/ui/toast'
import { useT } from '@/components/app/til-provayder'
import { kunTartibOzgarishlari, tartibOzgarishlari } from '@/lib/tartib'
import type { Task } from '@/types/vazifalar'

/**
 * Surib tartiblanadigan vazifalar ro'yxati (`<ul>`).
 *
 * - `papka`: papka/loyiha ichida — `sort_order` yoziladi.
 * - `kun`: Bugun, Jarayonda, Kelgusi, Kechki reja — `kun_tartibi`
 *   yoziladi. Bu sahifalarda turli papkalarning ishlari aralash turadi;
 *   ularni surish papkalar ichidagi tartibga tegmasligi kerak.
 *
 * Surish faqat shu ro'yxat ichida (tepaga/pastga): vazifa boshqa
 * guruhga (boshqa kunga, bo'limga) surib o'tkazilmaydi — sanasini yoki
 * bo'limini vazifa oynasida o'zgartirish aniqroq.
 */
export function TartibliVazifalar({
  vazifalar,
  qator,
  tur,
}: {
  vazifalar: Task[]
  qator: (v: Task) => React.ReactNode
  tur: 'papka' | 'kun'
}) {
  const t = useT()
  const { korsat } = useToast()
  const papkaTartibi = useVazifalarniTartiblash()
  const kunTartibi = useVazifalarniKunBoyichaTartiblash()

  const xato = () => korsat({ matn: t('umumiy.saqlanmadi'), tone: 'xato' })

  function tartibla(yangi: Task[], surilganId: string) {
    if (tur === 'papka') {
      const ozgarishlar = tartibOzgarishlari(yangi)
      if (ozgarishlar.length > 0) papkaTartibi.mutate(ozgarishlar, { onError: xato })
    } else {
      const ozgarishlar = kunTartibOzgarishlari(yangi, surilganId)
      if (ozgarishlar.length > 0) kunTartibi.mutate(ozgarishlar, { onError: xato })
    }
  }

  return (
    <SurilmaRoyxat elementlar={vazifalar} onTartib={tartibla} nomi={(v) => v.title}>
      <ul className="space-y-2">
        {vazifalar.map((v) => (
          <SurilmaElement key={v.id} id={v.id}>
            {qator(v)}
          </SurilmaElement>
        ))}
      </ul>
    </SurilmaRoyxat>
  )
}
