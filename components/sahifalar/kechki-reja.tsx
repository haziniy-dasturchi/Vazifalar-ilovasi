'use client'

import { useEffect, useState } from 'react'
import { addDays } from 'date-fns'
import { Moon } from 'lucide-react'
import { Sahifa } from '@/components/app/sahifa'
import { BoshHolat, XatoHolati, Yuklanmoqda } from '@/components/ui/holatlar'
import { Tanlagich } from '@/components/ui/tanlagich'
import { OsuvchiMaydon } from '@/components/ui/osuvchi-maydon'
import { MuhimlikTanlagich } from '@/components/vazifa/muhimlik-tanlagich'
import { yangiId } from '@/lib/id'
import { useT } from '@/components/app/til-provayder'
import { useToast } from '@/components/ui/toast'
import { VazifaQatori } from '@/components/vazifa/vazifa-qatori'
import { useErtangiVazifalar, useVazifaYaratish } from '@/lib/queries/vazifalar'
import { useFaolPapkalar } from '@/lib/queries/papkalar'
import { useBolimNomlari, useBolimlar } from '@/lib/queries/bolimlar'
import { isoGa, toliqSana } from '@/lib/sana'
import { iyerarxiya, kunTartibi, subtasklar, vaqtBoyichaSaralash } from '@/lib/vazifa-yordam'
import { TartibliVazifalar } from '@/components/vazifa/tartibli-vazifalar'
import type { Folder, Task, TaskPriority } from '@/types/vazifalar'

const IQTIBOS =
  'Musulmon odam ertaga nima bo‘lishini bilmaydi, ammo ertaga nima qilishini bilishi kerak.'
const IQTIBOS_MUALLIFI = 'Doniyor Nasriddinov'

export function KechkiRejaKorinishi() {
  const t = useT()
  const ertaga = isoGa(addDays(new Date(), 1))

  const { data, isPending, isError, refetch } = useErtangiVazifalar()
  const { data: papkalar } = useFaolPapkalar()
  const bolimNomlari = useBolimNomlari()
  const papkaMap = new Map(papkalar?.map((p) => [p.id, p]))

  const { otalar, bolalar } = iyerarxiya(data ?? [])
  // Odam surib qo'ygan tartib ustun, qolganlari — vaqt bo'yicha
  const tartiblangan = kunTartibi(vaqtBoyichaSaralash(otalar))

  function qator(v: Task) {
    const papka = papkaMap.get(v.folder_id)
    return (
      <VazifaQatori
        key={v.id}
        vazifa={v}
        subtasklar={subtasklar(bolalar, v.id)}
        papkaNomi={papka?.name}
        papkaRangi={papka?.color}
        bolimNomi={v.section_id ? bolimNomlari.get(v.section_id) : undefined}
      />
    )
  }

  return (
    <Sahifa
      sarlavha={t('sahifa.kechki.sarlavha')}
      tavsif={`Ertaga uchun — ${toliqSana(ertaga)}`}
      belgi={
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft">
          <Moon className="size-5 text-brand-onsoft" aria-hidden />
        </span>
      }
    >
      <IqtibosKartasi />

      <ErtangaQoshish papkalar={papkalar} ertaga={ertaga} />

      <div className="mt-7">
        {isPending ? (
          <Yuklanmoqda />
        ) : isError ? (
          <XatoHolati qayta={() => refetch()} />
        ) : tartiblangan.length === 0 ? (
          <BoshHolat
            ikonka={Moon}
            sarlavha={t('sahifa.kechki.bosh')}
            matn={t('sahifa.kechki.boshMatn')}
          />
        ) : (
          <TartibliVazifalar vazifalar={tartiblangan} qator={qator} tur="kun" />
        )}
      </div>
    </Sahifa>
  )
}

function IqtibosKartasi() {
  return (
    <div className="mb-6 rounded-2xl bg-brand-primary px-5 py-5 text-white shadow-card">
      <p className="text-base leading-relaxed font-medium italic">
        “{IQTIBOS}”
      </p>
      <p className="mt-3 text-sm text-white/70">— {IQTIBOS_MUALLIFI}</p>
    </div>
  )
}

function ErtangaQoshish({
  papkalar,
  ertaga,
}: {
  papkalar?: Folder[]
  ertaga: string
}) {
  const kiruvchi = papkalar?.find((p) => p.is_inbox)
  const t = useT()
  const [sarlavha, setSarlavha] = useState('')
  const [vaqt, setVaqt] = useState('')
  const [muhimlik, setMuhimlik] = useState<TaskPriority>(4)
  const [tanlanganPapka, setTanlanganPapka] = useState('')
  const yaratish = useVazifaYaratish()
  const { korsat } = useToast()

  const [tanlanganBolim, setTanlanganBolim] = useState('')

  const papkaQiymati = tanlanganPapka || kiruvchi?.id || ''
  // Tanlangan papkaning bo'limlari (Loyihalar papkasida — loyihalar)
  const { data: bolimlar } = useBolimlar(papkaQiymati || undefined)
  const tanlanganPapkaLoyihalarmi = Boolean(
    papkalar?.find((p) => p.id === papkaQiymati)?.is_projects
  )
  // Loyihalar papkasida vazifa albatta biror loyihaga tegishli bo'lishi kerak
  const loyihaTanlanmagan = tanlanganPapkaLoyihalarmi && !tanlanganBolim
  const toliq =
    sarlavha.trim().length > 0 && papkaQiymati.length > 0 && !loyihaTanlanmagan

  // Papka almashsa, eski bo'lim boshqa papkaga tegishli bo'lib qoladi
  useEffect(() => {
    if (!bolimlar) return
    setTanlanganBolim((eski) =>
      bolimlar.some((b) => b.id === eski) ? eski : ''
    )
  }, [bolimlar])

  async function qoshish(e?: React.FormEvent) {
    e?.preventDefault()
    if (!toliq || yaratish.isPending) return

    const yuboriladigan = {
      id: yangiId(),
      folder_id: papkaQiymati,
      section_id: tanlanganBolim || null,
      title: sarlavha.trim(),
      due_date: ertaga,
      due_time: vaqt || null,
      priority: muhimlik,
    }
    // Maydonlar darhol bo'shaydi — ketma-ket qo'shish uzilmasin
    setSarlavha('')
    setVaqt('')
    setMuhimlik(4)

    try {
      await yaratish.mutateAsync(yuboriladigan)
    } catch {
      korsat({ matn: t('umumiy.bajarilmadi'), tone: 'xato' })
    }
  }

  return (
    <form
      onSubmit={qoshish}
      className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-card"
    >
      <OsuvchiMaydon
        qiymat={sarlavha}
        onChange={setSarlavha}
        onEnter={() => qoshish()}
        placeholder={t('kechki.nimaQilasiz')}
        ariaLabel={t('kechki.nimaQilasiz')}
        maxLength={500}
        engKattaBalandlik={160}
        className="min-h-touch bg-transparent text-base leading-relaxed text-text-strong outline-none placeholder:text-text-faint"
      />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="min-w-40 flex-1">
          <Tanlagich
            ariaLabel={t('vazifa.papka')}
            qiymat={papkaQiymati}
            onChange={setTanlanganPapka}
            variantlar={(papkalar ?? []).map((p) => ({
              qiymat: p.id,
              nom: p.name,
              rang: p.color,
            }))}
          />
        </div>

        {/*
          Loyihalar papkasida tanlagich HAR DOIM ko'rinadi (loyiha hali
          yo'q bo'lsa ham) — aks holda "nega qo'shilmayapti" tushunarsiz.
        */}
        {(tanlanganPapkaLoyihalarmi || (bolimlar && bolimlar.length > 0)) && (
          <div className="min-w-40 flex-1">
            <Tanlagich
              ariaLabel={
                tanlanganPapkaLoyihalarmi ? t('vazifa.loyiha') : t('vazifa.bolim')
              }
              qiymat={tanlanganBolim}
              onChange={setTanlanganBolim}
              variantlar={[
                {
                  qiymat: '',
                  nom: tanlanganPapkaLoyihalarmi
                    ? t('vazifa.loyihasiz')
                    : t('vazifa.bolimsiz'),
                },
                ...(bolimlar ?? []).map((b) => ({ qiymat: b.id, nom: b.name })),
              ]}
            />
          </div>
        )}

        <input
          type="time"
          value={vaqt}
          onChange={(e) => setVaqt(e.target.value)}
          aria-label={t('sana.vaqtQoshish')}
          className="min-h-touch rounded-xl border border-border-control bg-surface px-3 text-sm text-text-strong outline-none focus:border-brand-onsoft"
        />

        <MuhimlikTanlagich qiymat={muhimlik} onChange={setMuhimlik} ixcham />

        <button
          type="submit"
          disabled={!toliq || yaratish.isPending}
          title={loyihaTanlanmagan ? t('vazifa.loyihaShart') : undefined}
          className="min-h-touch rounded-xl bg-brand-primary px-5 text-sm font-semibold text-white transition hover:bg-brand-primary-hover disabled:opacity-40"
        >
          {yaratish.isPending ? '…' : t('umumiy.qoshish')}
        </button>
      </div>

      {loyihaTanlanmagan && (
        <p className="mt-2 px-1 text-sm text-danger">{t('vazifa.loyihaShart')}</p>
      )}
    </form>
  )
}
