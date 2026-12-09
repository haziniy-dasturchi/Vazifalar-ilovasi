'use client'

import { MaslahatKarta } from '@/components/ui/maslahat-karta'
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
import {
  bugungiBajarilganlar,
  iyerarxiya,
  kunTartibi,
  subtasklar,
  vaqtBoyichaSaralash,
} from '@/lib/vazifa-yordam'
import { TartibliVazifalar } from '@/components/vazifa/tartibli-vazifalar'
import { BugunProgress } from '@/components/vazifa/bugun-progress'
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

  // Odam surib qo'ygan tartib ustun, qolganlari — vaqt bo'yicha
  const kechikkan = kunTartibi(
    vaqtBoyichaSaralash(
      otalar.filter(
        (v) => v.status !== 'done' && v.due_date !== null && v.due_date < bugun
      )
    )
  )
  const bugungi = kunTartibi(
    vaqtBoyichaSaralash(
      otalar.filter((v) => v.status !== 'done' && v.due_date === bugun)
    )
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
      {/* Zeigarnik: tugallanmagan qism ko'rinib tursin */}
      {!isPending && !isError && (
        <BugunProgress
          bajarilgan={bajarilgan.length}
          ochiqlar={[...kechikkan, ...bugungi]}
        />
      )}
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
        // Vazifani boshqa vazifa ichiga surish shu hudud ichida ishlaydi
        <div data-surish-hudud="kun">
          {/*
            Vaqt belgilash maslahati — faqat vaqtsiz ish bor bo'lsa. Hamma
            ishning vaqti bo'lsa, maslahat ortiqcha joy egallardi.
          */}
          {vaqtsizSoni > 0 && (
            <MaslahatKarta
              ikonka={AlarmClock}
              sarlavha={t('sahifa.bugun.vaqtSarlavha')}
              matn={t('sahifa.bugun.vaqtMatn')}
              izoh={t('sahifa.bugun.vaqtMuallif')}
              nishon={t('sahifa.bugun.vaqtsiz', { soni: vaqtsizSoni })}
            />
          )}

          {kechikkan.length > 0 && (
            <Guruh
              sarlavha={t('sahifa.bugun.kechikkan')}
              soni={kechikkan.length}
              rang="#dc2626"
              amal={<KechikkanlarniKochirish idlar={kechikkan.map((v) => v.id)} />}
            >
              <div data-konteyner="kechikkan">
                <TartibliVazifalar vazifalar={kechikkan} qator={qator} tur="kun" />
              </div>
            </Guruh>
          )}

          {bugungi.length > 0 && (
            <Guruh sarlavha={t('nav.bugun')} soni={bugungi.length}>
              <div data-konteyner="bugun">
                <TartibliVazifalar vazifalar={bugungi} qator={qator} tur="kun" />
              </div>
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
        </div>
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
