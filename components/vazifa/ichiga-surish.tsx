'use client'

import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { CornerDownRight, CornerUpLeft } from 'lucide-react'
import { useVazifaYangilash } from '@/lib/queries/vazifalar'
import { kalit } from '@/lib/queries/keys'
import { ichigaQollovchiniOrnat, useIchigaSurish, type Nishon } from '@/lib/ichiga-surish'
import { ENG_CHUQUR } from '@/components/vazifa/kichik-vazifalar'
import { useToast } from '@/components/ui/toast'
import { useT } from '@/components/app/til-provayder'
import type { Task } from '@/types/vazifalar'

/**
 * Vazifani boshqa vazifa ichiga / tashqariga ko'chirish (surish bilan).
 * Ilova karkasida BIR MARTA joylashadi: qo'yib yuborilganda
 * tekshiradi va saqlaydi, surish paytida pastda yorliq ko'rsatadi.
 * Imo-ishora va DOM qismi — `lib/ichiga-surish.ts`.
 */
export function IchigaSurish() {
  const t = useT()
  const qc = useQueryClient()
  const yangilash = useVazifaYangilash()
  const { korsat } = useToast()
  const { faolId, nishon, rejim } = useIchigaSurish()

  useEffect(() => {
    function qolla(id: string, n: Exclude<Nishon, null>) {
      // Keshdagi barcha ro'yxatlardan vazifalar xaritasi
      const xarita = new Map<string, Task>()
      for (const [, r] of qc.getQueriesData<Task[]>({ queryKey: kalit.vazifalar })) {
        if (Array.isArray(r)) for (const v of r) xarita.set(v.id, v)
      }
      const vazifa = xarita.get(id)
      if (!vazifa) return
      const xato = () => korsat({ matn: t('umumiy.saqlanmadi'), tone: 'xato' })

      if (n.tur === 'tashqariga') {
        if (!vazifa.parent_id) return
        yangilash.mutate(
          { id, parent_id: null, sort_order: engKattaTartib(xarita, (v) =>
              !v.parent_id && v.folder_id === vazifa.folder_id && v.section_id === vazifa.section_id
            ) + 1 },
          {
            onSuccess: () => korsat({ matn: t('surish.tashqarigaQoyildi'), tone: 'muvaffaqiyat' }),
            onError: xato,
          }
        )
        return
      }

      const ota = xarita.get(n.id)
      if (!ota || ota.id === vazifa.parent_id) return

      // Ota zanjiri: nishon surilayotgan vazifaning avlodi bo'lmasin
      let otaDarajasi = 0
      let joriy: string | null = ota.parent_id
      while (joriy && otaDarajasi < 10) {
        if (joriy === id) {
          korsat({ matn: t('surish.ichigaMumkinEmas'), tone: 'xato' })
          return
        }
        otaDarajasi += 1
        joriy = xarita.get(joriy)?.parent_id ?? null
      }

      // Surilayotgan vazifaning o'z ichidagi chuqurligi (bolalari bilan)
      const bolalari = new Map<string, string[]>()
      for (const v of xarita.values()) {
        if (!v.parent_id) continue
        bolalari.set(v.parent_id, [...(bolalari.get(v.parent_id) ?? []), v.id])
      }
      const balandlik = (vid: string, d = 0): number =>
        d > 10 ? d : Math.max(0, ...(bolalari.get(vid) ?? []).map((b) => 1 + balandlik(b, d + 1)))

      if (otaDarajasi + 1 + balandlik(id) > ENG_CHUQUR) {
        korsat({ matn: t('kichik.chuqurlikChegara'), tone: 'xato' })
        return
      }

      yangilash.mutate(
        {
          id,
          parent_id: ota.id,
          // Bazada ham shunday: kichik vazifa otasining papka/bo'limida
          folder_id: ota.folder_id,
          section_id: ota.section_id,
          sort_order: engKattaTartib(xarita, (v) => v.parent_id === ota.id) + 1,
        },
        {
          onSuccess: () =>
            korsat({ matn: t('surish.ichigaQoyildi', { nom: ota.title }), tone: 'muvaffaqiyat' }),
          onError: xato,
        }
      )
    }
    ichigaQollovchiniOrnat(qolla)
    return () => ichigaQollovchiniOrnat(null)
  }, [qc, yangilash, korsat, t])

  if (!faolId || !rejim) return null

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 md:bottom-8"
    >
      <span className="flex max-w-full items-center gap-2 rounded-full bg-text-strong px-4 py-2 text-sm font-medium text-surface shadow-float">
        {nishon?.tur === 'tashqariga' ? (
          <>
            <CornerUpLeft className="size-4 shrink-0" aria-hidden />
            {t('surish.tashqariga')}
          </>
        ) : (
          <>
            <CornerDownRight className="size-4 shrink-0" aria-hidden />
            <span className="truncate">
              {nishon?.tur === 'ichiga'
                ? t('surish.ichiga', { nom: nishon.nom })
                : t('surish.ichigaYoriq')}
            </span>
          </>
        )}
      </span>
    </div>
  )
}

function engKattaTartib(xarita: Map<string, Task>, mos: (v: Task) => boolean): number {
  let eng = 0
  for (const v of xarita.values()) if (mos(v) && v.sort_order > eng) eng = v.sort_order
  return eng
}
