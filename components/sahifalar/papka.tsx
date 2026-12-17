'use client'

import { useTarif } from '@/lib/queries/tarif'
import { TarifQulfiKartasi } from '@/components/tarif/tarif-qulfi'
import { useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
  Archive,
  ArrowUpRight,
  BarChart3,
  ChevronDown,
  CircleCheckBig,
  EllipsisVertical,
  FolderKanban,
  ListChecks,
  Pencil,
  Plus,
  Trash2,
  Users,
} from 'lucide-react'
import { Sahifa } from '@/components/app/sahifa'
import { BoshHolat, XatoHolati, Yuklanmoqda } from '@/components/ui/holatlar'
import { Tasdiq } from '@/components/ui/tasdiq'
import { useToast } from '@/components/ui/toast'
import { VazifaQatori } from '@/components/vazifa/vazifa-qatori'
import { InlineQoshish } from '@/components/vazifa/inline-qoshish'
import { useT } from '@/components/app/til-provayder'
import { PapkaOynasi } from '@/components/papka/papka-oynasi'
import {
  usePapkaOchirish,
  usePapkaYangilash,
  usePapkalar,
} from '@/lib/queries/papkalar'
import {
  useBolimOchirish,
  useBolimYangilash,
  useBolimYaratish,
  useBolimlar,
  useBolimlarniTartiblash,
} from '@/lib/queries/bolimlar'
import {
  usePapkaVazifalari,
  useVazifaYangilash,
  useVazifalarniTartiblash,
} from '@/lib/queries/vazifalar'
import { SurishTutqichi, useSurilma } from '@/components/ui/surilma'
import {
  BOLIMSIZ,
  BolimElementi,
  BolimlarGuruhi,
  PapkaSurish,
  PapkaVazifaRoyxati,
  useRoyxatJoyi,
} from '@/components/papka/papka-surish'
import { BolimOynasi } from '@/components/papka/bolim-oynasi'
import { UlashishOynasi } from '@/components/papka/ulashish-oynasi'
import { useFoydalanuvchi } from '@/components/app/foydalanuvchi'
import {
  useMengaUlashilganLoyihalar,
  useMeningRolim,
  useUlashilganlar,
} from '@/lib/queries/ulashish'
import { HavolaliMatn } from '@/components/ui/havolali-matn'
import { IzohMaydoni } from '@/components/ui/izoh-maydoni'
import { guruhIchidaKochir, tartibOzgarishlari } from '@/lib/tartib'
import { papkaIkonkasi } from '@/lib/papka-stillari'
import {
  LOYIHA_HOLATLARI,
  loyihalarniGuruhla,
  type Guruhlar,
  type LoyihaHolati,
} from '@/lib/loyiha-guruhlari'
import { iyerarxiya, qolTartibi, subtasklar } from '@/lib/vazifa-yordam'
import type { MatnKaliti } from '@/lib/i18n'
import { PAPKA_ZAXIRA_ID } from '@/lib/yollar'
import type { Section, Task } from '@/types/vazifalar'
import { useOrqagaYopish } from '@/lib/orqaga'
import { useAdminHolati } from '@/lib/queries/admin'

/**
 * `id` sahifadan PROP sifatida emas, shu yerda olinadi. Veb'da u
 * manzilning o'zida (`/papka/<id>`). Appda (Capacitor statik eksporti)
 * build paytida faqat `/papka/_/` sahifasi bor, shuning uchun ID
 * so'rov parametrida keladi: `/papka/_/?id=<id>` (lib/yollar.ts).
 */
export function PapkaKorinishi() {
  const { id: yolId } = useParams<{ id: string }>()
  const soroqId = useSearchParams().get('id')
  // Appda: `/papka/_/?id=<id>` (izoh: lib/yollar.ts)
  const papkaId = yolId === PAPKA_ZAXIRA_ID ? (soroqId ?? '') : yolId
  const router = useRouter()
  const { korsat } = useToast()
  // Hook erta `return` dan OLDIN chaqirilishi shart — papka
  // topilmaganda komponent shartli ravishda qaytadi
  const t = useT()
  const { samarali } = useTarif()

  const { data: papkalar, isPending: papkalarYuklanmoqda } = usePapkalar()
  const { data: oziningBolimlari, isPending: bolimlarYuklanmoqda } = useBolimlar(papkaId)
  const {
    data: oziningVazifalari,
    isPending: vazifalarYuklanmoqda,
    isError,
    refetch,
  } = usePapkaVazifalari(papkaId)

  const yangilash = usePapkaYangilash()
  const ochirish = usePapkaOchirish()
  const bolimYaratish = useBolimYaratish(papkaId)
  const bolimTartibi = useBolimlarniTartiblash(papkaId)
  const vazifaYangilash = useVazifaYangilash()
  const vazifaTartibi = useVazifalarniTartiblash()

  const [menyuOchiq, setMenyuOchiq] = useState(false)
  useOrqagaYopish(menyuOchiq, () => setMenyuOchiq(false))
  const [tahrirOchiq, setTahrirOchiq] = useState(false)
  const [ochirishOchiq, setOchirishOchiq] = useState(false)
  const [yangiBolim, setYangiBolim] = useState(false)
  const [bolimNomi, setBolimNomi] = useState('')
  const [bolimIzohi, setBolimIzohi] = useState('')
  const [ulashishOchiq, setUlashishOchiq] = useState(false)
  const men = useFoydalanuvchi()
  const ulashilganlar = useUlashilganlar()
  const mengaUlashilgan = useMengaUlashilganLoyihalar()
  const meningRolim = useMeningRolim(papkaId)

  const papka = papkalar?.find((p) => p.id === papkaId)
  /*
    Loyihalar sahifasida menga ULASHILGAN loyihalar ham ko'rinadi
    (ular boshqa odamning Loyihalar papkasida turadi). Ular o'zimnikilar
    bilan bir ro'yxatga qo'shiladi; vazifa qo'shish esa har bir loyiha
    o'z papkasiga (`bolim.folder_id`) yozadi.
  */
  const ulashilganniQosh = Boolean(papka?.is_projects && papka.user_id === men.id)
  const bolimlar = ulashilganniQosh && oziningBolimlari
    ? [...oziningBolimlari, ...mengaUlashilgan.bolimlar]
    : oziningBolimlari
  const vazifalar = ulashilganniQosh && oziningVazifalari
    ? [...oziningVazifalari, ...mengaUlashilgan.vazifalar]
    : oziningVazifalari
  /** Papka menga ulashilgan (egasi boshqa odam) */
  const begonaPapka = Boolean(papka && papka.user_id !== men.id)
  /** Papka menga faqat KO'RISH uchun ulashilgan — tahrirlash tugmalari yashiriladi */
  const faqatKorish = meningRolim === 'koruvchi'
  const papkaUlashilganmi = Boolean(papka && ulashilganlar.papkalar.has(papka.id))
  const yuklanmoqda =
    papkalarYuklanmoqda || bolimlarYuklanmoqda || vazifalarYuklanmoqda

  if (!yuklanmoqda && !papka) {
    return (
      <Sahifa sarlavha={t('papka.topilmadi')}>
        <BoshHolat
          ikonka={ListChecks}
          sarlavha={t('papka.yoq')}
          matn={t('papka.yoqMatn')}
          harakat={{
            matn: t('papka.boshgaQaytish'),
            bajar: () => router.push('/jarayonda'),
          }}
        />
      </Sahifa>
    )
  }

  const { otalar, bolalar } = iyerarxiya(vazifalar ?? [])
  const ochiqSoni = otalar.filter((v) => v.status !== 'done').length

  /*
    Bajarilgan ishlar papka va loyihalarda KO'RSATILMAYDI.

    Nega: ular to'planib borgani sari ro'yxat uzayib, hali
    qilinmagan ish ko'zdan yo'qoladi -- papkaning butun foydasi
    shunda edi. Tugagan ish esa endi harakat talab qilmaydi,
    uning o'rni Hisobot sahifasida.

    MUHIM: faqat KO'RINISH filtrlanadi. Sonlar (nechtadan nechta
    bajarildi, qancha qoldi) to'liq ro'yxatdan hisoblanadi.
  */
  /*
    Tartib — QO'LDA (`qolTartibi`): vazifani surib joyini o'zgartirish
    mumkin. Hech surilmagan ro'yxat avvalgidek muhimlik bo'yicha turadi.
  */
  const bolimsiz = qolTartibi(
    otalar.filter((v) => v.section_id === null && v.status !== 'done')
  )
  const bolimBoyicha = (bolim: Section) =>
    qolTartibi(otalar.filter((v) => v.section_id === bolim.id))

  const Ikonka = papkaIkonkasi(papka?.icon ?? null, papka?.is_inbox)
  /** Loyihalar papkasida "bo'lim" aslida loyiha — nomlanishi boshqa */
  const loyihalarmi = Boolean(papka?.is_projects)

  const xato = () => korsat({ matn: t('umumiy.saqlanmadi'), tone: 'xato' })

  /*
    Surish uchun: har bir ro'yxatda KO'RINADIGAN (bajarilmagan) vazifalar.
    Vazifa shu ro'yxatlar orasida — bo'limdan bo'limga — sudrab o'tkaziladi.
  */
  const royxatlar = new Map<string, Task[]>([
    [BOLIMSIZ, bolimsiz],
    ...(bolimlar ?? []).map(
      (b) => [b.id, bolimBoyicha(b).filter((v) => v.status !== 'done')] as [string, Task[]]
    ),
  ])

  /*
    Loyihalar holat bo'yicha guruhlanadi (jarayonda/rejada/bajarilgan);
    loyiha faqat o'z guruhi ichida suriladi. Oddiy papkada — bitta guruh.
  */
  const loyihaGuruhlari: Guruhlar<Section> | null = loyihalarmi
    ? loyihalarniGuruhla(bolimlar ?? [], (b) => {
        const v = bolimBoyicha(b)
        return { jami: v.length, bajarilgan: v.filter((x) => x.status === 'done').length }
      })
    : null
  const bolimGuruhlari = loyihaGuruhlari
    ? LOYIHA_HOLATLARI.map((h) => loyihaGuruhlari[h].map((b) => b.id))
    : [(bolimlar ?? []).map((b) => b.id)]
  const bolimNomlari = new Map((bolimlar ?? []).map((b) => [b.id, b.name]))

  /** Bo'lim/loyiha surilganda — butun ro'yxat zich qayta raqamlanadi */
  function bolimlarniTartibla(guruh: string[]) {
    const xarita = new Map((bolimlar ?? []).map((b) => [b.id, b]))
    const yangiGuruh = guruh.map((id) => xarita.get(id)).filter((b): b is Section => Boolean(b))
    const ozgarishlar = tartibOzgarishlari(guruhIchidaKochir(bolimlar ?? [], yangiGuruh))
    if (ozgarishlar.length > 0) bolimTartibi.mutate(ozgarishlar, { onError: xato })
  }

  /**
   * Vazifa qo'yildi. Boshqa bo'limga o'tgan bo'lsa — bo'limi va o'rni
   * BITTA yozuvda (aks holda bir lahza eski o'rnida "sakrab" turardi),
   * qolganlarning tartibi — alohida. Kichik vazifalar ota bilan birga
   * ko'chadi (baza triggeri).
   */
  function vazifaJoyi(vazifa: Task, konteyner: string, tartib: Task[]) {
    const bolimId = konteyner === BOLIMSIZ ? null : konteyner
    const ozgarishlar = tartibOzgarishlari(tartib)
    if ((vazifa.section_id ?? null) !== bolimId) {
      vazifaYangilash.mutate(
        {
          id: vazifa.id,
          mijozVaqti: new Date().toISOString(),
          section_id: bolimId,
          sort_order: tartib.findIndex((v) => v.id === vazifa.id),
        },
        { onError: xato }
      )
      const qolgan = ozgarishlar.filter((o) => o.id !== vazifa.id)
      if (qolgan.length > 0) vazifaTartibi.mutate(qolgan, { onError: xato })
      korsat({
        matn: t('vazifa.kochirildi', {
          joy: bolimId ? (bolimNomlari.get(bolimId) ?? '') : (papka?.name ?? ''),
        }),
        tone: 'muvaffaqiyat',
      })
    } else if (ozgarishlar.length > 0) {
      vazifaTartibi.mutate(ozgarishlar, { onError: xato })
    }
  }

  function qator(v: Task) {
    return (
      <VazifaQatori
        key={v.id}
        vazifa={v}
        subtasklar={subtasklar(bolalar, v.id)}
      />
    )
  }

  async function arxivla() {
    if (!papka) return
    try {
      await yangilash.mutateAsync({ id: papka.id, is_archived: true })
      korsat({ matn: t('papka.arxivlandi'), tone: 'muvaffaqiyat' })
      router.push('/jarayonda')
    } catch {
      korsat({ matn: t('papka.arxivlanmadi'), tone: 'xato' })
    }
  }

  async function papkaniOchir() {
    if (!papka) return
    try {
      await ochirish.mutateAsync(papka.id)
      korsat({ matn: t('papka.ochirildi'), tone: 'muvaffaqiyat' })
      router.push('/jarayonda')
    } catch {
      korsat({ matn: t('vazifa.ochirilmadi'), tone: 'xato' })
    }
  }

  function bolimQoshishniYop() {
    setBolimNomi('')
    setBolimIzohi('')
    setYangiBolim(false)
  }

  async function bolimQosh() {
    const nom = bolimNomi.trim()
    const izoh = bolimIzohi.trim() || null
    bolimQoshishniYop()
    if (!nom) return
    try {
      await bolimYaratish.mutateAsync({ folder_id: papkaId, name: nom, izoh })
    } catch {
      korsat({ matn: t('papka.bolimQoshilmadi'), tone: 'xato' })
    }
  }

  /*
    Yangi bo'lim/loyiha qo'shish qatori.

    Loyihalar papkasida bu BIRINCHI bo'lib ko'rsatiladi (pastda emas):
    avval loyiha nomlanadi, ANDAN KEYIN uning ichiga vazifa qo'shish
    imkoniyati chiqadi — aksincha emas. Oddiy papkada esa bo'lim
    ro'yxat oxirida qo'shiladi, chunki u yerda bo'lim shunchaki mavzu,
    tartib ahamiyatsiz.
  */
  /*
    Loyihalar papkasida yangi loyiha OYNADA qo'shiladi (tahrirlashdagi
    kabi: nom, izoh, havola birdaniga). Oddiy papkada bo'lim — avvalgidek
    joyida, faqat nom bilan: u yerda bo'lim shunchaki mavzu.
  */
  const yangiBolimBlok = yangiBolim && !loyihalarmi ? (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        bolimQosh()
      }}
      className="mt-2 rounded-xl bg-surface p-2 shadow-card"
    >
      <input
        value={bolimNomi}
        onChange={(e) => setBolimNomi(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') bolimQoshishniYop()
        }}
        placeholder={loyihalarmi ? t('papka.loyihaNomi') : t('papka.bolimNomi')}
        maxLength={120}
        autoFocus
        className="min-h-touch w-full bg-transparent px-2 text-base font-semibold text-text-strong outline-none placeholder:font-normal placeholder:text-text-faint"
      />
      {/*
        Izoh — vazifa qo'shishdagidek nom ostida, kichik va xira
        (ixtiyoriy). Bo'lim sarlavhasi ostida ko'rinadi.
      */}
      <div className="px-2">
        <IzohMaydoni
          qiymat={bolimIzohi}
          onChange={setBolimIzohi}
          onEnter={bolimQosh}
          onEscape={bolimQoshishniYop}
          maxLength={2000}
        />
      </div>
      <div className="flex justify-end gap-2 px-1 pb-1">
        <button
          type="button"
          onClick={bolimQoshishniYop}
          className="min-h-0 cursor-pointer rounded-lg px-3 py-2 text-sm text-text-muted transition hover:bg-surface-muted"
        >
          {t('papka.bekor')}
        </button>
        <button
          type="submit"
          disabled={!bolimNomi.trim()}
          className="min-h-0 cursor-pointer rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-primary-hover disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {t('umumiy.qoshish')}
        </button>
      </div>
    </form>
  ) : (
    <button
      type="button"
      onClick={() => setYangiBolim(true)}
      className="group mt-2 flex min-h-touch w-full cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-border-subtle bg-surface px-4 py-3 text-left transition hover:border-brand-primary hover:bg-brand-soft hover:shadow-card"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-onsoft transition group-hover:bg-brand-primary group-hover:text-white">
        <Plus className="size-5" aria-hidden />
      </span>
      <span className="text-base font-semibold text-text-muted transition group-hover:text-brand-onsoft">
        {loyihalarmi ? t('papka.loyihaQoshish') : t('papka.bolimQoshish')}
      </span>
    </button>
  )

  return (
    <Sahifa
      sarlavha={papka?.name ?? '…'}
      tavsif={
        (ochiqSoni > 0 ? t('papka.ochiqSoni', { n: ochiqSoni }) : t('papka.ochiqYoq')) +
        (faqatKorish ? ` · ${t('ulashish.faqatKorish')}` : '')
      }
      belgi={
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: (papka?.color ?? '#9ca3af') + '1a' }}
        >
          <Ikonka
            className="size-5"
            style={{ color: papka?.color }}
            aria-hidden
          />
        </span>
      }
      harakat={
        /*
          Loyihalar papkasi tizimniki: nomi, izohi, arxivlash va o'chirish
          yo'q (u o'zini yuqoridagi tanishtiruv kartasi bilan izohlaydi) —
          menyuda biror amal qolmaydi, shuning uchun tugmaning o'zi ham yo'q.
        */
        papka && !papka.is_projects && (
          <div className="relative flex items-center gap-1">
            {/* Ulashilgan papka belgisi — bosilsa ishtirokchilar oynasi */}
            {papkaUlashilganmi && (
              <button
                type="button"
                onClick={() => setUlashishOchiq(true)}
                title={t('ulashish.belgi')}
                aria-label={t('ulashish.menyu')}
                className="flex size-11 min-h-0 items-center justify-center rounded-xl text-brand-onsoft transition hover:bg-surface-muted"
              >
                <Users className="size-5" aria-hidden />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMenyuOchiq((v) => !v)}
              aria-label={t('papka.menyu')}
              aria-expanded={menyuOchiq}
              className="flex size-11 min-h-0 items-center justify-center rounded-xl text-text-muted transition hover:bg-surface-muted"
            >
              <EllipsisVertical className="size-5" aria-hidden />
            </button>

            {menyuOchiq && (
              <>
                <button
                  type="button"
                  aria-label={t('papka.menyuniYopish')}
                  onClick={() => setMenyuOchiq(false)}
                  className="fixed inset-0 z-10 min-h-0 cursor-default"
                />
                <div className="absolute top-full right-0 z-20 mt-1 w-56 overflow-hidden rounded-xl border border-border-subtle bg-surface py-1 shadow-float">
                  {!faqatKorish && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenyuOchiq(false)
                        setTahrirOchiq(true)
                      }}
                      className="flex w-full min-h-touch items-center gap-3 px-4 text-sm text-text-strong transition hover:bg-surface-muted"
                    >
                      <Pencil className="size-4" aria-hidden />
                      {t('papka.tahrirlash')}
                    </button>
                  )}

                  {/* Ulashish — Todoist'dagidek: papka menyusida, Kiruvchidan tashqari */}
                  {!papka.is_inbox && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenyuOchiq(false)
                        setUlashishOchiq(true)
                      }}
                      className="flex w-full min-h-touch items-center gap-3 px-4 text-sm text-text-strong transition hover:bg-surface-muted"
                    >
                      <Users className="size-4" aria-hidden />
                      {t('ulashish.menyu')}
                    </button>
                  )}

                  {/*
                    Kiruvchi papkani arxivlash va o'chirish mumkin emas.
                    Menga ulashilgan papkani ham — bu faqat egasining ishi
                    (chiqib ketish Ulashish oynasida).
                  */}
                  {!papka.is_inbox && !papka.is_projects && !begonaPapka && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMenyuOchiq(false)
                          arxivla()
                        }}
                        className="flex w-full min-h-touch items-center gap-3 px-4 text-sm text-text-strong transition hover:bg-surface-muted"
                      >
                        <Archive className="size-4" aria-hidden />
                        {t('papka.arxivlash')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenyuOchiq(false)
                          setOchirishOchiq(true)
                        }}
                        className="flex w-full min-h-touch items-center gap-3 px-4 text-sm text-danger transition hover:bg-danger-soft"
                      >
                        <Trash2 className="size-4" aria-hidden />
                        {t('umumiy.ochirish')}
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        )
      }
    >
      {yuklanmoqda ? (
        <Yuklanmoqda />
      ) : isError ? (
        <XatoHolati qayta={() => refetch()} />
      ) : (
        <div data-surish-hudud="papka">
        <PapkaSurish
          royxatlar={royxatlar}
          bolimGuruhlari={bolimGuruhlari}
          bolimNomlari={bolimNomlari}
          bolimsizgaRuxsat={!loyihalarmi}
          onVazifaJoyi={vazifaJoyi}
          onBolimTartib={bolimlarniTartibla}
        >
          {/* Papka izohi — Todoist'dagidek nom ostida */}
          {!loyihalarmi && papka?.izoh?.trim() && (
            <p className="-mt-3 mb-5 px-1 text-sm leading-relaxed break-words whitespace-pre-line text-text-muted md:text-base">
              <HavolaliMatn matn={papka.izoh.trim()} />
            </p>
          )}

          {/*
            Loyihalar papkasi nima uchun boshqacha ekanini bir marta
            tushuntiramiz. U hammada sukut bo'yicha turadi, lekin
            oddiy papkadan farqi hech qayerda aytilmagandi — odam
            uni shunchaki yana bitta papka deb o'ylardi.
          */}
          {loyihalarmi && (
            <div className="mb-5 flex items-start gap-4 rounded-2xl bg-brand-soft px-5 py-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-primary">
                <FolderKanban className="size-5 text-white" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-text-strong">
                  {t('loyiha.bolimi')}
                  {(bolimlar?.length ?? 0) > 0 && (
                    <span className="ml-2 font-normal text-text-muted">
                      {t('loyiha.soni', { son: bolimlar?.length ?? 0 })}
                    </span>
                  )}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-text-muted">
                  {t('loyiha.izoh')}
                </p>
              </div>
            </div>
          )}

          {loyihalarmi ? (
            <>
              {/*
                1. Loyiha qo'shish — BIRINCHI. Avval loyiha nomlanadi,
                ANDAN KEYIN uning ichiga vazifa qo'shish imkoniyati
                chiqadi (har bir loyiha kartasining o'zida). Bitta
                vazifani loyihasiz, papka ichiga shunchaki "osilgan"
                holda qo'shish endi mumkin emas — yolg'iz vazifa
                loyiha emas.
              */}
              {/* Oddiy kunda yangi loyiha ochilmaydi (bazada ham to'siq bor) —
                  mavjudlari esa ko'rinib turadi: ma'lumot o'chmaydi, qulflanadi */}
              {samarali ? yangiBolimBlok : (
                <div className="mb-7">
                  <TarifQulfiKartasi imkoniyat="loyiha" />
                </div>
              )}

              {/* 2. Mavjud loyihalar — holati bo'yicha guruhlangan */}
              {loyihaGuruhlari && (
                <LoyihalarRoyxati
                  guruhlar={loyihaGuruhlari}
                  papkaId={papkaId}
                  bolimVazifalari={bolimBoyicha}
                  qator={qator}
                />
              )}

              {/*
                3. Eski, loyihasiz qolib ketgan vazifalar — faqat
                mavjud bo'lsa ko'rsatiladi (ko'rish uchun, qo'shish
                uchun emas: yangisini qo'shish faqat loyiha ichida).
              */}
              {bolimsiz.length > 0 && (
                <section className="mb-7" data-konteyner={BOLIMSIZ} data-ruxsat="0">
                  <h2 className="mb-2 px-1 text-sm font-semibold text-text-muted">
                    {t('papka.loyihasiz')}
                  </h2>
                  <PapkaVazifaRoyxati konteyner={BOLIMSIZ} qator={qator} />
                </section>
              )}

              {(bolimlar?.length ?? 0) === 0 && bolimsiz.length === 0 && (
                <BoshHolat
                  ikonka={ListChecks}
                  sarlavha={t('papka.loyihaYoq')}
                  matn={t('papka.loyihaYoqMatn')}
                />
              )}
            </>
          ) : (
            <>
              {/* Bo'limga tegishli bo'lmagan vazifalar — bo'limdan bu yerga ham sudrasa bo'ladi */}
              <RoyxatQobigi konteyner={BOLIMSIZ} className="mb-7">
                <PapkaVazifaRoyxati konteyner={BOLIMSIZ} qator={qator} />
                {bolimsiz.length === 0 && (
                  bolimlar?.length === 0 &&
                  /*
                    Papkada vazifa bor, lekin hammasi bajarilgan --
                    "bo'sh" deyish noto'g'ri bo'lardi: odam ishlarim
                    qayoqqa ketdi deb o'ylaydi. Shuning uchun alohida
                    xabar va ular qayerdaligi aytiladi.
                  */
                  (otalar.length > 0 ? (
                    <BoshHolat
                      ikonka={CircleCheckBig}
                      sarlavha={t('papka.hammasiBajarildi')}
                      matn={t('papka.hammasiBajarildiMatn')}
                    />
                  ) : papka?.is_inbox ? (
                    <BoshHolat
                      rasm="/illustrations/empty-inbox.svg"
                      sarlavha={t('papka.kiruvchiBosh')}
                      matn={t('papka.boshMatn')}
                    />
                  ) : (
                    <BoshHolat
                      ikonka={ListChecks}
                      sarlavha={t('papka.bosh')}
                      matn={t('papka.boshMatn')}
                    />
                  ))
                )}
                {!faqatKorish && <InlineQoshish papkaId={papkaId} />}
              </RoyxatQobigi>

              {bolimlar && bolimlar.length > 0 && (
                <BolimlarGuruhi idlar={bolimlar.map((b) => b.id)}>
                  {bolimlar.map((bolim) => (
                    <BolimElementi key={bolim.id} id={bolim.id}>
                      <BolimBloki
                        bolim={bolim}
                        papkaId={papkaId}
                        vazifalar={bolimBoyicha(bolim)}
                        qator={qator}
                      />
                    </BolimElementi>
                  ))}
                </BolimlarGuruhi>
              )}

              {/* Yangi bo'lim — oddiy papkada ro'yxat oxirida (ko'ruvchida yo'q) */}
              {!faqatKorish && yangiBolimBlok}
            </>
          )}
        </PapkaSurish>
        </div>
      )}

      {yangiBolim && loyihalarmi && (
        <BolimOynasi papkaId={papkaId} loyihami yop={() => setYangiBolim(false)} />
      )}

      {ulashishOchiq && papka && (
        <UlashishOynasi
          nom={papka.name}
          folderId={papka.id}
          sectionId={null}
          egasiId={papka.user_id}
          yop={() => setUlashishOchiq(false)}
          chiqdi={() => router.push('/bugun')}
        />
      )}

      {tahrirOchiq && papka && (
        <PapkaOynasi papka={papka} yop={() => setTahrirOchiq(false)} />
      )}

      {ochirishOchiq && papka && (
        <Tasdiq
          sarlavha={t('papka.ochirishSarlavha')}
          matn={t('papka.ochirishMatn', { nom: papka.name, n: otalar.length })}
          tasdiqla={papkaniOchir}
          yop={() => setOchirishOchiq(false)}
          bajarilmoqda={ochirish.isPending}
        />
      )}
    </Sahifa>
  )
}

// -------------------------------------------------------------
// Loyihalar ro'yxati — holat bo'yicha uchta guruh
// -------------------------------------------------------------

const GURUH_KALITI: Record<LoyihaHolati, MatnKaliti> = {
  jarayonda: 'loyiha.guruh.jarayonda',
  rejada: 'loyiha.guruh.rejada',
  bajarilgan: 'loyiha.guruh.bajarilgan',
}

/**
 * Loyihalar uch guruhda: jarayondagilar → rejadagilar → bajarilganlar.
 *
 * Guruhlash har chizilishda qaytadan hisoblanadi (keshdagi vazifalar
 * bo'yicha), shuning uchun vazifa bajarilishi bilan loyiha o'zi
 * kerakli guruhga ko'chadi — sahifani yangilash shart emas.
 *
 * `useMemo` ataylab ishlatilmagan: loyihalar soni o'nlab, hisob
 * arzon, bog'liqliklar ro'yxati esa xato manbai bo'lardi.
 */
function LoyihalarRoyxati({
  guruhlar,
  papkaId,
  bolimVazifalari,
  qator,
}: {
  guruhlar: Guruhlar<Section>
  papkaId: string
  bolimVazifalari: (bolim: Section) => Task[]
  qator: (v: Task) => React.ReactNode
}) {
  const t = useT()
  // Tugagan loyihalar sukut bo'yicha yig'ilgan — ular faqat tarix
  const [bajarilganOchiq, setBajarilganOchiq] = useState(false)

  return (
    <>
      {LOYIHA_HOLATLARI.map((holat) => {
        const royxat = guruhlar[holat]
        if (royxat.length === 0) return null

        const yigiladigan = holat === 'bajarilgan'
        const ochiq = !yigiladigan || bajarilganOchiq

        const sarlavha = (
          <>
            <span className="flex-1 text-sm font-semibold text-text-muted">
              {t(GURUH_KALITI[holat])}
            </span>
            <span className="shrink-0 text-sm font-normal text-text-faint">
              {royxat.length}
            </span>
          </>
        )

        return (
          <section key={holat} className="mb-5">
            {yigiladigan ? (
              <button
                type="button"
                onClick={() => setBajarilganOchiq((v) => !v)}
                aria-expanded={ochiq}
                aria-label={t('loyiha.soni', { son: royxat.length })}
                className="mb-2 flex w-full min-h-0 items-center gap-2 rounded-lg px-1 py-2 text-left transition hover:bg-surface-muted"
              >
                <ChevronDown
                  className={`size-4 shrink-0 text-text-faint transition ${
                    ochiq ? '' : '-rotate-90'
                  }`}
                  aria-hidden
                />
                {sarlavha}
              </button>
            ) : (
              <div className="mb-2 flex items-center gap-2 px-1 py-2">
                {sarlavha}
              </div>
            )}

            {/*
              Loyiha faqat O'Z guruhi ichida suriladi: guruh holatdan
              kelib chiqadi (jarayonda/rejada/bajarilgan), surish bilan
              o'zgarmaydi. Umumiy tartibda esa boshqa guruhdagilar
              o'z o'rnida qoladi (`guruhIchidaKochir`).
            */}
            {ochiq && (
              <BolimlarGuruhi idlar={royxat.map((b) => b.id)}>
                {royxat.map((bolim) => (
                  <BolimElementi key={bolim.id} id={bolim.id}>
                    <BolimBloki
                      bolim={bolim}
                      papkaId={papkaId}
                      vazifalar={bolimVazifalari(bolim)}
                      qator={qator}
                      loyihami
                    />
                  </BolimElementi>
                ))}
              </BolimlarGuruhi>
            )}
          </section>
        )
      })}
    </>
  )
}

// -------------------------------------------------------------
// Bo'lim bloki
// -------------------------------------------------------------

/** Foiz bo'yicha rang — Hisobot sahifasidagi bilan bir xil shkala */
function foizRangi(foiz: number): string {
  if (foiz >= 80) return '#10b981'
  if (foiz >= 40) return '#d97706'
  return '#dc2626'
}

function BolimBloki({
  bolim,
  papkaId,
  vazifalar,
  qator,
  loyihami = false,
}: {
  bolim: Section
  papkaId: string
  vazifalar: Task[]
  qator: (v: Task) => React.ReactNode
  /** Loyihalar papkasida bo'lim = loyiha; progress ko'rsatiladi */
  loyihami?: boolean
}) {
  const t = useT()
  const yangilash = useBolimYangilash(papkaId)
  const ochirish = useBolimOchirish(papkaId)
  const { korsat } = useToast()
  const surish = useSurilma()

  const joy = useRoyxatJoyi(bolim.id, bolim.is_collapsed)

  const [menyuOchiq, setMenyuOchiq] = useState(false)
  useOrqagaYopish(menyuOchiq, () => setMenyuOchiq(false))
  const [oynaOchiq, setOynaOchiq] = useState(false)
  const [ochirishOchiq, setOchirishOchiq] = useState(false)
  const [ulashishOchiq, setUlashishOchiq] = useState(false)
  const men = useFoydalanuvchi()
  const ulashilganlar = useUlashilganlar()
  /** Loyiha menga ulashilgan — uni faqat egasi o'chiradi */
  const begonaLoyiha = bolim.user_id !== men.id
  // Ko'ruvchi: loyiha bo'lsa — loyiha ulashishidagi, oddiy bo'lim bo'lsa — papkaniki
  const loyihaRoli = useMeningRolim(bolim.folder_id, bolim.id)
  const papkaRoli = useMeningRolim(bolim.folder_id)
  const faqatKorish = (loyihami ? loyihaRoli : papkaRoli) === 'koruvchi'
  const loyihaUlashilganmi = loyihami && ulashilganlar.loyihalar.has(bolim.id)

  const yopiq = bolim.is_collapsed
  /*
    Admin uchun maxsus loyiha: nomi statistika sahifasini ochadi.
    Bog'lanish ID bo'yicha va faqat serverdan keladi (admins jadvali) —
    oddiy foydalanuvchida bu yerda hech narsa o'zgarmaydi. So'rov faqat
    Loyihalar papkasida yuboriladi va barcha kartalar uchun bitta.
  */
  const adminHolati = useAdminHolati(loyihami)
  const statistikaLoyihasimi =
    loyihami &&
    adminHolati.data?.admin === true &&
    adminHolati.data.stats_loyiha_id === bolim.id
  // Sonlar BARCHA vazifalardan hisoblanadi...
  const ochiqSoni = vazifalar.filter((v) => v.status !== 'done').length
  const jami = vazifalar.length
  const bajarilgan = jami - ochiqSoni
  const foiz = jami === 0 ? 0 : Math.round((bajarilgan / jami) * 100)

  return (
    /*
      Loyiha alohida kartada — chegara, fon va soya bilan.

      Nega: loyihalar bir ro'yxatda ketma-ket turganda qaysi vazifa
      qaysi loyihaga tegishli ekani ko'rinmasdi; progress chizig'i ham
      yuqoridagi loyihanikimi yoki pastdagisinikimi — ajratib
      bo'lmasdi. Oddiy bo'limlar esa kartaga o'ralmaydi: ular bitta
      papka ichidagi guruhlar, ularni bir-biridan ajratish shart emas
      va karta ortiqcha "shovqin" qo'shardi.
    */
    <section
      ref={(el) => {
        surish?.tugunRef(el)
        // Butun blok vazifa qabul qiladi — yig'ilgan bo'limga ham tashlasa bo'ladi
        joy.ref(el)
      }}
      style={surish?.uslub}
      data-konteyner={bolim.id}
      className={`${
        loyihami
          ? // `shadow-raised` ataylab kuchliroq: o'lchab ko'rilganda
            // yorug' mavzuda chegara fondan atigi 1.16 farq qiladi —
            // bu odatiy karta uchun yetarli, lekin loyihalar
            // bir-biridan aniq ajralib turishi kerak, shuning uchun
            // asosiy ajratuvchi vazifani soya bajaradi.
            'mb-5 rounded-2xl border border-border-subtle bg-surface p-3 shadow-raised md:p-4'
          : 'mb-7 rounded-2xl'
      } ${surish?.surilmoqda ? 'bg-surface shadow-float ring-2 ring-brand-primary/40' : ''} ${
        joy.ustida ? 'ring-2 ring-brand-primary/60' : ''
      } transition-shadow`}
    >
      {/*
        Sarlavha qatori — bo'lim/loyihani shu yerdan ushlab suriladi.
        Ichidagi vazifalar o'z ro'yxatida alohida suriladi.
      */}
      <div
        {...surish?.tinglovchilar}
        className={`group relative mb-2 flex items-center gap-1 px-1 ${surish ? 'surilma' : ''}`}
      >
        <SurishTutqichi
          className={`absolute top-1/2 size-6 -translate-y-1/2 group-hover:opacity-100 ${
            loyihami ? '-left-3 md:-left-4' : '-left-6'
          }`}
        />
        <button
          type="button"
          onClick={(e) => {
            // Faqat ro'yxatni ochadi/yopadi — statistika havolasiga
            // (yoki kelajakda kartaga qo'yiladigan bosish amaliga) o'tmasin
            e.stopPropagation()
            yangilash.mutate({ id: bolim.id, is_collapsed: !yopiq })
          }}
          aria-expanded={!yopiq}
          aria-label={yopiq ? t('papka.ochish') : t('umumiy.yopish')}
          className="flex size-8 min-h-0 items-center justify-center rounded-lg text-text-faint transition hover:bg-surface-muted"
        >
          <ChevronDown
            className={`size-4 transition ${yopiq ? '-rotate-90' : ''}`}
            aria-hidden
          />
        </button>

        {statistikaLoyihasimi ? (
          <h2 className="min-w-0 flex-1 text-sm font-semibold text-text-strong">
            <Link
              href="/admin/stats"
              title={t('admin.loyihaHavolasi')}
              className="inline-flex max-w-full items-center gap-1.5 rounded-md decoration-brand-accent underline-offset-4 transition hover:text-brand-onsoft hover:underline"
            >
              <span className="truncate">{bolim.name}</span>
              <BarChart3
                className="size-4 shrink-0 text-brand-accent"
                aria-label={t('admin.sarlavha')}
              />
            </Link>
            <span className="ml-2 font-normal text-text-faint">
              {ochiqSoni}
            </span>
          </h2>
        ) : (
          <h2 className="flex-1 text-sm font-semibold text-text-strong">
            {bolim.name}
            {loyihaUlashilganmi && (
              <Users
                className="ml-1.5 inline size-3.5 align-[-2px] text-brand-onsoft"
                aria-label={t('ulashish.belgi')}
              />
            )}
            <span className="ml-2 font-normal text-text-faint">
              {ochiqSoni}
            </span>
          </h2>
        )}

        {/*
          Loyihaga ulangan havola — nomi emas, alohida "o'tish" tugmasi:
          nomni bosish (yoki ushlab surish) bilan adashib ochilmasin.
        */}
        {loyihami && bolim.havola && (
          <a
            href={bolim.havola}
            target="_blank"
            rel="noopener noreferrer"
            draggable={false}
            aria-label={`${t('loyiha.otish')}: ${bolim.havola}`}
            title={`${t('loyiha.otish')}: ${bolim.havola}`}
            className="flex size-8 min-h-0 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-onsoft transition hover:bg-brand-primary hover:text-white"
          >
            <ArrowUpRight className="size-4" aria-hidden />
          </a>
        )}

        {/* Loyiha bajarilish darajasi — sarlavha yonida */}
        {loyihami && jami > 0 && (
          <span
            className="shrink-0 text-xs font-semibold"
            style={{ color: foizRangi(foiz) }}
          >
            {foiz}%
          </span>
        )}

        {/* Ko'ruvchida oddiy bo'lim menyusida biror amal qolmaydi */}
        {!(faqatKorish && !loyihami) && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenyuOchiq((v) => !v)}
            aria-label={t('papka.bolimMenyu')}
            className="flex size-8 min-h-0 items-center justify-center rounded-lg text-text-faint transition hover:bg-surface-muted"
          >
            <EllipsisVertical className="size-4" aria-hidden />
          </button>

          {menyuOchiq && (
            <>
              <button
                type="button"
                aria-label={t('papka.menyuniYopish')}
                onClick={() => setMenyuOchiq(false)}
                className="fixed inset-0 z-10 min-h-0 cursor-default"
              />
              <div className="absolute right-0 z-20 mt-1 w-56 overflow-hidden rounded-xl border border-border-subtle bg-surface py-1 shadow-float">
                {!faqatKorish && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenyuOchiq(false)
                      setOynaOchiq(true)
                    }}
                    className="flex w-full min-h-touch items-center gap-3 px-4 text-sm text-text-strong transition hover:bg-surface-muted"
                  >
                    <Pencil className="size-4" aria-hidden />
                    {t('bolim.tahrirlash')}
                  </button>
                )}
                {/* Loyihani alohida ulashish (oddiy bo'lim — papka bilan birga ulashiladi) */}
                {loyihami && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenyuOchiq(false)
                      setUlashishOchiq(true)
                    }}
                    className="flex w-full min-h-touch items-center gap-3 px-4 text-sm text-text-strong transition hover:bg-surface-muted"
                  >
                    <Users className="size-4" aria-hidden />
                    {t('ulashish.menyu')}
                  </button>
                )}
                {!begonaLoyiha && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenyuOchiq(false)
                      setOchirishOchiq(true)
                    }}
                    className="flex w-full min-h-touch items-center gap-3 px-4 text-sm text-danger transition hover:bg-danger-soft"
                  >
                    <Trash2 className="size-4" aria-hidden />
                    {t('umumiy.ochirish')}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
        )}
      </div>

      {/* Izoh — bo'lim/loyiha nima haqida (Todoist'dagidek sarlavha ostida) */}
      {bolim.izoh?.trim() && (
        <p className="-mt-1 mb-3 pr-1 pl-10 text-sm leading-relaxed break-words whitespace-pre-line text-text-muted">
          <HavolaliMatn matn={bolim.izoh.trim()} />
        </p>
      )}

      {/* Loyiha progressi — Zeygarnik: qolgan ishlar soni ta'kidlanadi */}
      {loyihami && jami > 0 && (
        <div className="mb-3 px-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${foiz}%`, backgroundColor: foizRangi(foiz) }}
            />
          </div>
          <p className="mt-1 text-xs text-text-faint">
            {ochiqSoni === 0
              ? `Tugallandi — ${jami} ta ishning hammasi bajarildi`
              : `${bajarilgan}/${jami} ta bajarildi · yana ${ochiqSoni} ta qoldi`}
          </p>
        </div>
      )}

      {!yopiq && (
        <>
          <PapkaVazifaRoyxati konteyner={bolim.id} qator={qator} />
          {/* bolim.folder_id: ulashilgan loyiha egasining papkasida turadi */}
          {!faqatKorish && <InlineQoshish papkaId={bolim.folder_id} bolimId={bolim.id} />}
        </>
      )}

      {oynaOchiq && (
        <BolimOynasi
          bolim={bolim}
          papkaId={papkaId}
          loyihami={loyihami}
          yop={() => setOynaOchiq(false)}
        />
      )}

      {ulashishOchiq && (
        <UlashishOynasi
          nom={bolim.name}
          folderId={bolim.folder_id}
          sectionId={bolim.id}
          egasiId={bolim.user_id}
          yop={() => setUlashishOchiq(false)}
        />
      )}

      {ochirishOchiq && (
        <Tasdiq
          sarlavha={loyihami ? t('papka.loyihaniOchirish') : t('papka.bolimniOchirish')}
          matn={t(loyihami ? 'papka.loyihaOchirishMatn' : 'papka.bolimOchirishMatn', { nom: bolim.name, n: vazifalar.length })}
          tasdiqla={async () => {
            try {
              await ochirish.mutateAsync(bolim.id)
              setOchirishOchiq(false)
            } catch {
              korsat({
                matn: t('vazifa.ochirilmadi'),
                tone: 'xato',
              })
            }
          }}
          yop={() => setOchirishOchiq(false)}
          bajarilmoqda={ochirish.isPending}
        />
      )}
    </section>
  )
}

/** "Bo'limsiz" bloki — boshqa bo'limdan vazifa shu yerga ham tashlanadi */
function RoyxatQobigi({
  konteyner,
  className = '',
  children,
}: {
  konteyner: string
  className?: string
  children: React.ReactNode
}) {
  const joy = useRoyxatJoyi(konteyner)
  return (
    <section
      ref={joy.ref}
      data-konteyner={konteyner}
      className={`${className} rounded-2xl transition-shadow ${joy.ustida ? 'ring-2 ring-brand-primary/60' : ''}`}
    >
      {children}
    </section>
  )
}
