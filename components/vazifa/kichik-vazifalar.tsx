'use client'

import { useMemo } from 'react'
import { useBarchaSubtasklar, useVazifalarniTartiblash } from '@/lib/queries/vazifalar'
import { SurilmaElement, SurilmaRoyxat } from '@/components/ui/surilma'
import { InlineQoshish } from '@/components/vazifa/inline-qoshish'
import { useToast } from '@/components/ui/toast'
import { useT } from '@/components/app/til-provayder'
import { tartibOzgarishlari } from '@/lib/tartib'
import { qolTartibi } from '@/lib/vazifa-yordam'
import type { Task } from '@/types/vazifalar'

/**
 * Bitta ota-vazifaning kichik vazifalari — umumiy keshdan
 * (`useBarchaSubtasklar`), qo'lda qo'yilgan tartibda.
 *
 * Kesh hali yuklanmagan bo'lsa, sahifa o'zi bergan ro'yxat
 * (`zaxira`) ishlatiladi — papka sahifasida ular allaqachon bor.
 */
export function useKichikVazifalar(otaId: string, zaxira: Task[] = []): Task[] {
  const { data } = useBarchaSubtasklar()
  return useMemo(
    () => qolTartibi(data ? data.filter((v) => v.parent_id === otaId) : zaxira),
    [data, otaId, zaxira]
  )
}

/**
 * Kichik vazifalar ro'yxati: surib tartiblanadi, oxirida "Kichik
 * vazifa qo'shish". Vazifa qatorida (ochilganda) va vazifa oynasida
 * bir xil ko'rinishda ishlatiladi.
 *
 * `Qator` prop orqali beriladi: `VazifaQatori` bu faylni import
 * qiladi, bu fayl esa uni import qilsa — aylanma bog'liqlik bo'lardi.
 */
export function KichikVazifalar({
  ota,
  royxat,
  Qator,
  oynada = false,
}: {
  ota: Task
  royxat: Task[]
  Qator: (props: { vazifa: Task }) => React.ReactNode
  /** Vazifa oynasi ichida: qo'shish qatori `<form>` ichida turadi */
  oynada?: boolean
}) {
  const t = useT()
  const tartiblash = useVazifalarniTartiblash()
  const { korsat } = useToast()

  function tartibla(yangi: Task[]) {
    const ozgarishlar = tartibOzgarishlari(yangi)
    if (ozgarishlar.length === 0) return
    tartiblash.mutate(ozgarishlar, {
      onError: () => korsat({ matn: t('umumiy.saqlanmadi'), tone: 'xato' }),
    })
  }

  return (
    <div className="space-y-2">
      {royxat.length > 0 && (
        <SurilmaRoyxat elementlar={royxat} onTartib={tartibla} nomi={(v) => v.title}>
          <ul className="space-y-2">
            {royxat.map((s) => (
              <SurilmaElement key={s.id} id={s.id}>
                <Qator vazifa={s} />
              </SurilmaElement>
            ))}
          </ul>
        </SurilmaRoyxat>
      )}
      <InlineQoshish
        papkaId={ota.folder_id}
        bolimId={ota.section_id}
        otaId={ota.id}
        matn={t('kichik.qoshish')}
        ixcham
        formasiz={oynada}
      />
    </div>
  )
}
