'use client'

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type CSSProperties,
  type ReactNode,
} from 'react'
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DraggableAttributes,
  type DraggableSyntheticListeners,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import { useT } from '@/components/app/til-provayder'
import { kochir } from '@/lib/tartib'
import { ichigaBoshla, ichigaTugat, muzlatilganTartib, useIchigaSurish } from '@/lib/ichiga-surish'

/**
 * Surib tartiblash — vazifalar, kichik vazifalar, bo'limlar (loyihalar)
 * va papkalar uchun BITTA umumiy qurilma.
 *
 * Qanday ushlanadi:
 *  - sichqoncha: qatorning istalgan joyidan, 6 px siljigach boshlanadi
 *    (oddiy bosish avvalgidek oynani ochadi);
 *  - telefon: qatorni biroz BOSIB TURISH (220 ms). Darhol surilsa —
 *    sahifa odatdagidek aylanadi, ya'ni aylantirish buzilmaydi;
 *  - klaviatura: faqat tutqich (⋮⋮) orqali — qatorning o'zida Enter
 *    va bo'sh joy allaqachon "ochish" vazifasini bajaradi.
 *
 * Ichma-ich ro'yxatlar (vazifa ichidagi kichik vazifalar) bir-biriga
 * xalaqit bermaydi: ichki ro'yxat hodisani birinchi bo'lib "egallaydi"
 * (dnd-kit `capturedBy`), tashqi qator surilmaydi.
 */

export type SurishHolati = {
  /** Suriladigan butun element (u bilan birga ichidagilar ham ko'chadi) */
  tugunRef: (el: HTMLElement | null) => void
  /** Ushlanadigan joy — odatda qator kartasi (oyna/ichki ro'yxat emas!) */
  tinglovchilar: DraggableSyntheticListeners
  /** Klaviatura tutqichi uchun */
  tutqichRef: (el: HTMLElement | null) => void
  atributlar: DraggableAttributes
  uslub: CSSProperties
  surilmoqda: boolean
}

const SurishKonteksti = createContext<SurishHolati | null>(null)

/**
 * Surish tugagan payt. Sichqoncha qo'yib yuborilganda brauzer o'sha
 * joyda "click" hodisasini ham chiqaradi — qator papka havolasi bo'lsa,
 * surib qo'yilgan papka darhol ochilib ketardi (sinovda kuzatilgan).
 * dnd-kit bu bosishni faqat `stopPropagation` bilan to'sadi, React va
 * havolaning o'zi esa uni baribir oladi. Shuning uchun qo'yib
 * yuborilgandan keyingi qisqa vaqtdagi bosish shu yerda bekor qilinadi.
 */
let oxirgiSurishVaqti = -Infinity

export function surishTugadi() {
  oxirgiSurishVaqti = performance.now()
  document.documentElement.classList.remove('surish-davom')
}

/** Surish davomida kursor hamma joyda "musht" (globals.css) */
export function surishBoshlandi() {
  document.documentElement.classList.add('surish-davom')
}

function surishdanKeyingiBosishniTos(e: React.MouseEvent) {
  if (performance.now() - oxirgiSurishVaqti < 400) {
    e.preventDefault()
    e.stopPropagation()
  }
}

/** Element suriladigan ro'yxat ichidami — bo'lsa, uning holati */
export function useSurilma(): SurishHolati | null {
  return useContext(SurishKonteksti)
}

/** Barcha surish ro'yxatlari uchun bir xil sensorlar (sichqoncha, barmoq, klaviatura) */
export function useSurishSensorlari() {
  return useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
}

export function SurilmaRoyxat<T extends { id: string }>({
  elementlar,
  onTartib,
  nomi,
  chegarada = false,
  children,
}: {
  /** Element ota-blokdan chiqmasin (masalan `overflow-hidden` ro'yxat) */
  chegarada?: boolean
  elementlar: readonly T[]
  /** Yangi tartib — faqat haqiqatan o'zgarganda chaqiriladi (va surilgan element ID'si) */
  onTartib: (yangiTartib: T[], surilganId: string) => void
  /** Ekran o'quvchi uchun element nomi */
  nomi: (element: T) => string
  children: ReactNode
}) {
  const t = useT()
  const sensorlar = useSurishSensorlari()
  const { rejim } = useIchigaSurish()

  const idlar = useMemo(() => elementlar.map((e) => e.id), [elementlar])

  // Surish paytida ro'yxat yo'qolsa (sahifa almashdi) — kursor "musht"da qolib ketmasin
  useEffect(
    () => () => {
      document.documentElement.classList.remove('surish-davom')
      ichigaTugat(false)
    },
    []
  )

  function topNomi(id: UniqueIdentifier) {
    const el = elementlar.find((e) => e.id === id)
    return el ? nomi(el) : ''
  }
  function orni(id: UniqueIdentifier | undefined) {
    return id === undefined ? 0 : idlar.indexOf(String(id)) + 1
  }

  const elonlar: Announcements = {
    onDragStart: ({ active }) => t('surish.olindi', { nom: topNomi(active.id) }),
    onDragOver: ({ over }) =>
      over ? t('surish.joyi', { orin: orni(over.id), jami: idlar.length }) : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? t('surish.qoyildi', { nom: topNomi(active.id), orin: orni(over.id) })
        : t('surish.bekor'),
    onDragCancel: () => t('surish.bekor'),
  }

  function tugadi({ active, over }: DragEndEvent) {
    surishTugadi()
    // Boshqa vazifa ichiga/tashqariga ko'chirildi — tartib o'zgarmaydi
    if (ichigaTugat(true)) return
    if (!over || active.id === over.id) return
    const eski = idlar.indexOf(String(active.id))
    const yangi = idlar.indexOf(String(over.id))
    if (eski === -1 || yangi === -1) return
    onTartib(kochir(elementlar, eski, yangi), String(active.id))
  }

  return (
    <DndContext
      sensors={sensorlar}
      collisionDetection={closestCenter}
      modifiers={
        chegarada ? [restrictToVerticalAxis, restrictToParentElement] : [restrictToVerticalAxis]
      }
      onDragStart={(e) => {
        surishBoshlandi()
        ichigaBoshla(String(e.active.id), e.activatorEvent)
      }}
      onDragEnd={tugadi}
      onDragCancel={() => {
        surishTugadi()
        ichigaTugat(false)
      }}
      accessibility={{
        announcements: elonlar,
        screenReaderInstructions: { draggable: t('surish.yoriqnoma') },
      }}
    >
      <SortableContext
        items={idlar}
        strategy={rejim ? muzlatilganTartib : verticalListSortingStrategy}
      >
        {children}
      </SortableContext>
    </DndContext>
  )
}

/** Ro'yxatdagi bitta element — ichidagi komponent `useSurilma()` bilan ulanadi */
export function SurilmaElement({
  id,
  data,
  children,
}: {
  id: string
  /** Bir nechta tur bitta ro'yxatda (masalan bo'lim va vazifa) — ajratish uchun */
  data?: Record<string, unknown>
  children: ReactNode
}) {
  const {
    setNodeRef,
    setActivatorNodeRef,
    listeners,
    attributes,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, data })

  const holat = useMemo<SurishHolati>(
    () => ({
      tugunRef: setNodeRef,
      tutqichRef: setActivatorNodeRef,
      tinglovchilar: { ...listeners, onClickCapture: surishdanKeyingiBosishniTos },
      atributlar: attributes,
      uslub: {
        /*
          `Translate`, `Transform` emas: balandligi har xil qatorlar
          (izohli, ochilgan kichik vazifali) bir-birining o'rniga
          o'tayotganda cho'zilib-qisilib ketmasin.
          Surilmayotganda transform UMUMAN berilmaydi: elementda
          transform bo'lsa, uning ichidagi `position: fixed` oyna
          (vazifa oynasi) ekranga emas, shu qatorga nisbatan joylashardi.
        */
        transform: transform ? CSS.Translate.toString(transform) : undefined,
        transition,
        position: 'relative',
        zIndex: isDragging ? 30 : undefined,
      },
      surilmoqda: isDragging,
    }),
    [setNodeRef, setActivatorNodeRef, listeners, attributes, transform, transition, isDragging]
  )

  return <SurishKonteksti.Provider value={holat}>{children}</SurishKonteksti.Provider>
}

/**
 * Oddiy qator (papka havolasi kabi) uchun `<li>`: butun qator
 * ushlanadi. Ichida oyna yoki ichki ro'yxat bo'lmagan joylar uchun —
 * aks holda tinglovchilar kartaning o'ziga qo'yilishi kerak.
 */
export function SurilmaQator({
  className = '',
  tutqichJoyi = 'top-1/2 -left-3 -translate-y-1/2',
  children,
}: {
  className?: string
  /** Tutqichning joylashuvi (absolute) — qator chetida */
  tutqichJoyi?: string
  children: ReactNode
}) {
  const surish = useSurilma()
  return (
    <li
      ref={surish?.tugunRef}
      style={surish?.uslub}
      {...surish?.tinglovchilar}
      className={`group relative ${surish ? 'surilma' : ''} ${
        surish?.surilmoqda ? 'rounded-xl bg-surface shadow-float ring-2 ring-brand-primary/40' : ''
      } ${className}`}
    >
      {/*
        Tutqich DOIM chiziladi (telefonda ko'rinmasa ham): klaviatura
        surishi faqat shu tutqichdan boshlanadi. U bo'lmasa, qatordagi
        havolada Enter bosilganda o'tish o'rniga surish boshlanardi.
      */}
      <SurishTutqichi className={`absolute z-10 size-5 group-hover:opacity-100 ${tutqichJoyi}`} />
      {children}
    </li>
  )
}

/**
 * Klaviatura (va sichqoncha) tutqichi: faqat sichqonchali qurilmada,
 * qator ustiga kelganda yoki fokusda ko'rinadi. Telefonda yashirin —
 * u yerda qatorni bosib turish kifoya, ortiqcha belgi faqat joy oladi.
 */
export function SurishTutqichi({ className = '' }: { className?: string }) {
  const t = useT()
  const surish = useSurilma()
  if (!surish) return null

  return (
    <button
      type="button"
      ref={surish.tutqichRef}
      {...surish.atributlar}
      {...surish.tinglovchilar}
      aria-label={t('surish.tutqich')}
      title={t('surish.tutqich')}
      className={`surilma hidden min-h-0 cursor-pointer items-center justify-center rounded-md text-text-faint opacity-0 transition hover:text-text-muted focus-visible:opacity-100 active:cursor-grabbing pointer-fine:flex ${className}`}
    >
      <GripVertical className="size-4" aria-hidden />
    </button>
  )
}
