'use client'

import { useId, useMemo, useState } from 'react'
import { Check, ChevronDown, Clock, Link2, LogOut, UserPlus, X } from 'lucide-react'
import { Oyna } from '@/components/ui/oyna'
import { Tasdiq } from '@/components/ui/tasdiq'
import { useToast } from '@/components/ui/toast'
import { useT } from '@/components/app/til-provayder'
import { useFoydalanuvchi } from '@/components/app/foydalanuvchi'
import {
  ulashishIshtirokchilari,
  useUlashishOlibTashlash,
  useUlashishQoshish,
  useUlashishRoli,
  useUlashishTavsiyalari,
  useUlashishlar,
  type Ulashish,
  type UlashishRoli,
} from '@/lib/queries/ulashish'
import type { MatnKaliti } from '@/lib/i18n'
import { DOMEN } from '@/lib/huquqiy'

const EMAIL_SHAKLI = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

const ROLLAR: { qiymat: UlashishRoli; nom: MatnKaliti; izoh: MatnKaliti }[] = [
  { qiymat: 'tahrirlovchi', nom: 'ulashish.rol.tahrirlovchi', izoh: 'ulashish.rol.tahrirlovchiIzoh' },
  { qiymat: 'koruvchi', nom: 'ulashish.rol.koruvchi', izoh: 'ulashish.rol.koruvchiIzoh' },
]

/**
 * Papka yoki loyihani email orqali ulashish (Todoist'dagi "Share").
 *
 * `sectionId` berilsa — faqat shu loyiha, aks holda butun papka.
 * Email yozila boshlashi bilan avval taklif qilingan emaillar tavsiya
 * qilinadi. Taklifdan oldin rol tanlanadi: Tahrirlovchi yoki Ko'ruvchi;
 * egasi keyin ham rolni o'zgartira oladi va ishtirokchini olib tashlaydi.
 * A'zo faqat o'zi chiqib keta oladi.
 */
export function UlashishOynasi({
  nom,
  folderId,
  sectionId,
  egasiId,
  yop,
  chiqdi,
}: {
  nom: string
  folderId: string
  sectionId: string | null
  /** Papka/loyiha egasi (`user_id`) */
  egasiId: string
  yop: () => void
  /** A'zo o'zi chiqib ketgach — masalan, papka sahifasidan ketish uchun */
  chiqdi?: () => void
}) {
  const t = useT()
  const { korsat } = useToast()
  const men = useFoydalanuvchi()
  const { data, isPending } = useUlashishlar()
  const qoshish = useUlashishQoshish()
  const olibTashlash = useUlashishOlibTashlash()
  const rolOzgartirish = useUlashishRoli()
  const royxatId = useId()

  const [email, setEmail] = useState('')
  const [rol, setRol] = useState<UlashishRoli>('tahrirlovchi')
  const [xato, setXato] = useState<string | null>(null)
  const [nusxalandi, setNusxalandi] = useState(false)
  const [chiqishTasdigi, setChiqishTasdigi] = useState<Ulashish | null>(null)
  const [tavsiyaOchiq, setTavsiyaOchiq] = useState(false)
  const [tanlangan, setTanlangan] = useState(0)

  const egasiMenmi = egasiId === men.id
  const ishtirokchilar = ulashishIshtirokchilari(data, folderId, sectionId)
  const egasiQatori = ishtirokchilar[0]
  // Taklif qilish huquqi: egasi yoki tahrirlovchi (ko'ruvchi faqat ro'yxatni ko'radi)
  const meningQatorim = ishtirokchilar.find((u) => u.azo_id === men.id)
  const taklifQilaOladi = egasiMenmi || meningQatorim?.rol === 'tahrirlovchi'

  const { data: tavsiyalar } = useUlashishTavsiyalari(taklifQilaOladi)

  /*
    Tavsiyalar: yozilgan matn bilan BOSHLANADIGAN email (yoki ism
    so'zi). Bir harf yozilishi bilan chiqadi; allaqachon qo'shilganlar
    va egasining o'zi ko'rsatilmaydi.
  */
  const mosTavsiyalar = useMemo(() => {
    const q = email.trim().toLowerCase()
    if (!q) return []
    const bor = new Set([
      ...ishtirokchilar.map((u) => u.email.toLowerCase()),
      men.email.toLowerCase(),
    ])
    return (tavsiyalar ?? [])
      .filter((v) => !bor.has(v.email))
      .filter(
        (v) =>
          v.email.startsWith(q) ||
          (v.ismi ?? '')
            .toLowerCase()
            .split(/\s+/)
            .some((soz) => soz.startsWith(q))
      )
      .slice(0, 6)
  }, [email, tavsiyalar, ishtirokchilar, men.email])

  const tavsiyaKorinadi = tavsiyaOchiq && mosTavsiyalar.length > 0

  async function taklifQil(manzil: string = email) {
    const toza = manzil.trim().toLowerCase()
    if (!EMAIL_SHAKLI.test(toza)) {
      setXato(t('ulashish.emailXato'))
      return
    }
    if (toza === men.email.toLowerCase() && egasiMenmi) {
      setXato(t('ulashish.ozingiz'))
      return
    }
    if (ishtirokchilar.some((u) => u.email.toLowerCase() === toza)) {
      setXato(t('ulashish.allaqachon'))
      return
    }
    setXato(null)
    setTavsiyaOchiq(false)
    try {
      await qoshish.mutateAsync({ folderId, sectionId, email: toza, rol })
      setEmail('')
      korsat({ matn: t('ulashish.qoshildi', { email: toza }), tone: 'muvaffaqiyat' })
    } catch (err) {
      setXato(err instanceof Error && err.message ? err.message : t('umumiy.saqlanmadi'))
    }
  }

  function tavsiyaniTanla(manzil: string) {
    setEmail(manzil)
    setTavsiyaOchiq(false)
    setXato(null)
  }

  function klavisha(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!tavsiyaKorinadi) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setTanlangan((i) => (i + 1) % mosTavsiyalar.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setTanlangan((i) => (i - 1 + mosTavsiyalar.length) % mosTavsiyalar.length)
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      const v = mosTavsiyalar[tanlangan]
      // Yozilgan matn allaqachon to'liq email bo'lsa — Enter taklif qiladi
      if (v && v.email !== email.trim().toLowerCase()) {
        e.preventDefault()
        tavsiyaniTanla(v.email)
      }
    } else if (e.key === 'Escape') {
      // Oynani emas, faqat tavsiyalarni yopadi
      e.preventDefault()
      setTavsiyaOchiq(false)
    }
  }

  async function havolaniNusxala() {
    const yol = `${DOMEN}/papka/${folderId}`
    try {
      await navigator.clipboard.writeText(yol)
      setNusxalandi(true)
      setTimeout(() => setNusxalandi(false), 2000)
    } catch {
      korsat({ matn: yol })
    }
  }

  async function olibTashla(u: Ulashish) {
    const ozimmi = u.azo_id === men.id
    try {
      await olibTashlash.mutateAsync(u.id)
      if (ozimmi) {
        yop()
        chiqdi?.()
      }
    } catch {
      korsat({ matn: t('umumiy.saqlanmadi'), tone: 'xato' })
    }
  }

  function roliniOzgartir(u: Ulashish, yangi: UlashishRoli) {
    if (yangi === u.rol) return
    rolOzgartirish.mutate(
      { id: u.id, rol: yangi },
      { onError: () => korsat({ matn: t('umumiy.saqlanmadi'), tone: 'xato' }) }
    )
  }

  // Egasi — doim ro'yxat boshida (u ulashishlar jadvalida qator emas)
  const egasiIsmi = egasiMenmi ? men.ism : (egasiQatori?.egasi_ismi ?? '')
  const egasiEmail = egasiMenmi ? men.email : (egasiQatori?.egasi_email ?? '')

  return (
    <Oyna
      sarlavha={t('ulashish.sarlavha', { nom })}
      tavsif={sectionId ? t('ulashish.tavsifLoyiha') : t('ulashish.tavsifPapka')}
      yop={yop}
    >
      {taklifQilaOladi ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            taklifQil()
          }}
          noValidate
        >
          <div className="relative">
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setXato(null)
                setTavsiyaOchiq(true)
                setTanlangan(0)
              }}
              onFocus={() => setTavsiyaOchiq(true)}
              // Tavsiyani bosishga ulgurish uchun biroz kechikib yopiladi
              onBlur={() => setTimeout(() => setTavsiyaOchiq(false), 150)}
              onKeyDown={klavisha}
              placeholder={t('ulashish.emailJoy')}
              inputMode="email"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={320}
              role="combobox"
              aria-expanded={tavsiyaKorinadi}
              aria-controls={royxatId}
              aria-autocomplete="list"
              aria-activedescendant={tavsiyaKorinadi ? `${royxatId}-${tanlangan}` : undefined}
              aria-label={t('ulashish.emailJoy')}
              aria-invalid={Boolean(xato)}
              className={`min-h-touch w-full rounded-xl border bg-surface px-4 py-3 text-base text-text-strong outline-none placeholder:text-text-faint focus:border-brand-onsoft ${
                xato ? 'border-danger' : 'border-border-control'
              }`}
            />

            {tavsiyaKorinadi && (
              <ul
                id={royxatId}
                role="listbox"
                aria-label={t('ulashish.tavsiyalar')}
                className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-border-subtle bg-surface py-1 shadow-float"
              >
                {mosTavsiyalar.map((v, i) => (
                  <li
                    key={v.email}
                    id={`${royxatId}-${i}`}
                    role="option"
                    aria-selected={i === tanlangan}
                    // mousedown: input blur'idan oldin ishlaydi
                    onMouseDown={(e) => {
                      e.preventDefault()
                      tavsiyaniTanla(v.email)
                    }}
                    onMouseEnter={() => setTanlangan(i)}
                    className={`flex cursor-pointer items-center gap-3 px-3 py-2 ${
                      i === tanlangan ? 'bg-surface-muted' : ''
                    }`}
                  >
                    <Clock className="size-4 shrink-0 text-text-faint" aria-hidden />
                    <span className="min-w-0 flex-1">
                      {v.ismi && (
                        <span className="block truncate text-sm font-medium text-text-strong">
                          {v.ismi}
                        </span>
                      )}
                      <span
                        className={`block truncate ${v.ismi ? 'text-xs text-text-muted' : 'text-sm text-text-strong'}`}
                      >
                        {v.email}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-3 flex gap-2">
            <RolTanlagich
              qiymat={rol}
              ozgartir={setRol}
              aria={t('ulashish.rol.tanlash')}
              katta
            />
            <button
              type="submit"
              disabled={!email.trim() || qoshish.isPending}
              className="flex min-h-touch flex-1 items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 text-sm font-semibold text-white transition hover:bg-brand-primary-hover disabled:opacity-40"
            >
              <UserPlus className="size-4" aria-hidden />
              {t('ulashish.taklif')}
            </button>
          </div>
          <p className="mt-2 text-xs text-text-faint">
            {t(ROLLAR.find((r) => r.qiymat === rol)!.izoh)}
          </p>
          {xato && <p className="mt-2 text-sm text-danger">{xato}</p>}
        </form>
      ) : (
        <p className="rounded-xl bg-surface-muted px-4 py-3 text-sm text-text-muted">
          {t('ulashish.faqatKorasiz')}
        </p>
      )}

      <h3 className="mt-6 mb-2 text-sm font-semibold text-text-strong">
        {sectionId ? t('ulashish.loyihada') : t('ulashish.papkada')}
      </h3>

      <ul className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
        <Qator
          ism={egasiIsmi || egasiEmail}
          email={egasiEmail}
          belgi={egasiMenmi ? t('ulashish.men') : undefined}
          holat={t('ulashish.egasi')}
        />
        {isPending ? (
          <li className="h-14 animate-pulse bg-surface-sunken" />
        ) : (
          ishtirokchilar.map((u) => {
            const ozimmi = u.azo_id === men.id
            const kutilmoqda = u.azo_id === null
            const rolNomi = t(ROLLAR.find((r) => r.qiymat === u.rol)?.nom ?? 'ulashish.rol.tahrirlovchi')
            return (
              <Qator
                key={u.id}
                ism={u.ismi || u.email}
                email={u.email}
                rasm={u.avatar_url}
                belgi={ozimmi ? t('ulashish.men') : undefined}
                kutilmoqda={kutilmoqda}
                holat={kutilmoqda ? t('ulashish.kutilmoqda') : rolNomi}
                amal={
                  egasiMenmi ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <RolTanlagich
                        qiymat={u.rol}
                        ozgartir={(r) => roliniOzgartir(u, r)}
                        aria={t('ulashish.rol.ozgartirish', { email: u.email })}
                      />
                      <button
                        type="button"
                        onClick={() => olibTashla(u)}
                        aria-label={t('ulashish.olibTashlash', { email: u.email })}
                        title={t('ulashish.olibTashlash', { email: u.email })}
                        className="flex size-9 min-h-0 items-center justify-center rounded-lg text-text-faint transition hover:bg-danger-soft hover:text-danger"
                      >
                        <X className="size-4" aria-hidden />
                      </button>
                    </div>
                  ) : ozimmi ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-xs text-text-faint">{rolNomi}</span>
                      <button
                        type="button"
                        onClick={() => setChiqishTasdigi(u)}
                        className="flex min-h-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-danger transition hover:bg-danger-soft"
                      >
                        <LogOut className="size-4" aria-hidden />
                        {t('ulashish.chiqish')}
                      </button>
                    </div>
                  ) : (
                    <span className="shrink-0 text-xs text-text-faint">{rolNomi}</span>
                  )
                }
              />
            )
          })
        )}
      </ul>

      {!isPending && ishtirokchilar.length === 0 && (
        <p className="mt-3 text-sm text-text-muted">{t('ulashish.hechKim')}</p>
      )}

      <div className="mt-6 flex items-center justify-between gap-3">
        <p className="text-xs leading-relaxed text-text-faint">{t('ulashish.izoh')}</p>
        {!sectionId && (
          <button
            type="button"
            onClick={havolaniNusxala}
            className="flex min-h-touch shrink-0 items-center gap-2 rounded-xl bg-surface-muted px-4 text-sm font-medium text-text-strong transition hover:bg-surface-sunken"
          >
            {nusxalandi ? (
              <Check className="size-4 text-brand-onsoft" aria-hidden />
            ) : (
              <Link2 className="size-4" aria-hidden />
            )}
            {nusxalandi ? t('ulashish.nusxalandi') : t('ulashish.havola')}
          </button>
        )}
      </div>

      {chiqishTasdigi && (
        <Tasdiq
          sarlavha={t('ulashish.chiqishSarlavha')}
          matn={t('ulashish.chiqishMatn', { nom })}
          tasdiqla={async () => {
            const u = chiqishTasdigi
            setChiqishTasdigi(null)
            await olibTashla(u)
          }}
          yop={() => setChiqishTasdigi(null)}
          bajarilmoqda={olibTashlash.isPending}
        />
      )}
    </Oyna>
  )
}

/** Rol tanlash: Tahrirlovchi / Ko'ruvchi (Todoist'dagi "Collaborator ▾") */
function RolTanlagich({
  qiymat,
  ozgartir,
  aria,
  katta = false,
}: {
  qiymat: UlashishRoli
  ozgartir: (r: UlashishRoli) => void
  aria: string
  katta?: boolean
}) {
  const t = useT()
  return (
    <div className="relative shrink-0">
      <select
        value={qiymat}
        onChange={(e) => ozgartir(e.target.value as UlashishRoli)}
        aria-label={aria}
        className={`appearance-none rounded-xl bg-surface-muted pr-8 text-text-strong outline-none transition hover:bg-surface-sunken focus:ring-2 focus:ring-brand-primary/40 ${
          katta ? 'min-h-touch pl-4 text-sm font-medium' : 'min-h-0 py-1.5 pl-3 text-xs'
        }`}
      >
        {ROLLAR.map((r) => (
          <option key={r.qiymat} value={r.qiymat}>
            {t(r.nom)}
          </option>
        ))}
      </select>
      <ChevronDown
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-text-faint ${
          katta ? 'right-3 size-4' : 'right-2 size-3.5'
        }`}
        aria-hidden
      />
    </div>
  )
}

function Qator({
  ism,
  email,
  rasm,
  belgi,
  holat,
  kutilmoqda = false,
  amal,
}: {
  ism: string
  email: string
  rasm?: string | null
  belgi?: string
  holat: string
  kutilmoqda?: boolean
  amal?: React.ReactNode
}) {
  const harf = (ism || email || '?').trim().charAt(0).toUpperCase()
  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      {rasm ? (
        // eslint-disable-next-line @next/next/no-img-element -- tashqi avatar
        <img src={rasm} alt="" className="size-9 shrink-0 rounded-full object-cover" />
      ) : (
        <span
          aria-hidden
          className={`flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
            kutilmoqda ? 'bg-surface-sunken text-text-faint' : 'bg-brand-soft text-brand-onsoft'
          }`}
        >
          {harf}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-text-strong">
          {ism}
          {belgi && <span className="ml-1 font-normal text-text-muted">({belgi})</span>}
        </p>
        <p className="truncate text-xs text-text-muted">
          {kutilmoqda ? `${holat} · ${email}` : email !== ism ? email : holat}
        </p>
      </div>
      {amal ?? <span className="shrink-0 text-xs text-text-faint">{holat}</span>}
    </li>
  )
}
