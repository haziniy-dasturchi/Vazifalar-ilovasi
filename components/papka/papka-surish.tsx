'use client'

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  DndContext,
  MeasuringStrategy,
  closestCenter,
  pointerWithin,
  useDroppable,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import {
  SurilmaElement,
  surishBoshlandi,
  surishTugadi,
  useSurishSensorlari,
} from '@/components/ui/surilma'
import { useT } from '@/components/app/til-provayder'
import { kochir } from '@/lib/tartib'
import {
  ichigaBoshla,
  ichigaRejimdami,
  ichigaTugat,
  muzlatilganTartib,
  useIchigaSurish,
} from '@/lib/ichiga-surish'
import type { Task } from '@/types/vazifalar'

/**
 * Papka sahifasidagi BITTA umumiy surish maydoni.
 *
 * Nega bitta: vazifani bir bo'limdan boshqasiga (yoki bo'limsizdan
 * bo'limga) sudrab o'tkazish uchun barcha ro'yxatlar bir DndContext
 * ichida bo'lishi shart — alohida kontekstlar bir-birini "ko'rmaydi".
 * Bo'limlar (loyihalar) ham shu yerda tartiblanadi; tur (`data.tur`)
 * bo'yicha ajratiladi: vazifa faqat vazifa/ro'yxatga, bo'lim faqat
 * bo'limga tushadi.
 *
 * Kichik vazifalar o'z ichki kontekstida qoladi (ota ichida tartiblanadi).
 */

/** Bo'limga tegishli bo'lmagan vazifalar ro'yxati kaliti */
export const BOLIMSIZ = 'bolimsiz'

const BOLIM_OLDI = 'bolim:'
const ROYXAT_OLDI = 'royxat:'

export const bolimSurishId = (bolimId: string) => `${BOLIM_OLDI}${bolimId}`

type Joylashuv = Record<string, string[]>

type Kontekst = {
  /** Ro'yxat — surish paytida jonli (ko'chirilgan holatda) */
  royxat: (konteyner: string) => Task[]
  /** Hozir vazifa surilmoqdami (bo'sh ro'yxatlarni ko'rsatish uchun) */
  vazifaSurilmoqda: boolean
  bolimsizgaRuxsat: boolean
}

const PapkaSurishKonteksti = createContext<Kontekst | null>(null)

function usePapkaSurish(): Kontekst {
  const k = useContext(PapkaSurishKonteksti)
  if (!k) throw new Error('PapkaSurish ichida ishlatilishi kerak')
  return k
}

function topKonteyner(j: Joylashuv, id: UniqueIdentifier): string | undefined {
  return Object.keys(j).find((k) => j[k].includes(String(id)))
}

/**
 * Vazifa surilganda: avval ko'rsatkich ostidagi VAZIFA, bo'lmasa
 * ostidagi RO'YXAT (bo'sh yoki yig'ilgan bo'lim ham qabul qiladi).
 * Bo'lim surilganda — faqat bo'limlar orasidan eng yaqini.
 */
const toqnashuv: CollisionDetection = (args) => {
  const tur = args.active.data.current?.tur
  if (tur === 'bolim') {
    return closestCenter({
      ...args,
      droppableContainers: args.droppableContainers.filter((c) => c.data.current?.tur === 'bolim'),
    })
  }
  const vazifalar = args.droppableContainers.filter((c) => c.data.current?.tur === 'vazifa')
  const royxatlar = args.droppableContainers.filter((c) => c.data.current?.tur === 'royxat')

  const ostidagiVazifa = pointerWithin({ ...args, droppableContainers: vazifalar })
  if (ostidagiVazifa.length > 0) return ostidagiVazifa
  const ostidagiRoyxat = pointerWithin({ ...args, droppableContainers: royxatlar })
  if (ostidagiRoyxat.length > 0) {
    // Ro'yxat ichida — uning eng yaqin vazifasiga (bo'lsa), aks holda ro'yxatning o'ziga
    const konteyner = ostidagiRoyxat[0].data?.droppableContainer?.data.current?.konteyner
    const ichidagi = vazifalar.filter((c) => c.data.current?.konteyner === konteyner)
    if (ichidagi.length > 0) return closestCenter({ ...args, droppableContainers: ichidagi })
    return ostidagiRoyxat
  }
  // Klaviatura bilan (ko'rsatkich yo'q) — eng yaqin vazifa
  return closestCenter({ ...args, droppableContainers: vazifalar })
}

export function PapkaSurish({
  royxatlar,
  bolimGuruhlari,
  bolimNomlari,
  bolimsizgaRuxsat,
  onVazifaJoyi,
  onBolimTartib,
  children,
}: {
  /** Ko'rinadigan vazifalar, ro'yxat (konteyner) bo'yicha, tayyor tartibda */
  royxatlar: Map<string, Task[]>
  /** Bo'lim ID'lari guruhlari — bo'lim faqat o'z guruhi ichida suriladi */
  bolimGuruhlari: string[][]
  bolimNomlari: Map<string, string>
  /** Loyihalar papkasida "loyihasiz" joyga vazifa qo'yib bo'lmaydi */
  bolimsizgaRuxsat: boolean
  /** Vazifa qo'yildi: qaysi ro'yxatga va shu ro'yxatning yangi tartibi */
  onVazifaJoyi: (vazifa: Task, konteyner: string, tartib: Task[]) => void
  onBolimTartib: (guruh: string[]) => void
  children: ReactNode
}) {
  const t = useT()
  const sensorlar = useSurishSensorlari()
  const [jonli, setJonli] = useState<Joylashuv | null>(null)

  const asosiy = useMemo<Joylashuv>(
    () => Object.fromEntries([...royxatlar].map(([k, l]) => [k, l.map((v) => v.id)])),
    [royxatlar]
  )
  const vazifaXaritasi = useMemo(
    () => new Map([...royxatlar.values()].flat().map((v) => [v.id, v])),
    [royxatlar]
  )
  const joriy = jonli ?? asosiy

  useEffect(
    () => () => {
      surishTugadi()
      ichigaTugat(false)
    },
    []
  )

  const qiymat = useMemo<Kontekst>(
    () => ({
      royxat: (k) =>
        (joriy[k] ?? []).map((id) => vazifaXaritasi.get(id)).filter((v): v is Task => Boolean(v)),
      vazifaSurilmoqda: jonli !== null,
      bolimsizgaRuxsat,
    }),
    [joriy, vazifaXaritasi, jonli, bolimsizgaRuxsat]
  )

  function nomi(id: UniqueIdentifier): string {
    const s = String(id)
    if (s.startsWith(BOLIM_OLDI)) return bolimNomlari.get(s.slice(BOLIM_OLDI.length)) ?? ''
    return vazifaXaritasi.get(s)?.title ?? ''
  }

  const elonlar: Announcements = {
    onDragStart: ({ active }) => t('surish.olindi', { nom: nomi(active.id) }),
    onDragOver: () => undefined,
    onDragEnd: ({ active, over }) => {
      if (!over) return t('surish.bekor')
      const k = topKonteyner(joriy, active.id)
      const orin = k ? joriy[k].indexOf(String(active.id)) + 1 : 1
      return t('surish.qoyildi', { nom: nomi(active.id), orin })
    },
    onDragCancel: () => t('surish.bekor'),
  }

  function boshlandi({ active, activatorEvent }: DragStartEvent) {
    surishBoshlandi()
    if (active.data.current?.tur === 'vazifa') {
      setJonli(asosiy)
      ichigaBoshla(String(active.id), activatorEvent)
    }
  }

  function ustida({ active, over }: DragOverEvent) {
    if (!over || active.data.current?.tur !== 'vazifa') return
    // Boshqa vazifa ichiga surilmoqda — bo'limlar orasida ko'chirmaymiz
    if (ichigaRejimdami()) return
    // Yig'ilgan bo'lim ro'yxati chizilmaydi — vazifani hozir unga ko'chirsak,
    // surilayotgan element yo'qolib, surish bekor bo'lardi. Ko'chirish
    // qo'yib yuborilganda bajariladi (`tugadi`).
    if (over.data.current?.tur === 'royxat' && over.data.current.yopiq) return
    setJonli((oldingi) => {
      const j = oldingi ?? asosiy
      const dan = topKonteyner(j, active.id)
      const ga =
        over.data.current?.tur === 'royxat'
          ? (over.data.current.konteyner as string)
          : topKonteyner(j, over.id)
      if (!dan || !ga || dan === ga) return oldingi
      if (ga === BOLIMSIZ && !bolimsizgaRuxsat) return oldingi

      const gaRoyxat = j[ga] ?? []
      let orin = over.data.current?.tur === 'vazifa' ? gaRoyxat.indexOf(String(over.id)) : gaRoyxat.length
      if (orin < 0) orin = gaRoyxat.length
      // Ko'rsatkich vazifaning pastki yarmida bo'lsa — undan keyin
      const surilgan = active.rect.current.translated
      if (over.data.current?.tur === 'vazifa' && surilgan && surilgan.top > over.rect.top + over.rect.height / 2) {
        orin += 1
      }
      return {
        ...j,
        [dan]: j[dan].filter((id) => id !== String(active.id)),
        [ga]: [...gaRoyxat.slice(0, orin), String(active.id), ...gaRoyxat.slice(orin)],
      }
    })
  }

  function tugadi({ active, over }: DragEndEvent) {
    surishTugadi()
    const j = jonli ?? asosiy
    setJonli(null)
    if (ichigaTugat(true)) return
    if (!over) return

    if (active.data.current?.tur === 'bolim') {
      const a = String(active.id).slice(BOLIM_OLDI.length)
      const b = String(over.id).slice(BOLIM_OLDI.length)
      if (a === b) return
      const guruh = bolimGuruhlari.find((g) => g.includes(a) && g.includes(b))
      if (!guruh) return
      onBolimTartib(kochir(guruh, guruh.indexOf(a), guruh.indexOf(b)))
      return
    }

    if (active.data.current?.tur !== 'vazifa') return
    const vazifa = vazifaXaritasi.get(String(active.id))
    if (!vazifa) return

    // Yig'ilgan bo'limga tashlandi — uning oxiriga
    if (over.data.current?.tur === 'royxat' && over.data.current.yopiq) {
      const yopiqK = over.data.current.konteyner as string
      if ((vazifa.section_id ?? BOLIMSIZ) === yopiqK) return
      const tartib = [
        ...(asosiy[yopiqK] ?? []).map((id) => vazifaXaritasi.get(id)).filter((v): v is Task => Boolean(v)),
        vazifa,
      ]
      onVazifaJoyi(vazifa, yopiqK, tartib)
      return
    }

    const k = topKonteyner(j, active.id)
    if (!k) return

    let idlar = j[k]
    if (over.data.current?.tur === 'vazifa' && topKonteyner(j, over.id) === k) {
      const eski = idlar.indexOf(String(active.id))
      const yangi = idlar.indexOf(String(over.id))
      if (eski !== yangi) idlar = kochir(idlar, eski, yangi)
    }
    const aslKonteyner = vazifa.section_id ?? BOLIMSIZ
    const tartib = idlar.map((id) => vazifaXaritasi.get(id)).filter((v): v is Task => Boolean(v))
    const ozgardi =
      k !== aslKonteyner || tartib.some((v, i) => (asosiy[k] ?? [])[i] !== v.id)
    if (ozgardi) onVazifaJoyi(vazifa, k, tartib)
  }

  return (
    <DndContext
      sensors={sensorlar}
      collisionDetection={toqnashuv}
      modifiers={[restrictToVerticalAxis]}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={boshlandi}
      onDragOver={ustida}
      onDragEnd={tugadi}
      onDragCancel={() => {
        surishTugadi()
        ichigaTugat(false)
        setJonli(null)
      }}
      accessibility={{
        announcements: elonlar,
        screenReaderInstructions: { draggable: t('surish.yoriqnoma') },
      }}
    >
      <PapkaSurishKonteksti.Provider value={qiymat}>{children}</PapkaSurishKonteksti.Provider>
    </DndContext>
  )
}

/** Bo'limlar (bir guruh) — o'zaro tartiblanadi */
export function BolimlarGuruhi({ idlar, children }: { idlar: string[]; children: ReactNode }) {
  return (
    <SortableContext items={idlar.map(bolimSurishId)} strategy={verticalListSortingStrategy}>
      {children}
    </SortableContext>
  )
}

/** Bitta bo'lim elementi (surish holati `useSurilma()` orqali BolimBloki'ga boradi) */
export function BolimElementi({ id, children }: { id: string; children: ReactNode }) {
  return (
    <SurilmaElement id={bolimSurishId(id)} data={{ tur: 'bolim' }}>
      {children}
    </SurilmaElement>
  )
}

/**
 * Vazifa qo'yiladigan joy (bo'lim yoki "bo'limsiz" bloki). Butun blok
 * qabul qiladi — yig'ilgan yoki bo'sh bo'limga ham tashlash mumkin.
 * `ustida`: boshqa ro'yxatdan vazifa olib kelinmoqda — ajratib ko'rsatish uchun.
 */
export function useRoyxatJoyi(konteyner: string, yopiq = false) {
  const { bolimsizgaRuxsat } = usePapkaSurish()
  const ruxsat = konteyner !== BOLIMSIZ || bolimsizgaRuxsat
  const { setNodeRef, isOver, active } = useDroppable({
    id: `${ROYXAT_OLDI}${konteyner}`,
    data: { tur: 'royxat', konteyner, yopiq },
    disabled: !ruxsat,
  })
  const boshqadan =
    active?.data.current?.tur === 'vazifa' && active.data.current.konteyner !== konteyner
  return { ref: setNodeRef, ustida: ruxsat && isOver && boshqadan }
}

/** Bitta ro'yxatdagi vazifalar (`<ul>`), bo'limlar orasida suriladi */
export function PapkaVazifaRoyxati({
  konteyner,
  qator,
}: {
  konteyner: string
  qator: (v: Task) => ReactNode
}) {
  const { royxat } = usePapkaSurish()
  const { rejim } = useIchigaSurish()
  const vazifalar = royxat(konteyner)
  if (vazifalar.length === 0) return null

  return (
    <SortableContext
      items={vazifalar.map((v) => v.id)}
      strategy={rejim ? muzlatilganTartib : verticalListSortingStrategy}
    >
      <ul className="mb-2 space-y-2">
        {vazifalar.map((v) => (
          <SurilmaElement key={v.id} id={v.id} data={{ tur: 'vazifa', konteyner }}>
            {qator(v)}
          </SurilmaElement>
        ))}
      </ul>
    </SortableContext>
  )
}

/** Ro'yxat bo'sh emasmi (surish paytidagi jonli holatni hisobga olib) */
export function useRoyxatBormi(konteyner: string): boolean {
  return usePapkaSurish().royxat(konteyner).length > 0
}
