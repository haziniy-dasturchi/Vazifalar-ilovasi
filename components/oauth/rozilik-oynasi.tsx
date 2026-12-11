'use client'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Check, Loader2, ShieldCheck } from 'lucide-react'
import type { OAuthAuthorizationDetails } from '@supabase/supabase-js'
import { del } from 'idb-keyval'
import { createClient, sessiyaniQurilmadaTozala } from '@/lib/supabase/client'

type Holat =
  | { tur: 'yuklanmoqda' }
  | { tur: 'xato'; matn: string }
  | { tur: 'soralmoqda'; tafsilot: OAuthAuthorizationDetails }
  | { tur: 'yonaltirilmoqda' }

const RUXSATLAR = [
  "Papkalar, bo'limlar va vazifalaringizni ko'rish",
  'Yangi vazifa va papka yaratish',
  "Vazifalarni tahrirlash, bajarish va o'chirish",
]

function xostNomi(manzil: string): string {
  try {
    return new URL(manzil).host
  } catch {
    return manzil
  }
}

export function RozilikOynasi() {
  const id = useSearchParams().get('authorization_id')
  const [holat, setHolat] = useState<Holat>({ tur: 'yuklanmoqda' })
  const [band, setBand] = useState(false)

  useEffect(() => {
    if (!id) {
      setHolat({ tur: 'xato', matn: "Havola to'liq emas. Ulanishni Claude'dan qaytadan boshlang." })
      return
    }
    let bekor = false
    void (async () => {
      const { data, error } = await createClient().auth.oauth.getAuthorizationDetails(id)
      if (bekor) return
      if (error || !data) {
        setHolat({
          tur: 'xato',
          matn: "So'rov topilmadi yoki muddati o'tgan. Ulanishni Claude'dan qaytadan boshlang.",
        })
        return
      }
      // Avval ruxsat berilgan — so'ramasdan qaytaramiz
      if ('redirect_url' in data) {
        setHolat({ tur: 'yonaltirilmoqda' })
        window.location.replace(data.redirect_url)
        return
      }
      setHolat({ tur: 'soralmoqda', tafsilot: data })
    })()
    return () => {
      bekor = true
    }
  }, [id])

  async function qaror(ruxsat: boolean) {
    if (!id || band) return
    setBand(true)
    const oauth = createClient().auth.oauth
    const { data, error } = ruxsat
      ? await oauth.approveAuthorization(id, { skipBrowserRedirect: true })
      : await oauth.denyAuthorization(id, { skipBrowserRedirect: true })
    if (error || !data) {
      setBand(false)
      setHolat({ tur: 'xato', matn: 'Javobni yuborib bo\'lmadi. Qayta urinib ko\'ring.' })
      return
    }
    setHolat({ tur: 'yonaltirilmoqda' })
    window.location.replace(data.redirect_url)
  }

  /*
    Boshqa hisob bilan ulash: brauzerda bitta hisob bilan kirilgan
    bo'lsa, rozilik sahifasi avtomatik o'shani oladi va boshqa emailni
    tanlashning iloji qolmaydi. Chiqib, kirish sahifasiga shu so'rov
    bilan qaytamiz — kirgach yana shu sahifaga tushadi.
  */
  async function hisobniAlmashtir() {
    if (band) return
    setBand(true)
    try {
      const { error } = await createClient().auth.signOut({ scope: 'local' })
      if (error) await sessiyaniQurilmadaTozala()
    } catch {
      await sessiyaniQurilmadaTozala()
    }
    // Ilovaning offline keshi oldingi hisobniki — keyingi hisobga ko'rinmasin
    // (kalitlar `components/app/use-chiqish.ts` dagi bilan bir xil)
    try {
      await del('samara-query-cache')
      await del('samara-query-cache-egasi')
    } catch {
      // Kesh yo'q — muhim emas
    }
    const keyin = window.location.pathname + window.location.search
    window.location.replace(`/kirish?keyin=${encodeURIComponent(keyin)}`)
  }

  if (holat.tur === 'yuklanmoqda' || holat.tur === 'yonaltirilmoqda') {
    return (
      <div className="flex items-center gap-2 text-text-muted" role="status">
        <Loader2 className="size-5 animate-spin" aria-hidden />
        {holat.tur === 'yuklanmoqda' ? 'Yuklanmoqda…' : 'Qaytarilmoqda…'}
      </div>
    )
  }

  if (holat.tur === 'xato') {
    return (
      <div className="w-full max-w-sm rounded-2xl border border-border-subtle p-6 text-center">
        <p className="text-base text-text-strong">{holat.matn}</p>
      </div>
    )
  }

  const { tafsilot } = holat
  const mijozNomi = tafsilot.client.name || 'Ilova'

  return (
    <div className="w-full max-w-sm">
      <div className="flex flex-col items-center text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-onsoft">
          <ShieldCheck className="size-7" aria-hidden />
        </div>
        <h1 className="mt-4 text-xl font-bold text-text-strong">
          {mijozNomi} Samara hisobingizga ulanmoqchi
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          Hisob: <span className="font-medium text-text-strong">{tafsilot.user.email}</span>
        </p>
        <button
          type="button"
          onClick={hisobniAlmashtir}
          disabled={band}
          className="mt-1 min-h-10 rounded-lg px-3 text-sm font-medium text-brand-onsoft underline-offset-2 hover:underline disabled:opacity-60"
        >
          Boshqa hisob bilan kirish
        </button>
      </div>

      <div className="mt-6 rounded-2xl border border-border-subtle p-4">
        <p className="text-sm font-semibold text-text-strong">Ruxsat berilsa, {mijozNomi}:</p>
        <ul className="mt-3 space-y-2">
          {RUXSATLAR.map((r) => (
            <li key={r} className="flex gap-2 text-sm text-text-muted">
              <Check className="mt-0.5 size-4 shrink-0 text-brand-onsoft" aria-hidden />
              {r}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-text-faint">
          Javob shu manzilga qaytadi: {xostNomi(tafsilot.redirect_uri)}. Ulanishni istalgan payt
          Claude sozlamalaridan uzishingiz mumkin.
        </p>
      </div>

      <div className="mt-6 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => qaror(true)}
          disabled={band}
          className="min-h-12 rounded-xl bg-brand-primary px-4 font-semibold text-white transition hover:bg-brand-primary-hover disabled:opacity-60"
        >
          Ruxsat berish
        </button>
        <button
          type="button"
          onClick={() => qaror(false)}
          disabled={band}
          className="min-h-12 rounded-xl px-4 font-semibold text-text-muted transition hover:bg-surface-muted disabled:opacity-60"
        >
          Rad etish
        </button>
      </div>
    </div>
  )
}
