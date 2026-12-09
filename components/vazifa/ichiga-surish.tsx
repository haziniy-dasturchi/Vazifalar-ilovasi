'use client'

import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { CornerDownRight } from 'lucide-react'
import {
  useVazifaYangilash,
  useVazifalarniKunBoyichaTartiblash,
  useVazifalarniTartiblash,
} from '@/lib/queries/vazifalar'
import { kalit } from '@/lib/queries/keys'
import { ichigaQollovchiniOrnat, useIchigaSurish, type Joy } from '@/lib/ichiga-surish'
import { BOLIMSIZ } from '@/components/papka/papka-surish'
import { kunTartibOzgarishlari, tartibOzgarishlari } from '@/lib/tartib'
import { bugunISO } from '@/lib/sana'
import { qolTartibi } from '@/lib/vazifa-yordam'
import { useToast } from '@/components/ui/toast'
import { useT } from '@/components/app/til-provayder'
import type { Task } from '@/types/vazifalar'

/** Keshdagi barcha ro'yxatlardan vazifalar xaritasi */
function vazifalarXaritasi(qc: ReturnType<typeof useQueryClient>): Map<string, Task> {
  const xarita = new Map<string, Task>()
  for (const [, r] of qc.getQueriesData<Task[]>({ queryKey: kalit.vazifalar })) {
    if (Array.isArray(r)) for (const v of r) xarita.set(v.id, v)
  }
  return xarita
}

function bolalarXaritasi(xarita: Map<string, Task>): Map<string, string[]> {
  const b = new Map<string, string[]>()
  for (const v of xarita.values()) {
    if (!v.parent_id) continue
    b.set(v.parent_id, [...(b.get(v.parent_id) ?? []), v.id])
  }
  return b
}

/**
 * Papka sahifasida surib joylashni saqlaydi (mexanizm —
 * `lib/ichiga-surish.ts`). Ilova karkasida BIR MARTA joylashadi.
 * Surish paytida, vazifa boshqa vazifa ichiga tushadigan bo'lsa,
 * pastda kichik yorliq ko'rsatadi.
 */
export function IchigaSurish() {
  const t = useT()
  const qc = useQueryClient()
  const yangilash = useVazifaYangilash()
  const tartiblash = useVazifalarniTartiblash()
  const kunTartibi = useVazifalarniKunBoyichaTartiblash()
  const { korsat } = useToast()
  const { joy } = useIchigaSurish()

  // Mutatsiya obyektlari har chizishda yangilanadi — ref orqali
  const ref = useRef({ yangilash, tartiblash, kunTartibi, korsat, t })
  ref.current = { yangilash, tartiblash, kunTartibi, korsat, t }

  useEffect(() => {
    function balandlik(id: string): number {
      const bolalar = bolalarXaritasi(vazifalarXaritasi(qc))
      const h = (vid: string, d: number): number =>
        d > 10 ? d : Math.max(0, ...(bolalar.get(vid) ?? []).map((b) => 1 + h(b, d + 1)))
      return h(id, 0)
    }

    function qolla(id: string, j: Joy) {
      const { yangilash, tartiblash, kunTartibi, korsat, t } = ref.current
      const xarita = vazifalarXaritasi(qc)
      const vazifa = xarita.get(id)
      if (!vazifa) return
      const xato = () => korsat({ matn: t('umumiy.saqlanmadi'), tone: 'xato' })

      const ota = j.otaId ? xarita.get(j.otaId) : undefined
      if (j.otaId && !ota) return
      // Ota zanjirida surilayotgan vazifaning o'zi bo'lmasin (aylana)
      for (let z = ota; z; z = z.parent_id ? xarita.get(z.parent_id) : undefined) {
        if (z.id === id) return
      }

      // Bugun sahifasida asosiy darajadagi joy — kun tartibi bilan
      if (j.tur === 'kun' && !ota) {
        // "Bugun" guruhiga tashlangan kechikkan (yoki sanasiz) vazifa —
        // bugunga ko'chadi, Todoist'dagidek
        const bugun = bugunISO()
        const sana =
          !vazifa.due_date || (j.konteyner === 'bugun' && vazifa.due_date !== bugun)
            ? { due_date: bugun }
            : {}
        if (vazifa.parent_id || 'due_date' in sana) {
          yangilash.mutate(
            {
              id,
              mijozVaqti: new Date().toISOString(),
              ...(vazifa.parent_id ? { parent_id: null } : {}),
              ...sana,
            },
            { onError: xato }
          )
          if (vazifa.parent_id) {
            korsat({ matn: t('surish.tashqarigaQoyildi'), tone: 'muvaffaqiyat' })
          }
        }
        const ildizlar = j.ildizlar
          .filter((v) => v !== id)
          .map((v) => xarita.get(v))
          .filter((v): v is Task => Boolean(v))
        const orin = j.oldingiId ? ildizlar.findIndex((v) => v.id === j.oldingiId) + 1 : 0
        const yangi = [...ildizlar.slice(0, orin), vazifa, ...ildizlar.slice(orin)]
        const ozg = kunTartibOzgarishlari(yangi, id)
        if (ozg.length > 0) kunTartibi.mutate(ozg, { onError: xato })
        return
      }

      const bolimId = j.konteyner === BOLIMSIZ ? null : j.konteyner
      const yangiOta = ota?.id ?? null
      const yangiBolim = ota ? ota.section_id : bolimId

      // Yangi qardoshlar (o'zi chiqarilgan), joriy tartibda
      const qardoshlar = qolTartibi(
        [...xarita.values()].filter(
          (v) =>
            v.id !== id &&
            !v.deleted_at &&
            (yangiOta
              ? v.parent_id === yangiOta
              : v.parent_id === null &&
                v.folder_id === vazifa.folder_id &&
                (v.section_id ?? null) === yangiBolim)
        )
      )
      const orin = j.oldingiId ? qardoshlar.findIndex((v) => v.id === j.oldingiId) + 1 : 0
      const tartib = [...qardoshlar.slice(0, orin), vazifa, ...qardoshlar.slice(orin)]

      const joyOzgardi =
        (vazifa.parent_id ?? null) !== yangiOta ||
        (!yangiOta && (vazifa.section_id ?? null) !== yangiBolim)

      if (joyOzgardi) {
        yangilash.mutate(
          {
            id,
            mijozVaqti: new Date().toISOString(),
            parent_id: yangiOta,
            ...(ota
              ? { folder_id: ota.folder_id, section_id: ota.section_id }
              : { section_id: yangiBolim }),
            sort_order: orin,
          },
          { onError: xato }
        )
        const qolgan = tartibOzgarishlari(tartib).filter((o) => o.id !== id)
        if (qolgan.length > 0) tartiblash.mutate(qolgan, { onError: xato })
        if (ota) korsat({ matn: t('surish.ichigaQoyildi', { nom: ota.title }), tone: 'muvaffaqiyat' })
        else if (vazifa.parent_id) korsat({ matn: t('surish.tashqarigaQoyildi'), tone: 'muvaffaqiyat' })
        return
      }

      const ozgarishlar = tartibOzgarishlari(tartib)
      if (ozgarishlar.length > 0) tartiblash.mutate(ozgarishlar, { onError: xato })
    }

    ichigaQollovchiniOrnat({ qolla, balandlik })
    return () => ichigaQollovchiniOrnat(null)
  }, [qc])

  if (!joy?.otaId) return null

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 md:bottom-8"
    >
      <span className="flex max-w-full items-center gap-2 rounded-full bg-text-strong px-4 py-2 text-sm font-medium text-surface shadow-float">
        <CornerDownRight className="size-4 shrink-0" aria-hidden />
        <span className="truncate">{t('surish.ichiga', { nom: joy.otaNom })}</span>
      </span>
    </div>
  )
}
