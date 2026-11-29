import type { LucideIcon } from 'lucide-react'

/**
 * Sahifa tepasidagi kichik maslahat ("vaqt qo'ying", "bitta ishni
 * boshlang").
 *
 * Ataylab ixcham: sarlavha + bitta qisqa qator. Oldingi kartalar to'q
 * ikonka bloki va 3-4 qatorli matn bilan telefonda ekranning chorak
 * qismini egallab, vazifalarni pastga surib yuborardi — maslahat asosiy
 * mazmundan ko'zga ko'proq tashlanardi.
 *
 * Nishon sarlavha YONIDA turadi, o'ng ustunda emas: 360px ekranda
 * alohida ustun matnni torayib 4-5 qatorga cho'zardi.
 */
export function MaslahatKarta({
  ikonka: Ikonka,
  sarlavha,
  matn,
  izoh,
  nishon,
}: {
  ikonka: LucideIcon
  sarlavha: string
  matn: string
  /** Matn oxiriga xira qo'shimcha (masalan, iqtibos muallifi) */
  izoh?: string
  /** Sarlavha yonidagi kichik belgi (masalan, "6 tasi vaqtsiz") */
  nishon?: string
}) {
  return (
    <div className="mb-4 flex items-start gap-3 rounded-xl border border-brand-soft bg-brand-soft/60 px-3.5 py-2.5 md:px-4 md:py-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface text-brand-onsoft md:size-9">
        <Ikonka className="size-4 md:size-[18px]" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-sm font-semibold text-text-strong md:text-[15px]">{sarlavha}</span>
          {nishon && (
            <span className="rounded-full bg-surface px-2 py-px text-[11px] font-semibold md:text-xs whitespace-nowrap text-brand-onsoft">
              {nishon}
            </span>
          )}
        </p>
        <p className="mt-0.5 text-xs leading-snug text-text-muted md:text-sm">
          {matn}
          {izoh && <span className="ml-1 whitespace-nowrap italic text-text-faint">{izoh}</span>}
        </p>
      </div>
    </div>
  )
}
