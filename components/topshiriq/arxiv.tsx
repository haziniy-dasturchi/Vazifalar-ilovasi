'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArchiveRestore, Inbox, Send, Trash2 } from 'lucide-react'
import { useT } from '@/components/app/til-provayder'
import { useFoydalanuvchi } from '@/components/app/foydalanuvchi'
import { Tasdiq } from '@/components/ui/tasdiq'
import { useToast } from '@/components/ui/toast'
import {
  useOnlaynmi,
  useTopshiriqArxivi,
  useTopshiriqTafsilotlari,
  useTopshiriqlarniButunlayOchirish,
  useTopshiriqlarniQaytarish,
} from '@/lib/queries/topshiriqlar'
import { topshiriqYoli } from '@/components/topshiriq/karta'
import type { Topshiriq } from '@/types/vazifalar'

/**
 * Arxivdagi topshiriqlar: ro'yxatdan o'chirilgan, lekin hisobotda
 * turgan ishlar. Bu yerdan ro'yxatga qaytariladi yoki butunlay
 * o'chiriladi — shundan keyin topshiriq odamga hech qayerda ko'rinmaydi.
 */
export function TopshiriqArxivi() {
  const t = useT()
  const { id: menId } = useFoydalanuvchi()
  const { korsat } = useToast()
  const onlayn = useOnlaynmi()
  const arxiv = useTopshiriqArxivi()
  const { data: tafsilotRoyxati } = useTopshiriqTafsilotlari()
  const qaytarish = useTopshiriqlarniQaytarish()
  const butunlay = useTopshiriqlarniButunlayOchirish()
  const [ochiriladigan, setOchiriladigan] = useState<Topshiriq[] | null>(null)

  const ismlar = useMemo(
    () =>
      new Map(
        (Array.isArray(tafsilotRoyxati) ? tafsilotRoyxati : []).map((x) => [x.topshiriq_id, x.qarshi_ism])
      ),
    [tafsilotRoyxati]
  )

  if (arxiv.data.length === 0) return null

  async function qaytar(x: Topshiriq) {
    try {
      await qaytarish.mutateAsync([x.id])
      korsat({ matn: t('tk.arxiv.qaytarildi'), tone: 'muvaffaqiyat' })
    } catch {
      korsat({ matn: t('umumiy.bajarilmadi'), tone: 'xato' })
    }
  }

  const tugma =
    'relative z-10 flex size-11 min-h-0 shrink-0 items-center justify-center rounded-xl text-text-muted transition disabled:opacity-40'

  return (
    <section className="mt-6">
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <h2 className="text-sm font-semibold text-text-faint">
          {t('tk.arxiv.sarlavha')} · {arxiv.data.length}
        </h2>
        {arxiv.data.length > 1 && (
          <button
            type="button"
            onClick={() => setOchiriladigan(arxiv.data)}
            disabled={!onlayn}
            className="min-h-0 rounded-lg px-2 py-1 text-sm font-medium text-danger transition hover:bg-danger-soft disabled:opacity-40"
          >
            {t('tk.arxiv.hammasiniOchirish')}
          </button>
        )}
      </div>
      <p className="mb-3 px-1 text-sm text-text-muted">{t('tk.arxiv.izoh')}</p>

      <ul className="overflow-hidden rounded-2xl bg-surface shadow-card">
        {arxiv.data.map((x) => {
          const men = x.yuboruvchi_id === menId
          const kim = ismlar.get(x.id) ?? (men ? x.qabul_qiluvchi_email : '…')
          return (
            <li
              key={x.id}
              className="relative flex items-center gap-3 border-b border-border-subtle px-4 py-3 transition last:border-0 hover:bg-surface-muted"
            >
              <Link href={topshiriqYoli(x.id)} className="absolute inset-0" aria-label={x.sarlavha} />
              {men ? (
                <Send className="size-5 shrink-0 text-text-faint" aria-label={t('topshiriq.yuborilgan')} />
              ) : (
                <Inbox className="size-5 shrink-0 text-text-faint" aria-label={t('topshiriq.kelgan')} />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base text-text-strong">{x.sarlavha}</span>
                <span className="block truncate text-xs text-text-muted">
                  {men ? t('tk.ijrochi') : t('tk.topshiriqBerdi')}: {kim}
                </span>
              </span>
              <button
                type="button"
                onClick={() => qaytar(x)}
                disabled={!onlayn || qaytarish.isPending}
                aria-label={t('sahifa.arxiv.qaytarish')}
                title={t('sahifa.arxiv.qaytarish')}
                className={`${tugma} hover:bg-brand-soft hover:text-brand-onsoft`}
              >
                <ArchiveRestore className="size-5" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => setOchiriladigan([x])}
                disabled={!onlayn}
                aria-label={t('tk.arxiv.butunlay')}
                title={t('tk.arxiv.butunlay')}
                className={`${tugma} hover:bg-danger-soft hover:text-danger`}
              >
                <Trash2 className="size-5" aria-hidden />
              </button>
            </li>
          )
        })}
      </ul>

      {ochiriladigan && (
        <Tasdiq
          sarlavha={t('tk.arxiv.butunlay')}
          matn={
            ochiriladigan.length === 1
              ? t('tk.arxiv.butunlayIzoh', { nom: ochiriladigan[0].sarlavha })
              : t('tk.arxiv.hammasiIzoh', { son: ochiriladigan.length })
          }
          tugmaMatni={t('tk.arxiv.butunlayTugma')}
          tasdiqla={async () => {
            try {
              await butunlay.mutateAsync(ochiriladigan.map((x) => x.id))
              setOchiriladigan(null)
              korsat({ matn: t('tk.ochirildi'), tone: 'muvaffaqiyat' })
            } catch {
              korsat({ matn: t('umumiy.bajarilmadi'), tone: 'xato' })
            }
          }}
          yop={() => setOchiriladigan(null)}
          bajarilmoqda={butunlay.isPending}
        />
      )}
    </section>
  )
}
