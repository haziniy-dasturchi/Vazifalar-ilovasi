'use client'

import { useRef, useState } from 'react'
import { onlineManager } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { Check, ImagePlus, Link2, Plus, Upload } from 'lucide-react'
import { Oyna } from '@/components/ui/oyna'
import { useToast } from '@/components/ui/toast'
import { usePapkalar, usePapkaYangilash, usePapkaYaratish } from '@/lib/queries/papkalar'
import { BEPUL_PAPKA_SONI, SANALMAYDIGAN_BELGI, tarifXatosi, useTarif } from '@/lib/queries/tarif'
import { TarifOynasi } from '@/components/tarif/tarif-qulfi'
import { useFoydalanuvchi } from '@/components/app/foydalanuvchi'
import {
  IKONKA_RUYXATI,
  PAPKA_IKONKALARI,
  PAPKA_RANGLARI,
  SHABLON_PAPKALAR,
  papkaIkonkasi,
  rasmliBelgimi,
} from '@/lib/papka-stillari'
import { IzohMaydoni } from '@/components/ui/izoh-maydoni'
import type { Folder } from '@/types/vazifalar'
import { papkaYoli } from '@/lib/yollar'
import { useT } from '@/components/app/til-provayder'

export function PapkaOynasi({
  papka,
  yop,
}: {
  papka?: Folder
  yop: () => void
}) {
  const t = useT()
  const tahrir = Boolean(papka)
  const router = useRouter()
  const { korsat } = useToast()
  const yaratish = usePapkaYaratish()
  const yangilash = usePapkaYangilash()

  /*
    Oddiy kunda papkalar soni cheklangan (bazada ham shu qoida:
    Kiruvchi, Loyihalar, arxivdagilar va tanishuv papkasi sanalmaydi).
    Chegaraga yetgan bo'lsa forma o'rniga ta'rif oynasi ochiladi —
    nomni yozib bo'lib, keyin rad javobi olish yoqimsiz.
  */
  const { samarali } = useTarif()
  const { id: men } = useFoydalanuvchi()
  const { data: barchaPapkalar } = usePapkalar()
  const [tarifOchiq, setTarifOchiq] = useState(false)
  const ozPapkalarim = (barchaPapkalar ?? []).filter(
    (p) =>
      p.user_id === men &&
      !p.is_inbox &&
      !p.is_projects &&
      !p.is_archived &&
      p.icon !== SANALMAYDIGAN_BELGI
  ).length
  const chegarada = !samarali && ozPapkalarim >= BEPUL_PAPKA_SONI

  const [nom, setNom] = useState(papka?.name ?? '')
  const [rang, setRang] = useState(papka?.color ?? PAPKA_RANGLARI[2].hex)
  const [ikonka, setIkonka] = useState(papka?.icon ?? 'papka')
  const [izoh, setIzoh] = useState(papka?.izoh ?? '')

  const [yuklashOchiq, setYuklashOchiq] = useState(false)
  const [havola, setHavola] = useState('')
  const faylRef = useRef<HTMLInputElement>(null)
  const ozRang = !PAPKA_RANGLARI.some((r) => r.hex.toLowerCase() === rang.toLowerCase())

  /** Rasm 64×64 ga kichraytirilib, matn (data URL) sifatida saqlanadi */
  async function rasmniYukla(fayl: File) {
    try {
      const url = await kichikRasm(fayl, 64)
      setIkonka(url)
      setYuklashOchiq(false)
    } catch {
      korsat({ matn: t('papka.rasmXato'), tone: 'xato' })
    }
  }

  function havolaniQoy() {
    const h = havola.trim()
    if (!h.startsWith('https://') || h.length > 2000) return
    setIkonka(h)
    setHavola('')
    setYuklashOchiq(false)
  }

  const bajarilmoqda = yaratish.isPending || yangilash.isPending
  const nomToliq = nom.trim().length > 0

  /**
   * Offline'da ham ishlashi uchun natijani KUTMAYMIZ: o'zgarish
   * keshda darhol ko'rinadi, serverga yuborish esa navbatga tushadi
   * va aloqa tiklanganda o'zi bajariladi. Aks holda internet yo'q
   * paytda tugma cheksiz "saqlanmoqda" bo'lib qolardi.
   */
  async function saqla() {
    if (!nomToliq || bajarilmoqda) return

    // Bo'sh izoh bazada NULL — "bor, lekin bo'sh" holati kerak emas
    const maydonlar = { name: nom.trim(), color: rang, icon: ikonka, izoh: izoh.trim() || null }

    if (papka) {
      yangilash.mutate({ id: papka.id, ...maydonlar })
      korsat({ matn: t('papka.yangilandi'), tone: 'muvaffaqiyat' })
      yop()
      return
    }

    // Yangi papkaga o'tish uchun uning id'si kerak — bu faqat server
    // javob berganda ma'lum. Onlayn bo'lsa kutamiz, offline bo'lsa
    // shunchaki yopamiz: papka ro'yxatda allaqachon ko'rinib turadi.
    if (onlineManager.isOnline()) {
      try {
        const yangi = await yaratish.mutateAsync(maydonlar)
        korsat({ matn: t('papka.yaratildi'), tone: 'muvaffaqiyat' })
        yop()
        router.push(papkaYoli(yangi.id))
      } catch (e) {
        if (tarifXatosi(e) === 'papka') setTarifOchiq(true)
        else korsat({ matn: t('umumiy.saqlanmadi'), tone: 'xato' })
      }
      return
    }

    yaratish.mutate(maydonlar)
    korsat({ matn: t('papka.yaratildi'), tone: 'muvaffaqiyat' })
    yop()
  }

  const Oldindan = papkaIkonkasi(ikonka)

  if (!papka && (chegarada || tarifOchiq)) {
    return <TarifOynasi imkoniyat="papka" yop={yop} />
  }

  return (
    <Oyna sarlavha={tahrir ? t('papka.tahrirSarlavha') : t('papka.yangi')} yop={yop}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          saqla()
        }}
      >
        {/* Tayyor nomlar — faqat yangi papka uchun */}
        {!tahrir && (
          <div className="mb-5">
            <p className="mb-2 text-sm font-medium text-text-muted">
              {t('papka.tayyorNomlar')}
            </p>
            <div className="flex flex-wrap gap-2">
              {SHABLON_PAPKALAR.map((shablon) => (
                <button
                  key={shablon.name}
                  type="button"
                  onClick={() => {
                    setNom(shablon.name)
                    setIkonka(shablon.icon)
                    setRang(shablon.color)
                  }}
                  className="min-h-0 rounded-full border border-border-subtle px-4 py-2 text-sm text-text-strong transition hover:border-brand-onsoft hover:bg-brand-soft"
                >
                  {shablon.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Nom va izoh — "Yangi vazifa" oynasidagidek: izoh nom ostidagi
            kichik, xira maydon (Todoist'dagidek papka sahifasida ko'rinadi) */}
        <div className="rounded-xl border border-border-control bg-surface px-4 py-1.5 focus-within:border-brand-onsoft">
          <div className="flex items-center gap-3">
            <Oldindan className="size-5 shrink-0" style={{ color: rang }} aria-hidden />
            <input
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              placeholder={t('papka.misol')}
              aria-label={t('papka.nomi')}
              maxLength={120}
              autoFocus
              autoComplete="off"
              className="min-h-touch flex-1 bg-transparent py-2 text-base text-text-strong outline-none placeholder:text-text-faint"
            />
          </div>
          <IzohMaydoni qiymat={izoh} onChange={setIzoh} maxLength={2000} />
        </div>

        <fieldset className="mt-5">
          <legend className="mb-2 text-sm font-medium text-text-muted">
            {t('papka.rang')}
          </legend>
          <div className="flex flex-wrap gap-2">
            {PAPKA_RANGLARI.map((r) => (
              <button
                key={r.hex}
                type="button"
                onClick={() => setRang(r.hex)}
                aria-label={r.nom}
                aria-pressed={rang === r.hex}
                className="flex size-11 min-h-0 items-center justify-center rounded-full transition"
                style={{ backgroundColor: r.hex }}
              >
                {rang === r.hex && (
                  <Check className="size-5 text-white" aria-hidden />
                )}
              </button>
            ))}
            {/* O'zi xohlagan rang — tizimning rang tanlagichi */}
            <label
              title={t('papka.boshqaRang')}
              className="relative flex size-11 cursor-pointer items-center justify-center rounded-full transition"
              style={{
                background: ozRang
                  ? rang
                  : 'conic-gradient(#ef4444, #f59e0b, #10b981, #0ea5e9, #6366f1, #ec4899, #ef4444)',
              }}
            >
              <input
                type="color"
                value={rang}
                onChange={(e) => setRang(e.target.value)}
                aria-label={t('papka.boshqaRang')}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
              />
              {ozRang ? (
                <Check className="size-5 text-white" aria-hidden />
              ) : (
                <span className="flex size-6 items-center justify-center rounded-full bg-surface/90">
                  <Plus className="size-4 text-text-strong" aria-hidden />
                </span>
              )}
            </label>
          </div>
        </fieldset>

        <fieldset className="mt-5">
          <legend className="mb-2 text-sm font-medium text-text-muted">
            {t('papka.belgi')}
          </legend>
          <div className="grid max-h-52 grid-cols-7 gap-2 overflow-y-auto p-0.5">
            {/* O'z belgisi bor bo'lsa — u ham tanlangan holda ko'rinadi */}
            {rasmliBelgimi(ikonka) && (
              <button
                type="button"
                aria-pressed
                className="flex size-11 min-h-0 items-center justify-center rounded-xl border border-brand-onsoft bg-brand-soft"
              >
                <Oldindan className="size-6" aria-hidden />
              </button>
            )}
            <button
              type="button"
              onClick={() => setYuklashOchiq((v) => !v)}
              aria-expanded={yuklashOchiq}
              aria-label={t('papka.ozBelgi')}
              title={t('papka.ozBelgi')}
              className="flex size-11 min-h-0 items-center justify-center rounded-xl border border-dashed border-border-control text-text-muted transition hover:bg-surface-muted hover:text-brand-onsoft"
            >
              <Plus className="size-5" aria-hidden />
            </button>
            {IKONKA_RUYXATI.filter((n) => n !== 'inbox').map((nomi) => {
              const Ikonka = PAPKA_IKONKALARI[nomi]
              const tanlangan = ikonka === nomi
              return (
                <button
                  key={nomi}
                  type="button"
                  onClick={() => setIkonka(nomi)}
                  aria-pressed={tanlangan}
                  className={`flex size-11 min-h-0 items-center justify-center rounded-xl border transition ${
                    tanlangan
                      ? 'border-brand-onsoft bg-brand-soft'
                      : 'border-border-subtle hover:bg-surface-muted'
                  }`}
                >
                  <Ikonka
                    className="size-5"
                    style={{ color: tanlangan ? rang : undefined }}
                    aria-hidden
                  />
                </button>
              )
            })}
          </div>

          {yuklashOchiq && (
            <div className="mt-3 space-y-2 rounded-xl bg-surface-muted p-3">
              <p className="flex items-center gap-1.5 text-sm font-medium text-text-strong">
                <ImagePlus className="size-4" aria-hidden />
                {t('papka.ozBelgi')}
              </p>
              <input
                ref={faylRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) void rasmniYukla(f)
                }}
              />
              <button
                type="button"
                onClick={() => faylRef.current?.click()}
                className="flex min-h-touch w-full items-center justify-center gap-2 rounded-xl border border-border-control bg-surface px-3 text-sm font-medium text-text-strong transition hover:border-brand-onsoft"
              >
                <Upload className="size-4" aria-hidden />
                {t('papka.rasmYuklash')}
              </button>
              <div className="flex items-center gap-2 rounded-xl border border-border-control bg-surface px-3 focus-within:border-brand-onsoft">
                <Link2 className="size-4 shrink-0 text-text-faint" aria-hidden />
                <input
                  value={havola}
                  onChange={(e) => setHavola(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      havolaniQoy()
                    }
                  }}
                  inputMode="url"
                  placeholder={t('papka.rasmHavolasi')}
                  className="min-h-10 min-w-0 flex-1 bg-transparent text-sm text-text-strong outline-none placeholder:text-text-faint"
                />
                <button
                  type="button"
                  onClick={havolaniQoy}
                  disabled={!havola.trim().startsWith('https://')}
                  className="shrink-0 rounded-lg px-2 py-1 text-sm font-semibold text-brand-onsoft disabled:opacity-40"
                >
                  {t('umumiy.tayyor')}
                </button>
              </div>
              <p className="text-xs text-text-faint">{t('papka.ozBelgiIzoh')}</p>
            </div>
          )}
        </fieldset>

        <button
          type="submit"
          disabled={!nomToliq || bajarilmoqda}
          className="mt-7 w-full rounded-xl bg-brand-primary px-6 py-4 text-base font-semibold text-white transition hover:bg-brand-primary-hover disabled:opacity-40"
        >
          {bajarilmoqda ? t('umumiy.saqlanmoqda') : tahrir ? t('umumiy.saqlash') : t('papka.yaratish')}
        </button>
      </form>
    </Oyna>
  )
}

/** Rasmni kvadratga sig'dirib, kichik PNG data URL'ga aylantiradi */
function kichikRasm(fayl: File, olcham: number): Promise<string> {
  return new Promise((hal, rad) => {
    if (!fayl.type.startsWith('image/') || fayl.size > 10 * 1024 * 1024) {
      rad(new Error('rasm emas'))
      return
    }
    const url = URL.createObjectURL(fayl)
    const img = new Image()
    img.onload = () => {
      const kanvas = document.createElement('canvas')
      kanvas.width = olcham
      kanvas.height = olcham
      const ctx = kanvas.getContext('2d')
      if (!ctx) {
        URL.revokeObjectURL(url)
        rad(new Error('kanvas'))
        return
      }
      const k = Math.min(olcham / img.width, olcham / img.height)
      const w = img.width * k
      const h = img.height * k
      ctx.drawImage(img, (olcham - w) / 2, (olcham - h) / 2, w, h)
      URL.revokeObjectURL(url)
      hal(kanvas.toDataURL('image/png'))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      rad(new Error('yuklanmadi'))
    }
    img.src = url
  })
}
