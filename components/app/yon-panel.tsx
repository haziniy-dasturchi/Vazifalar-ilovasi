'use client'

import { QidiruvTugmasi } from './qidiruv'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Plus, Send, Users } from 'lucide-react'
import { ProfilMenyu } from './profil-menyu'
import { useT } from './til-provayder'
import { useBolimTartibi } from '@/lib/queries/bolim-tartibi'
import { useTopshiriqBelgisi } from '@/lib/queries/topshiriqlar'
import { useFaolPapkalar, usePapkalarniTartiblash } from '@/lib/queries/papkalar'
import { SurilmaElement, SurilmaQator, SurilmaRoyxat } from '@/components/ui/surilma'
import { useToast } from '@/components/ui/toast'
import { tartibOzgarishlari } from '@/lib/tartib'
import type { Folder } from '@/types/vazifalar'
import { papkaIkonkasi } from '@/lib/papka-stillari'
import { PapkaOynasi } from '@/components/papka/papka-oynasi'
import { usePapkaniOldindanYuklash } from '@/lib/queries/vazifalar'
import { useBolimlarniOldindanYuklash } from '@/lib/queries/bolimlar'
import { useUlashilganlar } from '@/lib/queries/ulashish'
import { PAPKA_ZAXIRA_ID, papkaYoli } from '@/lib/yollar'

const KENGLIK_KALITI = 'samara:yon-panel-kenglik'
const ENG_TOR = 220
const ENG_KENG = 440
const SUKUT = 288

function chegarala(n: number) {
  return Math.min(ENG_KENG, Math.max(ENG_TOR, Math.round(n)))
}

/**
 * Yon panel kengligi (faqat kompyuterda) — o'ng chetini sudrab
 * o'zgartiriladi va shu qurilmada eslab qolinadi. Sahifa build
 * paytida chiziladi — saqlangan qiymat faqat yuklangandan keyin
 * o'qiladi (aks holda hydration xatosi).
 */
function usePanelKengligi() {
  const [kenglik, setKenglik] = useState(SUKUT)
  useEffect(() => {
    try {
      const n = Number(localStorage.getItem(KENGLIK_KALITI))
      if (n) setKenglik(chegarala(n))
    } catch {
      // saqlash yopiq — sukut kengligi qoladi
    }
  }, [])
  const saqla = useCallback((n: number) => {
    try {
      localStorage.setItem(KENGLIK_KALITI, String(n))
    } catch {
      // e'tiborsiz
    }
  }, [])
  return { kenglik, setKenglik, saqla }
}

/**
 * Panelning o'ng chetidagi ingichka tutqich. Sichqoncha kelganda
 * kursor ↔ ga aylanadi; sudrasa kenglik o'zgaradi, ikki marta bossa
 * sukut kengligiga qaytadi. Klaviaturada ← / → bilan ham ishlaydi.
 */
function KenglikTutqichi({
  kenglik,
  setKenglik,
  saqla,
}: ReturnType<typeof usePanelKengligi>) {
  const t = useT()
  const [sudralmoqda, setSudralmoqda] = useState(false)
  const boshlangich = useRef({ x: 0, kenglik: 0, oxirgi: 0 })

  function bosildi(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    boshlangich.current = { x: e.clientX, kenglik, oxirgi: kenglik }
    setSudralmoqda(true)
  }
  function surildi(e: React.PointerEvent<HTMLDivElement>) {
    if (!sudralmoqda) return
    const yangi = chegarala(boshlangich.current.kenglik + e.clientX - boshlangich.current.x)
    boshlangich.current.oxirgi = yangi
    setKenglik(yangi)
  }
  function qoyildi() {
    if (!sudralmoqda) return
    setSudralmoqda(false)
    saqla(boshlangich.current.oxirgi)
  }

  // Sudrash paytida butun sahifada ↔ kursor va matn belgilanmasin
  useEffect(() => {
    if (!sudralmoqda) return
    const eski = document.body.style.cssText
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    return () => {
      document.body.style.cssText = eski
    }
  }, [sudralmoqda])

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={t('nav.panelKengligi')}
      title={t('nav.panelKengligi')}
      aria-valuemin={ENG_TOR}
      aria-valuemax={ENG_KENG}
      aria-valuenow={kenglik}
      tabIndex={0}
      onPointerDown={bosildi}
      onPointerMove={surildi}
      onPointerUp={qoyildi}
      onPointerCancel={qoyildi}
      onDoubleClick={() => {
        setKenglik(SUKUT)
        saqla(SUKUT)
      }}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        const yangi = chegarala(kenglik + (e.key === 'ArrowLeft' ? -16 : 16))
        setKenglik(yangi)
        saqla(yangi)
      }}
      className="group absolute top-0 -right-1.5 z-30 flex h-full w-3 cursor-col-resize justify-center outline-none"
    >
      <span
        aria-hidden
        className={`h-full w-0.5 transition-colors ${
          sudralmoqda ? 'bg-brand-primary' : 'bg-transparent group-hover:bg-border-strong group-focus-visible:bg-brand-primary'
        }`}
      />
    </div>
  )
}

export function YonPanel() {
  const panelKengligi = usePanelKengligi()
  const yol = usePathname()
  // Appda papka ID'si so'rov parametrida keladi (izoh: lib/yollar.ts)
  const soroqId = useSearchParams().get('id')
  const BOLIMLAR = useBolimTartibi()
  const t = useT()
  const { data: papkalar, isPending } = useFaolPapkalar()
  // Javob kutayotgan kelganlar + tasdiq kutayotgan yuborilganlar
  const kutilayotgan = useTopshiriqBelgisi()
  const [oynaOchiq, setOynaOchiq] = useState(false)
  const papkaniOldindanYukla = usePapkaniOldindanYuklash()
  const bolimlarniOldindanYukla = useBolimlarniOldindanYuklash()
  const tartiblash = usePapkalarniTartiblash()
  const { korsat } = useToast()
  const ulashilganlar = useUlashilganlar()

  function papkaUstigaTegish(papkaId: string) {
    papkaniOldindanYukla(papkaId)
    bolimlarniOldindanYukla(papkaId)
  }

  // Loyihalar papkasi oddiylaridan ajratiladi — u pastda, o'z
  // sarlavhasi bilan ko'rsatiladi
  const loyihalarPapkasi = papkalar?.find((p) => p.is_projects)
  const oddiyPapkalar = papkalar?.filter((p) => !p.is_projects) ?? []
  // Kiruvchi doim birinchi va surilmaydi — qolganlari tartiblanadi
  const kiruvchi = oddiyPapkalar.find((p) => p.is_inbox)
  const surilmalar = oddiyPapkalar.filter((p) => !p.is_inbox)

  function papkalarniTartibla(yangi: Folder[]) {
    const ozgarishlar = tartibOzgarishlari(yangi)
    if (ozgarishlar.length === 0) return
    tartiblash.mutate(ozgarishlar, {
      onError: () => korsat({ matn: t('umumiy.saqlanmadi'), tone: 'xato' }),
    })
  }

  function papkaQatori(papka: (typeof oddiyPapkalar)[number], surilma = false) {
    const Ikonka = papkaIkonkasi(papka.icon, papka.is_inbox)
    const faol =
      yol.replace(/\/$/, '') === `/papka/${papka.id}` ||
      (yol.replace(/\/$/, '') === `/papka/${PAPKA_ZAXIRA_ID}` && soroqId === papka.id)
    const havola = (
        <Link
          href={papkaYoli(papka.id)}
          // Brauzerning o'z "havolani sudrash"i surish bilan to'qnashmasin
          draggable={false}
          aria-current={faol ? 'page' : undefined}
          onPointerEnter={() => papkaUstigaTegish(papka.id)}
          onPointerDown={() => papkaUstigaTegish(papka.id)}
          className={`flex min-h-touch items-center gap-3 rounded-xl px-3 text-base transition ${
            faol
              ? 'bg-brand-soft font-semibold text-brand-onsoft'
              : 'text-text-strong hover:bg-surface-muted'
          }`}
        >
          <Ikonka
            className="size-5 shrink-0"
            style={{ color: papka.color }}
            aria-hidden
          />
          <span className="flex-1 truncate">{papka.name}</span>
          {/* Ulashilgan papka — Todoist'dagidek odamlar belgisi */}
          {ulashilganlar.papkalar.has(papka.id) && (
            <Users className="size-4 shrink-0 text-text-faint" aria-label={t('ulashish.belgi')} />
          )}
        </Link>
    )
    if (!surilma) return <li key={papka.id}>{havola}</li>
    return (
      <SurilmaElement key={papka.id} id={papka.id}>
        <SurilmaQator tutqichJoyi="top-1/2 -left-3 -translate-y-1/2">{havola}</SurilmaQator>
      </SurilmaElement>
    )
  }

  return (
    <aside
      // `sticky` + ekran balandligi: sahifa qancha uzun bo'lmasin, panel
      // ekranda qoladi va cho'zilmaydi (papkalar o'z ichida suriladi).
      // Kenglik — o'ng chetdagi tutqich bilan (KenglikTutqichi).
      style={{ width: panelKengligi.kenglik }}
      className="sticky top-0 hidden h-dvh shrink-0 flex-col self-start border-r border-border-subtle bg-surface md:flex"
    >
      <KenglikTutqichi {...panelKengligi} />
      {/* Logo "Bugun" ga olib boradi. Oldin u umuman bosilmasdi —
          odam esa logoni bosib kunlik ro'yxatga qaytishga o'rgangan. */}
      <div className="flex items-center py-5 pr-3 pl-5">
      <Link
        href="/bugun"
        aria-label={t('nav.bugun')}
        className="block transition hover:opacity-80"
      >
        {/* Qorong'i fonda to'q yashil yozuv o'qilmaydi — oq variantga
            almashadi. Ikkinchi rasm `alt`siz: ikkalasi bir xil narsa,
            skrinreader ikki marta o'qimasligi kerak. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG, next/image optimallashtirmaydi */}
        <img
          src="/brand/logo-sidebar-light.svg"
          alt="Samara"
          width={133}
          height={36}
          className="faqat-yorug h-9 w-auto"
        />
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG, next/image optimallashtirmaydi */}
        <img
          src="/brand/logo-sidebar-dark.svg"
          alt=""
          aria-hidden
          width={133}
          height={36}
          className="faqat-qorongi h-9 w-auto"
        />
      </Link>
      </div>

      {/* Global qidiruv (Ctrl+K) — vazifa ko'payganda kerakligini topish uchun */}
      <div className="mb-2 px-3">
        <QidiruvTugmasi />
      </div>

      <nav aria-label={t('nav.asosiyBolimlar')} className="px-3">
        <ul className="space-y-1">
          {BOLIMLAR.map(({ yol: manzil, nom, ikonka: Ikonka }) => {
            const faol = yol === manzil
            return (
              <li key={manzil}>
                <Link
                  href={manzil}
                  data-tur={manzil}
                  aria-current={faol ? 'page' : undefined}
                  className={`flex min-h-touch items-center gap-3 rounded-xl px-3 text-base font-medium transition ${
                    faol
                      ? 'bg-brand-soft text-brand-onsoft'
                      : 'text-text-strong hover:bg-surface-muted'
                  }`}
                >
                  <Ikonka className="size-5 shrink-0" aria-hidden />
                  <span className="truncate">{t(nom)}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* Topshiriqlar — javob kutayotganlari soni bilan.
          Telefonda ham pastki menyuda, ajratuvchi chiziqdan keyin:
          yangi topshiriq kelgani u yerda ham bilinishi kerak. */}
      <nav aria-label={t('topshiriq.bolimi')} className="mt-6 shrink-0 px-3">
        <ul>
          <li>
            <Link
              href="/topshiriqlar"
              data-tur="/topshiriqlar"
              aria-current={yol === '/topshiriqlar' ? 'page' : undefined}
              className={`relative flex min-h-touch items-center gap-3 rounded-xl px-3 text-base transition ${
                yol === '/topshiriqlar'
                  ? 'bg-brand-soft font-semibold text-brand-onsoft'
                  : 'text-text-strong hover:bg-surface-muted'
              }`}
            >
              <Send className="size-5 shrink-0" aria-hidden />
              <span className="flex-1 truncate">{t('topshiriq.bolimi')}</span>
              {kutilayotgan > 0 && (
                <span
                  className="shrink-0 rounded-full bg-brand-primary px-2 py-0.5 text-xs font-semibold text-white"
                >
                  {kutilayotgan}
                </span>
              )}
            </Link>
          </li>
        </ul>
      </nav>

      {/*
        Loyihalar — papkalardan YUQORIDA, alohida guruhda.

        Nega yuqorida: u hammada sukut bo'yicha turadi va oddiy
        papkadan boshqacha ishlaydi (ichidagi har bir bo'lim —
        alohida loyiha, o'z bajarilish foizi bilan). Papkalar
        ro'yxatining ichida, bir xil ko'rinishda turganda bu farq
        umuman sezilmasdi — odam uni yana bitta papka deb o'ylardi.
      */}
      {loyihalarPapkasi && (
        <nav
          data-tur="loyihalar"
          aria-label={t('loyiha.bolimi')}
          className="mt-6 shrink-0 px-3"
        >
          <h2 className="mb-1 px-3 text-xs font-semibold tracking-wide text-text-faint uppercase">
            {t('loyiha.bolimi')}
          </h2>
          <ul className="space-y-1">{papkaQatori(loyihalarPapkasi)}</ul>
        </nav>
      )}

      <div
        data-tur="papkalar"
        className="mt-6 flex items-center justify-between px-6 pb-1"
      >
        <h2 className="text-xs font-semibold tracking-wide text-text-faint uppercase">
          {t('nav.papkalar')}
        </h2>
        <button
          type="button"
          onClick={() => setOynaOchiq(true)}
          aria-label={t('nav.yangiPapka')}
          title={t('nav.yangiPapka')}
          className={`-mr-2 flex size-9 min-h-0 items-center justify-center rounded-lg text-text-muted transition hover:bg-surface-muted hover:text-brand-onsoft`}
        >
          <Plus className="size-5" aria-hidden />
        </button>
      </div>

      <nav
        aria-label={t('nav.papkalar')}
        className="flex-1 overflow-y-auto px-3 pb-4"
      >
        {isPending ? (
          <ul className="space-y-1 px-3 py-2">
            {[0, 1, 2].map((i) => (
              <li
                key={i}
                className="h-9 animate-pulse rounded-lg bg-surface-sunken"
              />
            ))}
          </ul>
        ) : (
          <ul className="space-y-1">
            {kiruvchi && papkaQatori(kiruvchi)}
            <SurilmaRoyxat
              elementlar={surilmalar}
              onTartib={papkalarniTartibla}
              nomi={(p) => p.name}
            >
              {surilmalar.map((p) => papkaQatori(p, true))}
            </SurilmaRoyxat>
          </ul>
        )}
      </nav>

      <ProfilMenyu />

      {oynaOchiq && <PapkaOynasi yop={() => setOynaOchiq(false)} />}
    </aside>
  )
}
