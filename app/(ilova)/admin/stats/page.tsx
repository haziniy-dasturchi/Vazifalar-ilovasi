import type { Metadata } from 'next'
import { AdminStatistikaKorinishi } from '@/components/sahifalar/admin-statistika'

export const metadata: Metadata = {
  title: 'Statistika',
  // Admin sahifasi qidiruv tizimlariga kerak emas
  robots: { index: false, follow: false },
}

export default function AdminStatistikaSahifasi() {
  return <AdminStatistikaKorinishi />
}
