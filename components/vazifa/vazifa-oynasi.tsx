'use client'

import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Check, CornerDownRight, Trash2 } from 'lucide-react'
import { Oyna } from '@/components/ui/oyna'
import { IzohMaydoni } from '@/components/ui/izoh-maydoni'
import { KalitMaydon } from '@/components/vazifa/kalit-maydon'
import { SanaTanlagich } from '@/components/ui/sana-tanlagich'
import { Tanlagich } from '@/components/ui/tanlagich'
import { Tasdiq } from '@/components/ui/tasdiq'
import { useToast } from '@/components/ui/toast'
import { useT } from '@/components/app/til-provayder'
import { MuhimlikTanlagich } from '@/components/vazifa/muhimlik-tanlagich'
import { FoizTanlagich } from '@/components/vazifa/foiz-tanlagich'
import {
  ENG_CHUQUR,
  KichikVazifalar,
  useKichikVazifalar,
  useOtaVazifa,
  useVazifaChuqurligi,
} from '@/components/vazifa/kichik-vazifalar'
import { VazifaQatori } from '@/components/vazifa/vazifa-qatori'
import { useFaolPapkalar } from '@/lib/queries/papkalar'
import { useBolimlar } from '@/lib/queries/bolimlar'
import { useMasulNomzodlari } from '@/lib/queries/ulashish'
import { useFoydalanuvchi } from '@/components/app/foydalanuvchi'
import { kalit } from '@/lib/queries/keys'
import { ijroHolati, ijrochilarRoyxati, ijrochilarUstuniBormi } from '@/lib/ijrochilar'
import {
  useVazifaOchirish,
  useVazifaYangilash,
  useVazifaYaratish,
} from '@/lib/queries/vazifalar'
import { bugunISO, vaqtMatni } from '@/lib/sana'
import { yangiId } from '@/lib/id'
import { eskidanRrule } from '@/lib/takrorlanish'
import { useKalitSozlar } from '@/lib/kalit-sozlar/use-kalit-sozlar'
import type { Task, TaskPriority } from '@/types/vazifalar'

/**
 * Vazifa oynasi — ikkala holatda ham ishlaydi:
 *  - `vazifa` berilmasa: yangi vazifa qo'shish
 *  - `vazifa` berilsa: mavjudini tahrirlash (o'chirish tugmasi bilan)
 */
export function VazifaOynasi({
  vazifa,
  yop,
  defaultDate,
  defaultStatus,
}: {
  vazifa?: Task
  yop: () => void
  /** Yangi vazifa uchun oldindan qo‘yiladigan sana (tahrirlashda e'tiborsiz) */
  defaultDate?: string | null
  /**
   * Yangi vazifa qaysi holatda tug‘ilsin. "Jarayonda" sahifasi buni
   * 'in_progress' qilib beradi — shunda qo‘shilgan ish darhol o‘sha
   * ro‘yxatda paydo bo‘ladi.
   */
  defaultStatus?: Task['status']
}) {
  const tahrir = Boolean(vazifa)
  const subtaskmi = Boolean(vazifa?.parent_id)

  const { data: papkalar } = useFaolPapkalar()
  const yaratish = useVazifaYaratish()
  const yangilash = useVazifaYangilash()
  const ochirish = useVazifaOchirish()
  const { korsat } = useToast()
  const t = useT()

  const kiruvchi = papkalar?.find((p) => p.is_inbox)
  const [tanlanganPapka, setTanlanganPapka] = useState(
    vazifa?.folder_id ?? ''
  )
  const [tanlanganBolim, setTanlanganBolim] = useState(vazifa?.section_id ?? '')
  const [sarlavha, setSarlavha] = useState(vazifa?.title ?? '')
  const [izoh, setIzoh] = useState(vazifa?.description ?? '')
  const [sana, setSana] = useState<string | null>(
    vazifa?.due_date ?? (tahrir ? null : (defaultDate ?? null))
  )
  const [vaqt, setVaqt] = useState<string | null>(
    vazifa?.due_time ? vaqtMatni(vazifa.due_time) : null
  )
  /*
    Takrorlanish RRULE matni sifatida yuritiladi. Eski yozuvlarda
    `rrule` hali bo'sh bo'lishi mumkin (migratsiyagacha ochilgan
    qurilma keshi), shuning uchun eski ustundan o'giriladi.
  */
  const [takrorlanish, setTakrorlanish] = useState<string | null>(
    vazifa?.rrule ?? eskidanRrule(vazifa?.recurrence ?? null)
  )
  /** DTSTART — "N marta" va "shu sanagacha" chegaralari shundan sanaladi */
  const [takrorBoshi, setTakrorBoshi] = useState<string | null>(
    vazifa?.rrule_start ?? vazifa?.due_date ?? null
  )
  const [bajarilgandan, setBajarilgandan] = useState(
    vazifa?.rrule_from_completion ?? false
  )
  const [muhimlik, setMuhimlik] = useState<TaskPriority>(vazifa?.priority ?? 4)
  const [foiz, setFoiz] = useState<number>(vazifa?.progress ?? 0)
  const [masul, setMasul] = useState<string>(vazifa?.masul_id ?? '')
  const [ijrochilar, setIjrochilar] = useState<string[]>(vazifa ? ijrochilarRoyxati(vazifa) : [])
  const [ochirishOchiq, setOchirishOchiq] = useState(false)
  const kichikVazifalar = useKichikVazifalar(vazifa?.id ?? '')
  const kichikBajarilgan = kichikVazifalar.filter((v) => v.status === 'done').length
  const chuqurlik = useVazifaChuqurligi(vazifa)
  const ota = useOtaVazifa(vazifa?.parent_id)

  /*
    Kalit so'zlar: nomga yozilgan "ertaga", "har 15", "p1" kabi
    so'zlar tanilib, tegishli maydonni darhol to'ldiradi va
    saqlashda nomdan olib tashlanadi.
  */
  const { tahlil, bekorQil } = useKalitSozlar(
    sarlavha,
    (o) => {
      if (o.sana !== undefined) setSana(o.sana)
      if (o.vaqt !== undefined) setVaqt(o.vaqt)
      if (o.rrule !== undefined) takrorniOrnat(o.rrule)
      if (o.muhimlik !== undefined) setMuhimlik(o.muhimlik ?? 4)
    },
    vazifa?.title
  )

  /** Kalit so'zlar olib tashlangan nom — aynan shu saqlanadi */
  const tozaNom = tahlil.nom

  const papkaQiymati = tanlanganPapka || kiruvchi?.id || ''
  const bajarilmoqda = yaratish.isPending || yangilash.isPending

  // "Loyihalar" papkasida bo'limlar aslida loyihalar — nomlanishi boshqa
  const tanlanganPapkaLoyihalarmi = Boolean(
    papkalar?.find((p) => p.id === papkaQiymati)?.is_projects
  )
  /*
    Loyihalar papkasida vazifa albatta biror loyihaga tegishli bo'lishi
    kerak — yolg'iz vazifa loyiha emas. Subtask bu talabdan ozod (u
    umuman bo'lim tanlamaydi, doim ota-vazifaning papkasida qoladi).
  */
  const loyihaTanlanmagan =
    !subtaskmi && tanlanganPapkaLoyihalarmi && !tanlanganBolim

  const toliq =
    tozaNom.length > 0 && papkaQiymati.length > 0 && !loyihaTanlanmagan

  const { data: bolimlar } = useBolimlar(subtaskmi ? undefined : papkaQiymati)

  /*
    Mas'ul — faqat ulashilgan papka/loyihada (nomzodlar: egasi va
    tahrirlovchilar). Papka almashtirilsa va tanlangan odam yangi
    papkada bo'lmasa, tanlov o'z-o'zidan "hech kimga" ga qaytadi.
  */
  const { id: men } = useFoydalanuvchi()
  const masulNomzodlari = useMasulNomzodlari(
    papkaQiymati,
    tanlanganBolim || vazifa?.section_id || null
  )
  const masulKorinadi = masulNomzodlari.length > 1
  const masulQiymati = masulNomzodlari.some((h) => h.id === masul) ? masul : ''

  /*
    Bir nechta ijrochi — faqat bazada `ijrochilar` ustuni bo'lsa
    (migratsiya qo'lda qo'llanadi). Bo'lmasa — eski bitta mas'ul tanlovi:
    aks holda saqlash "noma'lum ustun" xatosi bilan yiqilardi.
  */
  const qc = useQueryClient()
  const kopIjrochiMumkin = useMemo(() => {
    if (vazifa) return ijrochilarUstuniBormi(vazifa)
    return qc
      .getQueriesData<unknown>({ queryKey: kalit.vazifalar })
      .some(([, q]) => Array.isArray(q) && q.some((v) => ijrochilarUstuniBormi(v as Task)))
  }, [qc, vazifa])
  const tanlanganIjrochilar = ijrochilar.filter((id) => masulNomzodlari.some((h) => h.id === id))
  const bajarganlarHolati = vazifa ? ijroHolati(vazifa) : {}
  const ijrochiniAlmashtir = (id: string) =>
    setIjrochilar((eski) => (eski.includes(id) ? eski.filter((x) => x !== id) : [...eski, id]))

  // Papka o'zgarsa, oldin tanlangan bo'lim endi boshqa papkaga tegishli
  // bo'lib qolishi mumkin — shu sababli qaytadan tanlashga majburlaymiz.
  // Hali yuklanmagan bo'lsa (undefined), tegmaymiz — aks holda tahrirlashda
  // boshlang'ich qiymat yuklanishidan oldin tozalanib ketardi.
  useEffect(() => {
    if (!bolimlar) return
    setTanlanganBolim((eski) =>
      bolimlar.some((b) => b.id === eski) ? eski : ''
    )
  }, [bolimlar])

  /**
   * Sana olib tashlansa, vaqt va takrorlanish ham olib tashlanadi —
   * ikkalasi ham faqat sana bilan ma'noga ega.
   */
  function sananiOrnat(iso: string | null) {
    setSana(iso)
    if (!iso) {
      setVaqt(null)
      takrorniOrnat(null)
    }
  }

  /**
   * Qoida o'zgarsa, sanash boshlanadigan kun ham yangilanadi.
   * Aks holda "10 marta" degan chegara eski, allaqachon o'tib
   * ketgan sanadan hisoblanib, vazifa darhol tugab qolardi.
   */
  function takrorniOrnat(qoida: string | null) {
    setTakrorlanish(qoida)
    if (qoida) {
      setTakrorBoshi(sana ?? bugunISO())
    } else {
      setTakrorBoshi(null)
      setBajarilgandan(false)
    }
  }

  /**
   * Takrorlanish boshlanish sanasisiz ma'nosiz: kalit so'z orqali
   * ("har 15") qo'yilganda sana tanlanmagan bo'lishi mumkin,
   * shunda bugundan boshlanadi.
   */
  const saqlanadiganSana = takrorlanish ? (sana ?? bugunISO()) : sana

  /** Saqlashga yuboriladigan takrorlanish maydonlari */
  function takrorMaydonlari() {
    return {
      rrule: takrorlanish,
      rrule_start: takrorlanish
        ? (takrorBoshi ?? saqlanadiganSana ?? bugunISO())
        : null,
      rrule_from_completion: takrorlanish ? bajarilgandan : false,
    }
  }

  /**
   * Natija KUTILMAYDI: o'zgarish keshda darhol ko'rinadi, serverga
   * yuborish navbatga tushadi. Shu sababli internet yo'q paytda ham
   * oyna darhol yopiladi va ish yo'qolmaydi.
   */
  function saqla() {
    if (!toliq || bajarilmoqda) return
    if (tahrir) {
      yangilash.mutate({
        id: vazifa!.id,
        // Konflikt qoidasi (last-write-wins) uchun: o'zgarish AYNAN
        // shu paytda qilindi, serverga yetib borgan paytda emas
        mijozVaqti: new Date().toISOString(),
        title: tozaNom,
        // Bo'sh izoh bazada NULL bo'lib turadi: "bor, lekin bo'sh"
        // degan uchinchi holat chalkashlikdan boshqa narsa bermaydi
        description: izoh.trim() || null,
        due_date: saqlanadiganSana,
        due_time: vaqt,
        ...takrorMaydonlari(),
        priority: muhimlik,
        progress: foiz,
        // Mas'ul faqat ulashilgan papkada; boshqa papkaga ko'chirilganda
        // baza uni o'zi tozalaydi
        ...(kopIjrochiMumkin
          ? masulKorinadi || ijrochilarRoyxati(vazifa!).length > 0
            ? { ijrochilar: tanlanganIjrochilar }
            : {}
          : masulKorinadi || vazifa!.masul_id
            ? { masul_id: masulQiymati || null }
            : {}),
        // Subtask doim ota-vazifa papkasida va bo'limsiz qoladi
        ...(subtaskmi
          ? {}
          : { folder_id: papkaQiymati, section_id: tanlanganBolim || null }),
      })
      korsat({ matn: t('vazifa.yangilandi'), tone: 'muvaffaqiyat' })
    } else {
      yaratish.mutate({
        id: yangiId(),
        folder_id: papkaQiymati,
        section_id: tanlanganBolim || null,
        title: tozaNom,
        description: izoh.trim() || null,
        due_date: saqlanadiganSana,
        due_time: vaqt,
        ...takrorMaydonlari(),
        priority: muhimlik,
        progress: foiz,
        status: defaultStatus,
        ...(kopIjrochiMumkin
          ? { masul_id: tanlanganIjrochilar[0] ?? null, ijrochilar: tanlanganIjrochilar }
          : { masul_id: masulQiymati || null }),
      })
      korsat({ matn: t('vazifa.qoshildi'), tone: 'muvaffaqiyat' })
    }
    yop()
  }

  async function ochirishniTasdiqla() {
    if (!vazifa) return
    try {
      await ochirish.mutateAsync(vazifa.id)
      korsat({ matn: t('vazifa.ochirildi'), tone: 'muvaffaqiyat' })
      setOchirishOchiq(false)
      yop()
    } catch {
      korsat({ matn: t('vazifa.ochirilmadi'), tone: 'xato' })
    }
  }

  return (
    <>
      <Oyna
        sarlavha={tahrir ? t('vazifa.tahrirlash') : t('vazifa.yangi')}
        yop={yop}
        // Uzun oynada pastdagi tugmagacha aylantirmasdan saqlash uchun
        sarlavhaAmali={
          <button
            type="button"
            onClick={saqla}
            disabled={!toliq || bajarilmoqda}
            aria-label={tahrir ? t('umumiy.saqlash') : t('umumiy.qoshish')}
            title={tahrir ? t('umumiy.saqlash') : t('umumiy.qoshish')}
            className="flex size-10 min-h-0 items-center justify-center rounded-xl text-brand-onsoft transition hover:bg-brand-soft disabled:opacity-40 disabled:hover:bg-transparent"
          >
            <Check className="size-5" strokeWidth={2.5} aria-hidden />
          </button>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            saqla()
          }}
        >
          {/* Kichik vazifa — qaysi vazifaning qismi ekani (Todoist'dagidek) */}
          {ota && (
            <p className="mb-2 flex min-w-0 items-center gap-1.5 text-sm text-text-muted">
              <CornerDownRight className="size-4 shrink-0" aria-hidden />
              <span className="sr-only">{t('kichik.ota')}:</span>
              <span className="truncate">{ota.title}</span>
            </p>
          )}

          {/* Uzun nom to'liq ko'rinishi uchun o'suvchi maydon —
              bir qatorli <input> da matnning faqat boshi ko'rinardi */}
          <KalitMaydon
            qiymat={sarlavha}
            belgilar={tahlil.belgilar}
            onChange={setSarlavha}
            onEnter={saqla}
            onBekor={bekorQil}
            placeholder={t('vazifa.nomiJoy')}
            maxLength={500}
            autoFocus
            ariaLabel={t('vazifa.nomiJoy')}
            className="min-h-touch rounded-xl border border-border-control px-4 py-3 text-base leading-relaxed text-text-strong outline-none placeholder:text-text-faint focus:border-brand-onsoft"
          />

          {/* Izoh — nom ostida, kichik va xira (Todoist naqshi) */}
          <div className="mt-1 px-1">
            <IzohMaydoni qiymat={izoh} onChange={setIzoh} onEnter={saqla} />
          </div>

          {/*
            Kichik vazifalar — faqat MAVJUD asosiy vazifada (yangi vazifa
            hali saqlanmagan, kichik vazifani bog'laydigan joy yo'q;
            iyerarxiya esa bir darajali). Har biri darhol saqlanadi —
            pastdagi "Saqlash"ni kutmaydi.
          */}
          {tahrir && vazifa && chuqurlik < ENG_CHUQUR && (
            <section className="mt-5" aria-label={t('kichik.sarlavha')}>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-medium text-text-muted">
                {t('kichik.sarlavha')}
                {kichikVazifalar.length > 0 && (
                  <span className="text-text-faint tabular-nums">
                    {kichikBajarilgan}/{kichikVazifalar.length}
                  </span>
                )}
              </h3>
              <KichikVazifalar
                ota={vazifa}
                royxat={kichikVazifalar}
                Qator={VazifaQatori}
                chuqurlik={1}
                oynada
              />
            </section>
          )}

          <fieldset className="mt-5">
            <legend className="mb-2 text-sm font-medium text-text-muted">
              {t('vazifa.qachon')}
            </legend>
            <SanaTanlagich
              sana={saqlanadiganSana}
              vaqt={vaqt}
              takrorlanish={takrorlanish}
              bajarilgandan={bajarilgandan}
              onSanaChange={sananiOrnat}
              onVaqtChange={setVaqt}
              onTakrorlanishChange={takrorniOrnat}
              onBajarilgandanChange={setBajarilgandan}
            />
          </fieldset>

          <fieldset className="mt-5">
            <legend className="mb-2 text-sm font-medium text-text-muted">
              {t('vazifa.muhimlik')}
            </legend>
            <MuhimlikTanlagich qiymat={muhimlik} onChange={setMuhimlik} />
          </fieldset>

          {masulKorinadi && kopIjrochiMumkin && (
            <fieldset className="mt-5">
              <legend className="mb-2 text-sm font-medium text-text-muted">{t('vazifa.ijrochilar')}</legend>
              <div className="flex flex-wrap gap-2">
                {masulNomzodlari.map((h) => {
                  const tanlangan = tanlanganIjrochilar.includes(h.id)
                  const bajardi = tanlangan && h.id in bajarganlarHolati
                  return (
                    <button
                      key={h.id}
                      type="button"
                      aria-pressed={tanlangan}
                      onClick={() => ijrochiniAlmashtir(h.id)}
                      title={h.email ?? h.nom}
                      className={`flex h-10 min-h-0 max-w-full items-center gap-2 rounded-full border pr-3.5 pl-1.5 text-sm font-medium transition ${
                        tanlangan
                          ? 'border-brand-primary bg-brand-soft text-brand-onsoft'
                          : 'border-border-subtle bg-surface text-text-muted hover:border-border-control hover:text-text-strong'
                      }`}
                    >
                      <span
                        className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold uppercase ${
                          tanlangan ? 'bg-brand-primary text-white' : 'bg-surface-muted text-text-muted'
                        }`}
                        aria-hidden
                      >
                        {tanlangan ? <Check className="size-4" strokeWidth={3} /> : h.nom.slice(0, 1)}
                      </span>
                      <span className="truncate">
                        {h.id === men ? `${h.nom} (${t('vazifa.masulMen')})` : h.nom}
                      </span>
                      {bajardi && (
                        <span className="shrink-0 text-xs text-brand-primary">· {t('vazifa.ijrochiBajardi')}</span>
                      )}
                    </button>
                  )
                })}
              </div>
              <p className="mt-1.5 text-xs text-text-faint">
                {tanlanganIjrochilar.length === 0
                  ? t('vazifa.ijrochiYoqIzoh')
                  : tanlanganIjrochilar.length === 1
                    ? t('vazifa.masulIzoh')
                    : t('vazifa.ijrochilarIzoh')}
              </p>
            </fieldset>
          )}

          {masulKorinadi && !kopIjrochiMumkin && (
            <div className="mt-5">
              <p className="mb-2 text-sm font-medium text-text-muted">{t('vazifa.masul')}</p>
              <Tanlagich
                ariaLabel={t('vazifa.masul')}
                qiymat={masulQiymati}
                onChange={setMasul}
                variantlar={[
                  { qiymat: '', nom: t('vazifa.masulYoq') },
                  ...masulNomzodlari.map((h) => ({
                    qiymat: h.id,
                    nom: h.id === men ? `${h.nom} (${t('vazifa.masulMen')})` : h.nom,
                    izoh: h.email && h.email !== h.nom ? h.email : undefined,
                  })),
                ]}
              />
              <p className="mt-1.5 text-xs text-text-faint">{t('vazifa.masulIzoh')}</p>
            </div>
          )}

          {/* Foiz — ixtiyoriy. Bir kunda tugamaydigan ishlar uchun:
              bugun 50% qilib, qolganini ertaga davom ettirish mumkin. */}
          <fieldset className="mt-5">
            <legend className="mb-2 text-sm font-medium text-text-muted">
              {t('vazifa.bajarildi')}
            </legend>
            <FoizTanlagich qiymat={foiz} onChange={setFoiz} />
          </fieldset>

          {!subtaskmi && (
            <div className="mt-5">
              <p className="mb-2 text-sm font-medium text-text-muted">{t('vazifa.papka')}</p>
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
          )}

          {/*
            Loyihalar papkasida bu tanlagich HAR DOIM ko'rsatiladi
            (loyiha hali yo'q bo'lsa ham) — aks holda "nega qo'shib
            bo'lmayapti" tushunarsiz qolardi. Oddiy papkada esa
            bo'lim bo'lmasa, bu qator shunchaki keraksiz.
          */}
          {!subtaskmi &&
            (tanlanganPapkaLoyihalarmi || (bolimlar && bolimlar.length > 0)) && (
              <div className="mt-5">
                <p className="mb-2 text-sm font-medium text-text-muted">
                  {tanlanganPapkaLoyihalarmi ? t('vazifa.loyiha') : t('vazifa.bolim')}
                </p>
                <Tanlagich
                  ariaLabel={tanlanganPapkaLoyihalarmi ? t('vazifa.loyiha') : t('vazifa.bolim')}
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
                {loyihaTanlanmagan && (
                  <p className="mt-2 text-sm text-danger">
                    {t('vazifa.loyihaShart')}
                  </p>
                )}
              </div>
            )}

          <div className="mt-7 flex items-center gap-3">
            {tahrir && (
              <button
                type="button"
                onClick={() => setOchirishOchiq(true)}
                aria-label={t('vazifa.ochirishSarlavha')}
                className="flex min-h-touch shrink-0 items-center gap-2 rounded-xl border border-border-subtle px-4 text-sm font-semibold text-danger transition hover:bg-danger-soft"
              >
                <Trash2 className="size-4" aria-hidden />
                {t('umumiy.ochirish')}
              </button>
            )}
            <button
              type="submit"
              disabled={!toliq || bajarilmoqda}
              className="min-h-touch flex-1 rounded-xl bg-brand-primary px-6 text-base font-semibold text-white transition hover:bg-brand-primary-hover disabled:opacity-40"
            >
              {bajarilmoqda
                ? t('umumiy.saqlanmoqda')
                : tahrir
                  ? t('umumiy.saqlash')
                  : t('umumiy.qoshish')}
            </button>
          </div>
        </form>
      </Oyna>

      {ochirishOchiq && vazifa && (
        <Tasdiq
          sarlavha={t('vazifa.ochirishSarlavha')}
          matn={t('vazifa.ochirishTasdiq', { nom: vazifa.title })}
          tasdiqla={ochirishniTasdiqla}
          yop={() => setOchirishOchiq(false)}
          bajarilmoqda={ochirish.isPending}
        />
      )}
    </>
  )
}
