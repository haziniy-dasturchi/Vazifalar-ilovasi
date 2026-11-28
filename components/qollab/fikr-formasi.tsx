'use client'

import { useState } from 'react'
import { CircleCheck, Loader2, Send } from 'lucide-react'
import { useToast } from '@/components/ui/toast'
import { useSupabase } from '@/lib/supabase/use-supabase'
import { nativePlatforma } from '@/lib/platform'

const MAVZULAR = [
  { kalit: 'taklif', nom: 'Taklif' },
  { kalit: 'xato', nom: 'Xato topdim' },
  { kalit: 'savol', nom: 'Savol' },
  { kalit: 'boshqa', nom: 'Boshqa' },
] as const

type Mavzu = (typeof MAVZULAR)[number]['kalit']

const ENG_KAM = 3
const ENG_KOP = 2000

/**
 * Fikr va taklif — ilova ichida yoziladi va `fikr` Edge funksiyasi
 * orqali muallifning Telegram guruhiga boradi (kimdan, qachon, nima
 * haqida). Odamga pochta dasturi ham, email manzil ham kerak emas.
 */
export function FikrFormasi() {
  const supabase = useSupabase()
  const { korsat } = useToast()
  const [mavzu, setMavzu] = useState<Mavzu>('taklif')
  const [matn, setMatn] = useState('')
  const [yuborilmoqda, setYuborilmoqda] = useState(false)
  const [yuborildi, setYuborildi] = useState(false)

  const tayyor = matn.trim().length >= ENG_KAM && !yuborilmoqda

  async function yubor(e: React.FormEvent) {
    e.preventDefault()
    if (!tayyor) return
    setYuborilmoqda(true)
    const { error } = await supabase.functions.invoke('fikr', {
      body: { mavzu, matn: matn.trim(), platforma: nativePlatforma() ?? 'web' },
    })
    setYuborilmoqda(false)
    if (error) {
      let xabar = 'Yuborib bo‘lmadi — internetni tekshirib, qayta urinib ko‘ring'
      try {
        const tana = await (error as { context?: Response }).context?.json()
        if (tana?.xato) xabar = tana.xato
      } catch {
        // xato matnini o'qib bo'lmadi — umumiy xabar qoladi
      }
      korsat({ matn: xabar, tone: 'xato' })
      return
    }
    setMatn('')
    setYuborildi(true)
  }

  if (yuborildi) {
    return (
      <div className="mt-2 flex items-start gap-3 rounded-xl bg-brand-soft px-4 py-3">
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-brand-onsoft" aria-hidden />
        <div className="text-sm">
          <p className="font-medium text-brand-onsoft">Rahmat, yuborildi!</p>
          <p className="text-text-strong">Fikringizni albatta o‘qib chiqamiz.</p>
          <button
            type="button"
            onClick={() => setYuborildi(false)}
            className="mt-1 text-sm font-medium text-brand-onsoft underline underline-offset-2"
          >
            Yana yozish
          </button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={yubor} className="mt-2 space-y-2">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Nima haqida">
        {MAVZULAR.map((m) => (
          <button
            key={m.kalit}
            type="button"
            role="radio"
            aria-checked={mavzu === m.kalit}
            onClick={() => setMavzu(m.kalit)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
              mavzu === m.kalit
                ? 'bg-brand-primary text-white'
                : 'bg-surface-muted text-text-strong hover:opacity-80'
            }`}
          >
            {m.nom}
          </button>
        ))}
      </div>
      <textarea
        value={matn}
        onChange={(e) => setMatn(e.target.value.slice(0, ENG_KOP))}
        rows={4}
        placeholder="Fikringizni yozing…"
        aria-label="Fikr matni"
        className="w-full resize-y rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-text-strong placeholder:text-text-faint focus:border-brand-primary focus:outline-none"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-text-faint tabular-nums">
          {matn.length > ENG_KOP - 200 ? `${matn.length}/${ENG_KOP}` : ''}
        </span>
        <button
          type="submit"
          disabled={!tayyor}
          className="flex min-h-touch items-center gap-2 rounded-xl bg-brand-primary px-4 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          {yuborilmoqda ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Send className="size-4" aria-hidden />
          )}
          Yuborish
        </button>
      </div>
    </form>
  )
}
