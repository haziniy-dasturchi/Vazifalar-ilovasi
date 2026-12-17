'use client'

import { useEffect, useState } from 'react'
import { Timer } from 'lucide-react'
import { useT } from '@/components/app/til-provayder'
import { davomiylikQismlari, ishSoniyalari, taymerMatni } from '@/lib/ish-vaqti'

/**
 * Jarayondagi ish uchun jonli taymer: har soniyada yangilanadi.
 * Vazifa jarayonda bo'lmasa (masalan, bajarilgan) — jami vaqt
 * qotgan holda ko'rsatiladi, bo'sh bo'lsa umuman chiqmaydi.
 */
export function IshTaymeri({
  jamgarma,
  boshlangan,
  jarayonda,
  className = '',
}: {
  jamgarma: number | null | undefined
  boshlangan: string | null | undefined
  jarayonda: boolean
  className?: string
}) {
  const t = useT()
  const yurmoqda = jarayonda && Boolean(boshlangan)
  const [hozir, setHozir] = useState(() => Date.now())

  useEffect(() => {
    if (!yurmoqda) return
    setHozir(Date.now())
    const id = setInterval(() => setHozir(Date.now()), 1000)
    return () => clearInterval(id)
  }, [yurmoqda])

  const soniya = ishSoniyalari(jamgarma, boshlangan, jarayonda, hozir)
  if (!yurmoqda && soniya <= 0) return null

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
        yurmoqda ? 'text-[#d97706]' : 'bg-surface-muted text-text-muted'
      } ${className}`}
      style={yurmoqda ? { backgroundColor: 'rgba(245,158,11,0.16)' } : undefined}
      title={t('ishVaqti.sarlavha')}
      aria-label={`${t('ishVaqti.sarlavha')}: ${taymerMatni(soniya)}`}
      role="timer"
    >
      <Timer className={`size-3.5 ${yurmoqda ? 'animate-pulse' : ''}`} aria-hidden />
      {yurmoqda ? taymerMatni(soniya) : <Davomiylik soniya={soniya} />}
    </span>
  )
}

/** "1 soat 20 daq" — hisobot va bajarilgan ishlar uchun */
export function Davomiylik({ soniya }: { soniya: number }) {
  const t = useT()
  return <>{davomiylikMatni(soniya, t)}</>
}

export function davomiylikMatni(soniya: number, t: ReturnType<typeof useT>): string {
  const { soat, daqiqa } = davomiylikQismlari(soniya)
  if (soat === 0) return t('ishVaqti.daq', { son: daqiqa })
  if (daqiqa === 0) return t('ishVaqti.soat', { son: soat })
  return t('ishVaqti.soatDaq', { soat, daq: daqiqa })
}
