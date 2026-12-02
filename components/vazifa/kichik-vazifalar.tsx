'use client'

import { useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useBarchaSubtasklar, useVazifalarniTartiblash } from '@/lib/queries/vazifalar'
import { kalit } from '@/lib/queries/keys'
import { SurilmaElement, SurilmaRoyxat } from '@/components/ui/surilma'
import { InlineQoshish } from '@/components/vazifa/inline-qoshish'
import { useToast } from '@/components/ui/toast'
import { useT } from '@/components/app/til-provayder'
import { tartibOzgarishlari } from '@/lib/tartib'
import { qolTartibi } from '@/lib/vazifa-yordam'
import type { Task } from '@/types/vazifalar'

/**
 * Ichma-ich chegara: asosiy vazifa (0) + 4 daraja kichik vazifa.
 * Bazadagi `tg_tasks_hierarchy` ham aynan shuni tekshiradi.
 */
export const ENG_CHUQUR = 4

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
 * Vazifa qaysi darajada (asosiy vazifa = 0). Ota zanjiri umumiy kichik
 * vazifalar keshidan topiladi — asosiy vazifa unda yo'q, shu yerda
 * zanjir tugaydi.
 */
export function useVazifaChuqurligi(vazifa: Pick<Task, 'parent_id'> | undefined): number {
  const { data } = useBarchaSubtasklar()
  return useMemo(() => {
    if (!vazifa?.parent_id) return 0
    const xarita = new Map((data ?? []).map((v) => [v.id, v]))
    let chuqurlik = 0
    let ota: string | null = vazifa.parent_id
    while (ota && chuqurlik < 10) {
      chuqurlik += 1
      ota = xarita.get(ota)?.parent_id ?? null
    }
    return chuqurlik
  }, [data, vazifa?.parent_id])
}

/** Barcha darajadagi avlodlar ichida bajarilmagani bormi (bajarishda birga yopiladi) */
export function useOchiqAvlodBormi(id: string): boolean {
  const { data } = useBarchaSubtasklar()
  return useMemo(() => {
    const bolalari = new Map<string, Task[]>()
    for (const v of data ?? []) {
      if (!v.parent_id) continue
      const r = bolalari.get(v.parent_id)
      if (r) r.push(v)
      else bolalari.set(v.parent_id, [v])
    }
    const navbat = [...(bolalari.get(id) ?? [])]
    while (navbat.length > 0) {
      const v = navbat.pop()!
      if (v.status !== 'done') return true
      navbat.push(...(bolalari.get(v.id) ?? []))
    }
    return false
  }, [data, id])
}

/**
 * Ota-vazifa (kichik vazifa oynasida "qaysi vazifaning qismi" ko'rsatish
 * uchun). Har qanday ro'yxat keshidan qidiriladi — oyna ochilgan paytdagi
 * holat yetarli.
 */
export function useOtaVazifa(otaId: string | null | undefined): Task | undefined {
  const qc = useQueryClient()
  if (!otaId) return undefined
  for (const [, royxat] of qc.getQueriesData<Task[]>({ queryKey: kalit.vazifalar })) {
    if (!Array.isArray(royxat)) continue
    const topilgan = royxat.find((v) => v.id === otaId)
    if (topilgan) return topilgan
  }
  return undefined
}

/**
 * Kichik vazifalar ro'yxati: surib tartiblanadi. Ixcham (Todoist'dagidek):
 * kartalar emas, ingichka qatorlar — ichma-ich bo'lganda ham tor joyda
 * o'qiladi. Vazifa qatorida (ochilganda) va vazifa oynasida ishlatiladi.
 *
 * `Qator` prop orqali beriladi: `VazifaQatori` bu faylni import
 * qiladi, bu fayl esa uni import qilsa — aylanma bog'liqlik bo'lardi.
 */
export function KichikVazifalar({
  ota,
  royxat,
  Qator,
  chuqurlik,
  qoshish = true,
  oynada = false,
}: {
  ota: Task
  royxat: Task[]
  Qator: (props: { vazifa: Task; chuqurlik?: number }) => React.ReactNode
  /** Ro'yxatdagi qatorlar darajasi (1 = birinchi daraja kichik vazifa) */
  chuqurlik: number
  /** Oxirida "Kichik vazifa qo'shish" bo'lsinmi */
  qoshish?: boolean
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
    <div>
      {royxat.length > 0 && (
        <SurilmaRoyxat elementlar={royxat} onTartib={tartibla} nomi={(v) => v.title}>
          <ul className="divide-y divide-border-subtle">
            {royxat.map((s) => (
              <SurilmaElement key={s.id} id={s.id}>
                <Qator vazifa={s} chuqurlik={chuqurlik} />
              </SurilmaElement>
            ))}
          </ul>
        </SurilmaRoyxat>
      )}
      {qoshish && (
        <InlineQoshish
          papkaId={ota.folder_id}
          bolimId={ota.section_id}
          otaId={ota.id}
          matn={t('kichik.qoshish')}
          ixcham
          formasiz={oynada}
        />
      )}
    </div>
  )
}
