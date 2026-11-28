import type { Metadata } from 'next'

import { KirishKorinishi } from '@/components/auth/kirish-korinishi'
import { NativeDarvoza } from '@/components/app/native-darvoza'

export const metadata: Metadata = {
  title: 'Kirish',
}

export default function KirishSahifasi() {
  return (
    <main className="flex min-h-dvh flex-col bg-surface px-6 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
      <NativeDarvoza joy="kirish" />
      <KirishKorinishi />
    </main>
  )
}
