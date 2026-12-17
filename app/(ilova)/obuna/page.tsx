import type { Metadata } from 'next'
import { TariflarKorinishi } from '@/components/sahifalar/tariflar'

export const metadata: Metadata = { title: 'Obuna' }

export default function ObunaSahifasi() {
  return <TariflarKorinishi />
}
