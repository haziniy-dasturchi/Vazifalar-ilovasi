'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  BarChart3,
  ChevronRight,
  CircleCheck,
  Clock,
  Moon,
  Play,
  Plus,
  Settings,
  TriangleAlert,
  Users,
} from 'lucide-react'
import { Sahifa } from '@/components/app/sahifa'
import { Yuklanmoqda } from '@/components/ui/holatlar'
import { PapkaOynasi } from '@/components/papka/papka-oynasi'
import { HisobOchirish } from '@/components/app/hisob-ochirish'
import { useT } from '@/components/app/til-provayder'
import {
  useBugungiVazifalar,
  useJarayondagiVazifalar,
} from '@/lib/queries/vazifalar'
import { useFaolPapkalar, usePapkalarniTartiblash } from '@/lib/queries/papkalar'
import { SurilmaElement, SurilmaQator, SurilmaRoyxat } from '@/components/ui/surilma'
import { useToast } from '@/components/ui/toast'
import { tartibOzgarishlari } from '@/lib/tartib'
import type { Folder } from '@/types/vazifalar'
import { papkaIkonkasi } from '@/lib/papka-stillari'
import { papkaYoli } from '@/lib/yollar'
import { useUlashilganlar } from '@/lib/queries/ulashish'
import { bugunISO, sarlavhaSana } from '@/lib/sana'
import { bugungiBajarilganlar, iyerarxiya } from '@/lib/vazifa-yordam'

export function KorishKorinishi() {
  const t = useT()
  const { data, isPending } = useBugungiVazifalar()
  const { data: jarayondaData, isPending: jarayondaYuklanmoqda } =
    useJarayondagiVazifalar()
  const { data: papkalar } = useFaolPapkalar()
  const [papkaOchiq, setPapkaOchiq] = useState(false)
  const tartiblash = usePapkalarniTartiblash()
  const { korsat } = useToast()

  const bugun = bugunISO()
  const vazifalar = data ?? []

  // Loyihalar papkasi alohida ko'rsatiladi — yon paneldagidek
  const loyihalarPapkasi = papkalar?.find((p) => p.is_projects)
  const oddiyPapkalar = papkalar?.filter((p) => !p.is_projects) ?? []
  // Kiruvchi doim birinchi va surilmaydi (yon paneldagidek)
  const kiruvchi = oddiyPapkalar.find((p) => p.is_inbox)
  const surilmalar = oddiyPapkalar.filter((p) => !p.is_inbox)

  const ulashilganlar = useUlashilganlar()

  function papkalarniTartibla(yangi: Folder[]) {
    const ozgarishlar = tartibOzgarishlari(yangi)
    if (ozgarishlar.length === 0) return
    tartiblash.mutate(ozgarishlar, {
      onError: () => korsat({ matn: t('umumiy.saqlanmadi'), tone: 'xato' }),
    })
  }

  function papkaQatori(papka: (typeof oddiyPapkalar)[number], surilma = false) {
    const Ikonka = papkaIkonkasi(papka.icon, papka.is_inbox)
    const ulashilgan = ulashilganlar.papkalar.has(papka.id)
    const havola = (
        <Link
          href={papkaYoli(papka.id)}
          // Brauzerning o'z "havolani sudrash"i surish bilan to'qnashmasin
          draggable={false}
          className="flex min-h-touch items-center gap-3 px-4 py-3 transition hover:bg-surface-muted"
        >
          <Ikonka
            className="size-5 shrink-0"
            style={{ color: papka.color }}
            aria-hidden
          />
          <span className="flex-1 truncate text-base text-text-strong">
            {papka.name}
          </span>
          {ulashilgan && (
            <Users className="size-4 shrink-0 text-text-faint" aria-label={t('ulashish.belgi')} />
          )}
        </Link>
    )
    const chiziq = 'border-b border-border-subtle last:border-0'
    if (!surilma) return <li key={papka.id} className={chiziq}>{havola}</li>
    return (
      <SurilmaElement key={papka.id} id={papka.id}>
        <SurilmaQator className={chiziq} tutqichJoyi="top-1/2 left-0 -translate-y-1/2">
          {havola}
        </SurilmaQator>
      </SurilmaElement>
    )
  }

  // "Jarayonda" sahifasi bilan bir xil sanaladi (iyerarxiya bo'yicha),
  // aks holda ikki joyda ikki xil son chiqib, ishonchni yo'qotardi.
  const { otalar: jarayondagilar } = iyerarxiya(jarayondaData ?? [])
  const jarayonda = jarayondagilar.length

  const bajarilgan = bugungiBajarilganlar(vazifalar, bugun).bajarilgan.length
  // Boshlanganlar alohida kartada sanaladi — bu yerda faqat hali
  // boshlanmaganlar ('planned'), shunda sonlar takrorlanmaydi.
  const kechikkan = vazifalar.filter(
    (v) => v.status === 'planned' && v.due_date !== null && v.due_date < bugun
  ).length
  const qolgan = vazifalar.filter(
    (v) => v.status === 'planned' && v.due_date === bugun
  ).length

  return (
    <Sahifa sarlavha={t('nav.korish')} tavsif={sarlavhaSana()}>
      {isPending || jarayondaYuklanmoqda ? (
        <Yuklanmoqda qator={2} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Karta
              ikonka={Play}
              son={jarayonda}
              matn="jarayonda"
              rang="#d97706"
              href="/jarayonda"
            />
            <Karta
              ikonka={CircleCheck}
              son={bajarilgan}
              matn="bajarildi"
              rang="#10b981"
              href="/bugun"
            />
            <Karta
              ikonka={Clock}
              son={qolgan}
              matn="qoldi"
              rang="#0b3d2e"
              href="/bugun"
            />
            <Karta
              ikonka={TriangleAlert}
              son={kechikkan}
              matn="kechikkan"
              rang="#dc2626"
              href="/bugun"
            />
          </div>

          <section className="mt-7 space-y-3">
            <KelgusiKarta
              ikonka={Moon}
              sarlavha={t('sahifa.kechki.sarlavha')}
              matn={t('sahifa.korish.kechkiMatn')}
              href="/kechki-reja"
            />
            <KelgusiKarta
              ikonka={BarChart3}
              sarlavha={t('sahifa.hisobot.sarlavha')}
              matn={t('sahifa.korish.hisobotMatn')}
              href="/hisobot"
            />
            {/*
              Bu yerdan OLIB TASHLANGANLAR va sabablari:

              * Bildirishnoma va ko'rinish -> Sozlamalar. Bir
                sozlama ikki joyda turgani chalkashlik tug'diradi.
              * Topshiriqlar -> pastki menyu (telefon) va yon panel
                (kompyuter). Uchinchi joyda takrorlanishi shart emas.
              * Yo'riqnoma -> Sozlamalar. Bu sahifa bo'limlarga
                to'lib ketgandi; yo'riqnoma kundalik ish emas,
                kamdan-kam ochiladi.
            */}
            <KelgusiKarta
              ikonka={Settings}
              sarlavha={t('nav.sozlamalar')}
              matn={t('sahifa.korish.sozlamalarMatn')}
              href="/sozlamalar"
            />
          </section>

          {/* Loyihalar — papkalardan YUQORIDA, alohida bo'limda.
              Yon paneldagi tartib bilan bir xil bo'lishi kerak:
              ikki joyda ikki xil joylashuv chalkashlik tug'diradi. */}
          {loyihalarPapkasi && (
            <section className="mt-7">
              <h2 className="mb-2 px-1 text-sm font-semibold text-text-muted">
                {t('loyiha.bolimi')}
              </h2>
              <ul className="overflow-hidden rounded-2xl bg-surface shadow-card">
                {papkaQatori(loyihalarPapkasi)}
              </ul>
            </section>
          )}

          <section className="mt-7">
            <div className="mb-2 flex items-center justify-between px-1">
              <h2 className="text-sm font-semibold text-text-muted">
                {t('nav.papkalar')}
              </h2>
              <button
                type="button"
                onClick={() => setPapkaOchiq(true)}
                aria-label={t('nav.yangiPapka')}
                className="-mr-2 flex size-9 min-h-0 items-center justify-center rounded-lg text-text-muted transition hover:bg-surface-muted hover:text-brand-onsoft"
              >
                <Plus className="size-5" aria-hidden />
              </button>
            </div>

            {oddiyPapkalar.length > 0 && (
              <ul className="overflow-hidden rounded-2xl bg-surface shadow-card">
                {kiruvchi && papkaQatori(kiruvchi)}
                {/* Ro'yxat `overflow-hidden` (yumaloq burchaklar uchun) —
                    surilgan qator undan chiqib, kesilib qolmasin */}
                <SurilmaRoyxat
                  elementlar={surilmalar}
                  onTartib={papkalarniTartibla}
                  nomi={(p) => p.name}
                  chegarada
                >
                  {surilmalar.map((p) => papkaQatori(p, true))}
                </SurilmaRoyxat>
              </ul>
            )}
          </section>

          {/* Huquqiy havolalar va hisobni o‘chirish — ikkala do‘kon
              ham bularni talab qiladi */}
          <section className="mt-7 space-y-3">
            <h2 className="px-1 text-sm font-semibold text-text-muted">
              {t('sahifa.korish.hisob')}
            </h2>

            <div className="overflow-hidden rounded-2xl bg-surface shadow-card">
              <HuquqiyHavola href="/maxfiylik" matn={t('sahifa.korish.maxfiylik')} />
              <HuquqiyHavola href="/shartlar" matn={t('sahifa.korish.shartlar')} />
            </div>

            <HisobOchirish />
          </section>
        </>
      )}

      {papkaOchiq && <PapkaOynasi yop={() => setPapkaOchiq(false)} />}
    </Sahifa>
  )
}

function HuquqiyHavola({ href, matn }: { href: string; matn: string }) {
  return (
    <Link
      href={href}
      className="flex min-h-touch items-center justify-between border-b border-border-subtle px-4 py-3 text-base text-text-strong transition last:border-0 hover:bg-surface-muted"
    >
      {matn}
      <ChevronRight className="size-4 text-text-faint" aria-hidden />
    </Link>
  )
}

function Karta({
  ikonka: Ikonka,
  son,
  matn,
  rang,
  href,
}: {
  ikonka: typeof CircleCheck
  son: number
  matn: string
  rang: string
  /** Berilsa, karta bosiladigan bo'ladi va shu bo'limga olib boradi */
  href?: string
}) {
  const ichi = (
    <>
      <Ikonka className="mx-auto size-5" style={{ color: rang }} aria-hidden />
      <p className="mt-2 text-2xl font-bold text-text-strong">{son}</p>
      <p className="text-xs text-text-muted">{matn}</p>
    </>
  )

  if (href) {
    return (
      <Link
        href={href}
        className="rounded-2xl bg-surface p-4 text-center shadow-card transition hover:bg-surface-muted"
      >
        {ichi}
      </Link>
    )
  }

  return (
    <div className="rounded-2xl bg-surface p-4 text-center shadow-card">
      {ichi}
    </div>
  )
}

function KelgusiKarta({
  ikonka: Ikonka,
  sarlavha,
  matn,
  href,
}: {
  ikonka: typeof Moon
  sarlavha: string
  matn: string
  href?: string
}) {
  const ichi = (
    <>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft">
        <Ikonka className="size-5 text-brand-onsoft" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-text-strong">
          {sarlavha}
          {!href && (
            <span className="ml-2 rounded-full bg-surface-sunken px-2 py-0.5 text-xs font-medium text-text-muted">
              tayyorlanmoqda
            </span>
          )}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-text-muted">{matn}</p>
      </div>
    </>
  )

  if (href) {
    return (
      <Link
        href={href}
        className="flex items-start gap-4 rounded-2xl bg-surface p-4 shadow-card transition hover:bg-surface-muted"
      >
        {ichi}
      </Link>
    )
  }

  return (
    <div className="flex items-start gap-4 rounded-2xl bg-surface p-4 shadow-card">
      {ichi}
    </div>
  )
}
