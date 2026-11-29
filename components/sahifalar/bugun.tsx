'use client'

import { AlarmClock, ListChecks } from 'lucide-react'
import { Guruh, Sahifa } from '@/components/app/sahifa'
import { BoshHolat, XatoHolati, Yuklanmoqda } from '@/components/ui/holatlar'
import { VazifaQatori } from '@/components/vazifa/vazifa-qatori'
import { InlineQoshish } from '@/components/vazifa/inline-qoshish'
import { KechikkanlarniKochirish } from '@/components/vazifa/kechikkanlarni-kochirish'
import { useBugungiVazifalar } from '@/lib/queries/vazifalar'
import { usePapkalar } from '@/lib/queries/papkalar'
import { useBolimNomlari } from '@/lib/queries/bolimlar'
import { bugunISO, sarlavhaSana } from '@/lib/sana'
import { BugunTopshiriqXulosasi } from '@/components/topshiriq/hisobot'
import { bugungiBajarilganlar, iyerarxiya, subtasklar, vaqtBoyichaSaralash } from '@/lib/vazifa-yordam'
import { useT } from '@/components/app/til-provayder'

export function BugunKorinishi() {
  const t = useT()
  const { data, isPending, isError, refetch } = useBugungiVazifalar()
  const { data: papkalar } = usePapkalar()
  const bolimNomlari = useBolimNomlari()

  const papkaMap = new Map(papkalar?.map((p) => [p.id, p]))
  const bugun = bugunISO()
  // Pastdagi tezkor qo'shish qaysi papkadan boshlanishini bildiradi —
  // Kiruvchi hali yuklanmagan paytda maydon ko'rsatilmaydi
  const kiruvchi = papkalar?.find((p) => p.is_inbox)

  const { otalar, bolalar } = iyerarxiya(data ?? [])

  const kechikkan = vaqtBoyichaSaralash(
    otalar.filter(
      (v) => v.status !== 'done' && v.due_date !== null && v.due_date < bugun
    )
  )
  const bugungi = vaqtBoyichaSaralash(
    otalar.filter((v) => v.status !== 'done' && v.due_date === bugun)
  )
  const { bajarilgan } = bugungiBajarilganlar(otalar, bugun)
  const vaqtsizSoni = [...kechikkan, ...bugungi].filter((v) => !v.due_time).length

  const hammasiBosh =
    kechikkan.length === 0 && bugungi.length === 0 && bajarilgan.length === 0

  function qator(v: (typeof otalar)[number]) {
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
    <Sahifa sarlavha={t('nav.bugun')} tavsif={sarlavhaSana()}>
      {/* Topshiriqlardan mendan harakat kutayotganlari (bo'lmasa — ko'rinmaydi) */}
      <BugunTopshiriqXulosasi />
      {isPending ? (
        <Yuklanmoqda />
      ) : isError ? (
        <XatoHolati qayta={() => refetch()} />
      ) : hammasiBosh ? (
        // Pastdagi "Vazifa qo'shish" maydoni kartaga yopishib qolmasin
        <div className="mb-4">
          <BoshHolat
            ikonka={ListChecks}
            sarlavha={t('sahifa.bugun.bosh')}
            matn={t('sahifa.bugun.boshMatn')}
          />
        </div>
      ) : (
        <>
          {/*
            Vaqt belgilash maslahati (Jarayonda sahifasidagi karta uslubida).
            Faqat bugun ochiq ish bo'lsa ko'rinadi — vaqtsiz ishlar sonini
            ham ko'rsatib, foydalanuvchini har biriga vaqt qo'yishga undaydi.
          */}
          {kechikkan.length + bugungi.length > 0 && (
            <div className="mb-5 flex items-start gap-4 rounded-2xl bg-brand-soft px-5 py-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-primary">
                <AlarmClock className="size-5 text-white" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-text-strong">
                  {t('sahifa.bugun.vaqtSarlavha')}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-text-muted">
                  {t('sahifa.bugun.vaqtMatn')}
                </p>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="font-medium italic text-text-muted">
                    {t('sahifa.bugun.vaqtMuallif')}
                  </span>
                  {vaqtsizSoni > 0 && (
                    <span className="font-medium text-brand-primary">
                      {t('sahifa.bugun.vaqtsiz', { soni: vaqtsizSoni })}
                    </span>
                  )}
                </p>
              </div>
            </div>
          )}

          {kechikkan.length > 0 && (
            <Guruh
              sarlavha={t('sahifa.bugun.kechikkan')}
              soni={kechikkan.length}
              rang="#dc2626"
              amal={<KechikkanlarniKochirish idlar={kechikkan.map((v) => v.id)} />}
            >
              <ul className="space-y-2">{kechikkan.map(qator)}</ul>
            </Guruh>
          )}

          {bugungi.length > 0 && (
            <Guruh sarlavha={t('nav.bugun')} soni={bugungi.length}>
              <ul className="space-y-2">{bugungi.map(qator)}</ul>
            </Guruh>
          )}

          {bugungi.length === 0 && kechikkan.length === 0 && (
            <div className="mb-4">
              <BoshHolat
                rasm="/illustrations/empty-today-done.svg"
                sarlavha={t('sahifa.bugun.tugadi')}
                matn={t('sahifa.bugun.tugadiMatn')}
              />
            </div>
          )}
        </>
      )}

      {/*
        Todoist uslubidagi tezkor qo'shish — ochiq vazifalar bilan
        "Bugun bajarildi" orasida turadi (ochiq ro'yxat davomidek).
        Bajarilganlar pastda qolishi kerak, aks holda yangi qo'shilgan
        ish bajarilganlar orasiga "tushib qolgandek" ko'rinardi. Sana
        "bugun" bilan oldindan to'ldirilgan, chunki shu sahifaga
        qo'shilgan ish aynan bugunga tegishli bo'lishi kutiladi.
      */}
      {kiruvchi && !isPending && !isError && (
        <InlineQoshish papkaId={kiruvchi.id} defaultDate={bugun} />
      )}

      {!isPending && !isError && bajarilgan.length > 0 && (
        <div className="mt-6">
          <Guruh sarlavha={t('sahifa.bugun.bajarildi')} soni={bajarilgan.length}>
            <ul className="space-y-2">{bajarilgan.map(qator)}</ul>
          </Guruh>
        </div>
      )}
    </Sahifa>
  )
}
