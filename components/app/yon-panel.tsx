'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Crown, Heart, PanelLeftClose, PanelLeftOpen, Plus, Send, Users } from 'lucide-react'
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

const QISQA_KALITI = 'samara:yon-panel-qisqa'

/**
 * Yon panel yig'ilganmi (faqat kompyuterda). Shu qurilmada eslab
 * qolinadi. Sahifa build paytida chiziladi — qiymat faqat
 * yuklangandan keyin o'qiladi (aks holda hydration xatosi).
 */
function useQisqaPanel(): [boolean, () => void] {
  const [qisqa, setQisqa] = useState(false)
  useEffect(() => {
    try {
      setQisqa(localStorage.getItem(QISQA_KALITI) === '1')
    } catch {
      // saqlash yopiq — yoyilgan holat qoladi
    }
  }, [])
  function almashtir() {
    setQisqa((v) => {
      try {
        localStorage.setItem(QISQA_KALITI, v ? '0' : '1')
      } catch {
        // e'tiborsiz
      }
      return !v
    })
  }
  return [qisqa, almashtir]
}

export function YonPanel() {
  const [qisqa, qisqaniAlmashtir] = useQisqaPanel()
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
          title={qisqa ? papka.name : undefined}
          className={`flex min-h-touch items-center rounded-xl text-base transition ${
            qisqa ? 'flex-col justify-center gap-0.5 px-1 py-1.5' : 'gap-3 px-3'
          } ${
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
          <span className={qisqa ? 'line-clamp-2 w-full text-center text-[10px] leading-tight font-medium break-words' : 'flex-1 truncate'}>{papka.name}</span>
          {/* Ulashilgan papka — Todoist'dagidek odamlar belgisi */}
          {!qisqa && ulashilganlar.papkalar.has(papka.id) && (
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
      // ekranda qoladi va cho'zilmaydi (papkalar o'z ichida suriladi)
      className={`sticky top-0 hidden h-dvh shrink-0 flex-col self-start border-r border-border-subtle bg-surface transition-[width] duration-200 md:flex ${
        qisqa ? 'w-20' : 'w-72'
      }`}
    >
      {/* Logo "Bugun" ga olib boradi. Oldin u umuman bosilmasdi —
          odam esa logoni bosib kunlik ro'yxatga qaytishga o'rgangan.
          Yonida — panelni yig'ish/yoyish tugmasi. */}
      <div
        className={`flex items-center ${
          qisqa ? 'flex-col gap-2 px-2 py-4' : 'justify-between py-5 pr-3 pl-5'
        }`}
      >
      {qisqa ? (
        <Link href="/bugun" aria-label={t('nav.bugun')} className="transition hover:opacity-80">
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG */}
          <img src="/brand/logo-mark.svg" alt="Samara" width={36} height={36} className="faqat-yorug size-9" />
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG */}
          <img src="/brand/logo-mark-dark.svg" alt="" aria-hidden width={36} height={36} className="faqat-qorongi size-9" />
        </Link>
      ) : (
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
      )}
        <button
          type="button"
          onClick={qisqaniAlmashtir}
          aria-label={qisqa ? t('nav.panelniYoyish') : t('nav.panelniYigish')}
          title={qisqa ? t('nav.panelniYoyish') : t('nav.panelniYigish')}
          aria-expanded={!qisqa}
          className="flex size-9 min-h-0 items-center justify-center rounded-lg text-text-muted transition hover:bg-surface-muted hover:text-text-strong"
        >
          {qisqa ? (
            <PanelLeftOpen className="size-5" aria-hidden />
          ) : (
            <PanelLeftClose className="size-5" aria-hidden />
          )}
        </button>
      </div>

      <nav aria-label={t('nav.asosiyBolimlar')} className={qisqa ? 'px-2' : 'px-3'}>
        <ul className="space-y-1">
          {BOLIMLAR.map(({ yol: manzil, nom, ikonka: Ikonka }) => {
            const faol = yol === manzil
            return (
              <li key={manzil}>
                <Link
                  href={manzil}
                  aria-current={faol ? 'page' : undefined}
                  title={qisqa ? t(nom) : undefined}
                  className={`flex min-h-touch items-center rounded-xl text-base font-medium transition ${
                    qisqa ? 'flex-col justify-center gap-0.5 px-1 py-1.5' : 'gap-3 px-3'
                  } ${
                    faol
                      ? 'bg-brand-soft text-brand-onsoft'
                      : 'text-text-strong hover:bg-surface-muted'
                  }`}
                >
                  <Ikonka className="size-5 shrink-0" aria-hidden />
                  <span className={qisqa ? 'line-clamp-2 w-full text-center text-[10px] leading-tight font-medium break-words' : ''}>{t(nom)}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* Topshiriqlar — javob kutayotganlari soni bilan.
          Telefonda ham pastki menyuda, ajratuvchi chiziqdan keyin:
          yangi topshiriq kelgani u yerda ham bilinishi kerak. */}
      <nav aria-label={t('topshiriq.bolimi')} className={`mt-6 shrink-0 ${qisqa ? 'px-2' : 'px-3'}`}>
        <ul>
          <li>
            <Link
              href="/topshiriqlar"
              aria-current={yol === '/topshiriqlar' ? 'page' : undefined}
              title={qisqa ? t('topshiriq.bolimi') : undefined}
              className={`relative flex min-h-touch items-center rounded-xl text-base transition ${
                qisqa ? 'flex-col justify-center gap-0.5 px-1 py-1.5' : 'gap-3 px-3'
              } ${
                yol === '/topshiriqlar'
                  ? 'bg-brand-soft font-semibold text-brand-onsoft'
                  : 'text-text-strong hover:bg-surface-muted'
              }`}
            >
              <Send className="size-5 shrink-0" aria-hidden />
              <span className={qisqa ? 'line-clamp-2 w-full text-center text-[10px] leading-tight font-medium break-words' : 'flex-1 truncate'}>{t('topshiriq.bolimi')}</span>
              {kutilayotgan > 0 && (
                <span
                  className={`shrink-0 rounded-full bg-brand-primary text-xs font-semibold text-white ${
                    qisqa ? 'absolute top-1 right-1.5 px-1.5 text-[10px]' : 'px-2 py-0.5'
                  }`}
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
          aria-label={t('loyiha.bolimi')}
          className={`mt-6 shrink-0 ${qisqa ? 'border-t border-border-subtle px-2 pt-3' : 'px-3'}`}
        >
          <h2 className={`mb-1 px-3 text-xs font-semibold tracking-wide text-text-faint uppercase ${qisqa ? 'sr-only' : ''}`}>
            {t('loyiha.bolimi')}
          </h2>
          <ul className="space-y-1">{papkaQatori(loyihalarPapkasi)}</ul>
        </nav>
      )}

      <div
        className={`mt-6 flex items-center pb-1 ${
          qisqa ? 'justify-center border-t border-border-subtle pt-2' : 'justify-between px-6'
        }`}
      >
        <h2 className={`text-xs font-semibold tracking-wide text-text-faint uppercase ${qisqa ? 'sr-only' : ''}`}>
          {t('nav.papkalar')}
        </h2>
        <button
          type="button"
          onClick={() => setOynaOchiq(true)}
          aria-label={t('nav.yangiPapka')}
          title={t('nav.yangiPapka')}
          className={`${qisqa ? '' : '-mr-2'} flex size-9 min-h-0 items-center justify-center rounded-lg text-text-muted transition hover:bg-surface-muted hover:text-brand-onsoft`}
        >
          <Plus className="size-5" aria-hidden />
        </button>
      </div>

      <nav
        aria-label={t('nav.papkalar')}
        className={`flex-1 overflow-y-auto pb-4 ${qisqa ? 'px-2' : 'px-3'}`}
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

      {/* Qo'llab-quvvatlash — doim ko'rinib turadi, lekin ko'zga
          tashlanmaydigan, papkalardan ajralgan joyda */}
      <div className={`shrink-0 pb-2 ${qisqa ? 'px-2' : 'px-3'}`}>
        {/* Ta'riflar (Oddiy kun / Samarali kun) — qo'llab-quvvatlashdan alohida */}
        <Link
          href="/obuna"
          aria-current={yol === '/obuna' ? 'page' : undefined}
          title={qisqa ? t('tarif.nav') : undefined}
          className={`flex min-h-touch items-center rounded-xl text-sm transition ${
            qisqa ? 'flex-col justify-center gap-0.5 px-1 py-1.5' : 'gap-3 px-3'
          } ${
            yol === '/obuna'
              ? 'bg-brand-soft font-semibold text-brand-onsoft'
              : 'text-text-muted hover:bg-surface-muted hover:text-text-strong'
          }`}
        >
          <Crown className="size-5 shrink-0 text-amber-500" aria-hidden />
          <span className={qisqa ? 'line-clamp-2 w-full text-center text-[10px] leading-tight font-medium break-words' : 'truncate'}>{t('tarif.nav')}</span>
        </Link>
        <Link
          href="/qollab-quvvatlash"
          aria-current={yol === '/qollab-quvvatlash' ? 'page' : undefined}
          title={qisqa ? t('nav.qollab') : undefined}
          className={`flex min-h-touch items-center rounded-xl text-sm transition ${
            qisqa ? 'flex-col justify-center gap-0.5 px-1 py-1.5' : 'gap-3 px-3'
          } ${
            yol === '/qollab-quvvatlash'
              ? 'bg-brand-soft font-semibold text-brand-onsoft'
              : 'text-text-muted hover:bg-surface-muted hover:text-text-strong'
          }`}
        >
          <Heart className="size-5 shrink-0 text-brand-accent" aria-hidden />
          <span className={qisqa ? 'line-clamp-2 w-full text-center text-[10px] leading-tight font-medium break-words' : 'truncate'}>{qisqa ? t('nav.qollabQisqa') : t('nav.qollab')}</span>
        </Link>
      </div>

      <ProfilMenyu qisqa={qisqa} />

      {oynaOchiq && <PapkaOynasi yop={() => setOynaOchiq(false)} />}
    </aside>
  )
}
