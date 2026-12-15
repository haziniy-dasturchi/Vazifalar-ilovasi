'use client'

import { useState } from 'react'
import { Check, Link2, LogOut, UserPlus, X } from 'lucide-react'
import { Oyna } from '@/components/ui/oyna'
import { Tasdiq } from '@/components/ui/tasdiq'
import { useToast } from '@/components/ui/toast'
import { useT } from '@/components/app/til-provayder'
import { useFoydalanuvchi } from '@/components/app/foydalanuvchi'
import {
  ulashishIshtirokchilari,
  useUlashishOlibTashlash,
  useUlashishQoshish,
  useUlashishlar,
  type Ulashish,
} from '@/lib/queries/ulashish'
import { DOMEN } from '@/lib/huquqiy'

const EMAIL_SHAKLI = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/**
 * Papka yoki loyihani email orqali ulashish (Todoist'dagi "Share").
 *
 * `sectionId` berilsa — faqat shu loyiha, aks holda butun papka.
 * Egasi ishtirokchilarni olib tashlay oladi; a'zo faqat o'zi chiqib
 * keta oladi. Email hali ro'yxatdan o'tmagan bo'lsa taklif "kutilmoqda"
 * bo'lib turadi va o'sha email bilan kirilganda o'zi faollashadi.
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

  const [email, setEmail] = useState('')
  const [xato, setXato] = useState<string | null>(null)
  const [nusxalandi, setNusxalandi] = useState(false)
  const [chiqishTasdigi, setChiqishTasdigi] = useState<Ulashish | null>(null)

  const egasiMenmi = egasiId === men.id
  const ishtirokchilar = ulashishIshtirokchilari(data, folderId, sectionId)
  const egasiQatori = ishtirokchilar[0]

  async function taklifQil(e: React.FormEvent) {
    e.preventDefault()
    const toza = email.trim().toLowerCase()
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
    try {
      await qoshish.mutateAsync({ folderId, sectionId, email: toza })
      setEmail('')
      korsat({ matn: t('ulashish.qoshildi', { email: toza }), tone: 'muvaffaqiyat' })
    } catch (err) {
      setXato(err instanceof Error && err.message ? err.message : t('umumiy.saqlanmadi'))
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

  // Egasi — doim ro'yxat boshida (u ulashishlar jadvalida qator emas)
  const egasiIsmi = egasiMenmi ? men.ism : (egasiQatori?.egasi_ismi ?? '')
  const egasiEmail = egasiMenmi ? men.email : (egasiQatori?.egasi_email ?? '')

  return (
    <Oyna
      sarlavha={t('ulashish.sarlavha', { nom })}
      tavsif={sectionId ? t('ulashish.tavsifLoyiha') : t('ulashish.tavsifPapka')}
      yop={yop}
    >
      <form onSubmit={taklifQil} noValidate>
        <div className="flex gap-2">
          <input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setXato(null)
            }}
            placeholder={t('ulashish.emailJoy')}
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={320}
            aria-label={t('ulashish.emailJoy')}
            aria-invalid={Boolean(xato)}
            className={`min-h-touch min-w-0 flex-1 rounded-xl border bg-surface px-4 py-3 text-base text-text-strong outline-none placeholder:text-text-faint focus:border-brand-onsoft ${
              xato ? 'border-danger' : 'border-border-control'
            }`}
          />
          <button
            type="submit"
            disabled={!email.trim() || qoshish.isPending}
            className="flex min-h-touch shrink-0 items-center gap-2 rounded-xl bg-brand-primary px-4 text-sm font-semibold text-white transition hover:bg-brand-primary-hover disabled:opacity-40"
          >
            <UserPlus className="size-4" aria-hidden />
            {t('ulashish.taklif')}
          </button>
        </div>
        {xato && <p className="mt-2 text-sm text-danger">{xato}</p>}
      </form>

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
            return (
              <Qator
                key={u.id}
                ism={u.ismi || u.email}
                email={u.email}
                rasm={u.avatar_url}
                belgi={ozimmi ? t('ulashish.men') : undefined}
                kutilmoqda={kutilmoqda}
                holat={kutilmoqda ? t('ulashish.kutilmoqda') : t('ulashish.ishtirokchi')}
                amal={
                  egasiMenmi ? (
                    <button
                      type="button"
                      onClick={() => olibTashla(u)}
                      aria-label={t('ulashish.olibTashlash', { email: u.email })}
                      title={t('ulashish.olibTashlash', { email: u.email })}
                      className="flex size-9 min-h-0 items-center justify-center rounded-lg text-text-faint transition hover:bg-danger-soft hover:text-danger"
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  ) : ozimmi ? (
                    <button
                      type="button"
                      onClick={() => setChiqishTasdigi(u)}
                      className="flex min-h-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-danger transition hover:bg-danger-soft"
                    >
                      <LogOut className="size-4" aria-hidden />
                      {t('ulashish.chiqish')}
                    </button>
                  ) : null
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
      {!kutilmoqda && email !== ism && (
        <span className="hidden shrink-0 text-xs text-text-faint sm:inline">{holat}</span>
      )}
      {amal}
    </li>
  )
}
