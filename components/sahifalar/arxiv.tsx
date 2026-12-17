'use client'

import { useState } from 'react'
import { Archive, ArchiveRestore, Trash2 } from 'lucide-react'
import { Sahifa } from '@/components/app/sahifa'
import { BoshHolat, Yuklanmoqda } from '@/components/ui/holatlar'
import { Tasdiq } from '@/components/ui/tasdiq'
import { useToast } from '@/components/ui/toast'
import { usePapkaOchirish, usePapkaYangilash, usePapkalar } from '@/lib/queries/papkalar'
import { papkaIkonkasi } from '@/lib/papka-stillari'
import type { Folder } from '@/types/vazifalar'
import { useT } from '@/components/app/til-provayder'
import { TopshiriqArxivi } from '@/components/topshiriq/arxiv'
import { useTopshiriqArxivi } from '@/lib/queries/topshiriqlar'

export function ArxivKorinishi() {
  const t = useT()
  const { data, isPending } = usePapkalar()
  const yangilash = usePapkaYangilash()
  const ochirish = usePapkaOchirish()
  const { korsat } = useToast()
  const [ochiriladigan, setOchiriladigan] = useState<Folder | null>(null)
  const topshiriqArxivi = useTopshiriqArxivi()

  const arxiv = data?.filter((p) => p.is_archived) ?? []

  async function qaytar(papka: Folder) {
    try {
      await yangilash.mutateAsync({ id: papka.id, is_archived: false })
      korsat({ matn: t('sahifa.arxiv.qaytarildi'), tone: 'muvaffaqiyat' })
    } catch {
      korsat({ matn: t('sahifa.arxiv.qaytarilmadi'), tone: 'xato' })
    }
  }

  return (
    <Sahifa
      sarlavha={t('sahifa.arxiv.sarlavha')}
      tavsif={t('sahifa.arxiv.tavsif')}
    >
      {arxiv.length > 0 && topshiriqArxivi.data.length > 0 && (
        <h2 className="mb-2 px-1 text-sm font-semibold text-text-faint">{t('tk.arxiv.papkalar')}</h2>
      )}
      {isPending ? (
        <Yuklanmoqda qator={2} />
      ) : arxiv.length === 0 && topshiriqArxivi.data.length === 0 ? (
        <BoshHolat
          ikonka={Archive}
          sarlavha={t('sahifa.arxiv.bosh')}
          matn={t('sahifa.arxiv.boshMatn')}
        />
      ) : arxiv.length === 0 ? null : (
        <ul className="overflow-hidden rounded-2xl bg-surface shadow-card">
          {arxiv.map((papka) => {
            const Ikonka = papkaIkonkasi(papka.icon)
            return (
              <li
                key={papka.id}
                className="flex items-center gap-3 border-b border-border-subtle px-4 py-3 last:border-0"
              >
                <Ikonka
                  className="size-5 shrink-0"
                  style={{ color: papka.color }}
                  aria-hidden
                />
                <span className="flex-1 truncate text-base text-text-strong">
                  {papka.name}
                </span>

                <button
                  type="button"
                  onClick={() => qaytar(papka)}
                  aria-label={t('sahifa.arxiv.qaytarish')}
                  className="flex size-11 min-h-0 items-center justify-center rounded-xl text-text-muted transition hover:bg-surface-muted hover:text-brand-onsoft"
                >
                  <ArchiveRestore className="size-5" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => setOchiriladigan(papka)}
                  aria-label={t('umumiy.ochirish')}
                  className="flex size-11 min-h-0 items-center justify-center rounded-xl text-text-muted transition hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 className="size-5" aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      )}


      <TopshiriqArxivi />

      {ochiriladigan && (
        <Tasdiq
          sarlavha={t('papka.ochirishSarlavha')}
          matn={`"${ochiriladigan.name}" papkasi va undagi barcha vazifalar butunlay o‘chadi. Buni qaytarib bo‘lmaydi.`}
          tasdiqla={async () => {
            try {
              await ochirish.mutateAsync(ochiriladigan.id)
              setOchiriladigan(null)
              korsat({ matn: t('papka.ochirildi'), tone: 'muvaffaqiyat' })
            } catch {
              korsat({
                matn: t('vazifa.ochirilmadi'),
                tone: 'xato',
              })
            }
          }}
          yop={() => setOchiriladigan(null)}
          bajarilmoqda={ochirish.isPending}
        />
      )}
    </Sahifa>
  )
}
