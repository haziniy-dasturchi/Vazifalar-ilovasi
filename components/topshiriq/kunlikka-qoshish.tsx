'use client'

import { useEffect, useState } from 'react'
import { CalendarPlus } from 'lucide-react'
import { Oyna } from '@/components/ui/oyna'
import { SanaTanlagich } from '@/components/ui/sana-tanlagich'
import { Tanlagich } from '@/components/ui/tanlagich'
import { useToast } from '@/components/ui/toast'
import { useT } from '@/components/app/til-provayder'
import { useFaolPapkalar } from '@/lib/queries/papkalar'
import { useBolimlar } from '@/lib/queries/bolimlar'
import { useVazifaYangilash } from '@/lib/queries/vazifalar'
import { useTopshiriqRejalashtirish } from '@/lib/queries/topshiriqlar'
import { bugunISO } from '@/lib/sana'
import type { Topshiriq } from '@/types/vazifalar'

/**
 * Kelgan topshiriqni kunlik ishlarga qo'shish.
 *
 * Topshiriq kelishi bilan Kiruvchi papkada vazifa bo'lib turadi; bu
 * oynada ijrochi qaysi kundan boshlashini (sukut bo'yicha — muddatning
 * boshlanish kuni) va qayerga (papka, loyiha yoki bo'lim) qo'yishini
 * tanlaydi. Saqlangach topshiriq "Rejalashtirildi" bo'ladi.
 */
export function KunlikkaQoshish({ topshiriq, yop }: { topshiriq: Topshiriq; yop: () => void }) {
  const t = useT()
  const { korsat } = useToast()
  const { data: papkalar } = useFaolPapkalar()
  const yangilash = useVazifaYangilash()
  const rejalashtirish = useTopshiriqRejalashtirish()

  const [sana, setSana] = useState<string | null>(
    topshiriq.boshlanish ?? topshiriq.muddat ?? bugunISO()
  )
  const [vaqt, setVaqt] = useState<string | null>(
    topshiriq.boshlanish_vaqt?.slice(0, 5) ??
      (!topshiriq.boshlanish || topshiriq.boshlanish === topshiriq.muddat
        ? (topshiriq.muddat_vaqt?.slice(0, 5) ?? null)
        : null)
  )
  const [papka, setPapka] = useState('')
  const [bolim, setBolim] = useState('')

  const kiruvchi = papkalar?.find((p) => p.is_inbox)
  const papkaQiymati = papka || kiruvchi?.id || ''
  const loyihalarmi = Boolean(papkalar?.find((p) => p.id === papkaQiymati)?.is_projects)
  const { data: bolimlar } = useBolimlar(papkaQiymati || undefined)

  // Papka almashsa — eski bo'lim endi unga tegishli emas
  useEffect(() => {
    setBolim((eski) => (bolimlar?.some((b) => b.id === eski) ? eski : ''))
  }, [bolimlar])

  const loyihaShart = loyihalarmi && !bolim
  const band = yangilash.isPending || rejalashtirish.isPending

  async function saqla() {
    if (!topshiriq.vazifa_id || !papkaQiymati || loyihaShart || band) return
    try {
      await yangilash.mutateAsync({
        id: topshiriq.vazifa_id,
        due_date: sana,
        due_time: sana ? vaqt : null,
        folder_id: papkaQiymati,
        section_id: bolim || null,
      })
      await rejalashtirish.mutateAsync(topshiriq.id)
      korsat({ matn: t('tk.kunlikkaQoshildi'), tone: 'muvaffaqiyat' })
      yop()
    } catch {
      korsat({ matn: t('umumiy.bajarilmadi'), tone: 'xato' })
    }
  }

  return (
    <Oyna sarlavha={t('tk.kunlikka')} yop={yop}>
      <p className="mb-4 line-clamp-2 text-[0.9375rem] font-medium text-text-strong">
        {topshiriq.sarlavha}
      </p>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-text-muted">{t('tk.kunlikkaQachon')}</legend>
        <SanaTanlagich
          sana={sana}
          vaqt={vaqt}
          takrorlanish={null}
          onSanaChange={setSana}
          onVaqtChange={setVaqt}
          onTakrorlanishChange={() => {}}
        />
      </fieldset>

      <fieldset className="mt-5">
        <legend className="mb-2 text-sm font-medium text-text-muted">{t('tk.kunlikkaQayerga')}</legend>
        <Tanlagich
          ariaLabel={t('vazifa.papka')}
          qiymat={papkaQiymati}
          onChange={setPapka}
          variantlar={(papkalar ?? []).map((p) => ({ qiymat: p.id, nom: p.name, rang: p.color }))}
        />
        {(loyihalarmi || (bolimlar && bolimlar.length > 0)) && (
          <div className="mt-2">
            <Tanlagich
              ariaLabel={loyihalarmi ? t('vazifa.loyiha') : t('vazifa.bolim')}
              qiymat={bolim}
              onChange={setBolim}
              variantlar={[
                { qiymat: '', nom: loyihalarmi ? t('vazifa.loyihasiz') : t('vazifa.bolimsiz') },
                ...(bolimlar ?? []).map((b) => ({ qiymat: b.id, nom: b.name })),
              ]}
            />
            {loyihaShart && <p className="mt-2 text-sm text-danger">{t('vazifa.loyihaShart')}</p>}
          </div>
        )}
      </fieldset>

      <button
        type="button"
        onClick={saqla}
        disabled={!papkaQiymati || loyihaShart || band}
        className="mt-6 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-primary px-6 text-[0.9375rem] font-semibold text-white transition hover:bg-brand-primary-hover disabled:opacity-40"
      >
        <CalendarPlus className="size-4" aria-hidden />
        {band ? t('umumiy.kuting') : t('tk.kunlikka')}
      </button>
    </Oyna>
  )
}
