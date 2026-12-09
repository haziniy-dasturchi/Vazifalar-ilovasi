import { createElement, type CSSProperties } from 'react'
import type { MatnKaliti } from '@/lib/i18n'
import {
  Baby,
  BookOpen,
  Brain,
  Briefcase,
  Calendar,
  Camera,
  Car,
  ChefHat,
  CircleDollarSign,
  Code,
  Coffee,
  Dog,
  Dumbbell,
  FileText,
  Flag,
  FolderKanban,
  Gamepad2,
  Gift,
  Globe,
  GraduationCap,
  Hammer,
  Heart,
  House,
  Inbox,
  Languages,
  Leaf,
  Lightbulb,
  Megaphone,
  MessageCircle,
  Music,
  Palette,
  PenTool,
  Pill,
  Plane,
  Rocket,
  School,
  ShoppingCart,
  Sparkles,
  Star,
  Stethoscope,
  Store,
  Target,
  Trophy,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

/** Papka uchun tayyor ranglar (o'zi xohlagan rangni ham tanlash mumkin) */
export const PAPKA_RANGLARI = [
  { hex: '#0b3d2e', nom: 'To‘q yashil' },
  { hex: '#10b981', nom: 'Yashil' },
  { hex: '#0ea5e9', nom: 'Moviy' },
  { hex: '#6366f1', nom: 'Siyohrang' },
  { hex: '#a855f7', nom: 'Binafsha' },
  { hex: '#ec4899', nom: 'Pushti' },
  { hex: '#ef4444', nom: 'Qizil' },
  { hex: '#f59e0b', nom: 'Sariq' },
  { hex: '#14b8a6', nom: 'Firuza' },
  { hex: '#64748b', nom: 'Kulrang' },
] as const

export const PAPKA_IKONKALARI: Record<string, LucideIcon> = {
  inbox: Inbox,
  papka: FolderKanban,
  ish: Briefcase,
  oqish: GraduationCap,
  kitob: BookOpen,
  uy: House,
  sogliq: Heart,
  sport: Dumbbell,
  xarid: ShoppingCart,
  pul: CircleDollarSign,
  oila: Users,
  sayohat: Plane,
  yulduz: Star,
  goya: Sparkles,
  maqsad: Target,
  gul: Leaf,
  fikr: Lightbulb,
  miya: Brain,
  raketa: Rocket,
  kubok: Trophy,
  bayroq: Flag,
  kalendar: Calendar,
  hujjat: FileText,
  qalam: PenTool,
  rassom: Palette,
  musiqa: Music,
  kamera: Camera,
  oyin: Gamepad2,
  kod: Code,
  til: Languages,
  maktab: School,
  dunyo: Globe,
  dokon: Store,
  hamyon: Wallet,
  sovga: Gift,
  qahva: Coffee,
  oshxona: ChefHat,
  dori: Pill,
  shifokor: Stethoscope,
  bola: Baby,
  uy_hayvon: Dog,
  mashina: Car,
  tamir: Wrench,
  qurilish: Hammer,
  elon: Megaphone,
  suhbat: MessageCircle,
}

/**
 * Papka belgisi o'zi yuklagan rasm bo'lishi ham mumkin: `icon` ustunida
 * kichik rasm (`data:image/...`, ~64 px) yoki internetdagi manzil
 * (`https://...`). Boshqa hollarda — yuqoridagi tayyor belgi nomi.
 */
export function rasmliBelgimi(icon: string | null | undefined): icon is string {
  return Boolean(icon && (icon.startsWith('data:image/') || icon.startsWith('https://')))
}

type BelgiProps = { className?: string; style?: CSSProperties; 'aria-hidden'?: boolean | 'true' }
const rasmBelgilari = new Map<string, LucideIcon>()

/** Rasmni lucide belgisi bilan bir xil ishlatiladigan komponentga o'raydi */
function rasmBelgisi(src: string): LucideIcon {
  let k = rasmBelgilari.get(src)
  if (!k) {
    const Belgi = ({ className }: BelgiProps) =>
      createElement('img', {
        src,
        alt: '',
        'aria-hidden': true,
        draggable: false,
        referrerPolicy: 'no-referrer',
        className: `${className ?? ''} rounded object-contain`,
      })
    k = Belgi as unknown as LucideIcon
    rasmBelgilari.set(src, k)
  }
  return k
}

export const IKONKA_RUYXATI = Object.keys(PAPKA_IKONKALARI)

export function papkaIkonkasi(nom: string | null, isInbox = false): LucideIcon {
  if (isInbox) return Inbox
  if (rasmliBelgimi(nom)) return rasmBelgisi(nom)
  return PAPKA_IKONKALARI[nom ?? 'papka'] ?? FolderKanban
}

/** Yangi papka yaratishda taklif qilinadigan tayyor nomlar */
export const SHABLON_PAPKALAR = [
  { name: 'Ish', icon: 'ish', color: '#0ea5e9' },
  { name: 'O‘qish', icon: 'oqish', color: '#6366f1' },
  { name: 'Uy', icon: 'uy', color: '#14b8a6' },
  { name: 'Sog‘liq', icon: 'sogliq', color: '#ef4444' },
  { name: 'Xaridlar', icon: 'xarid', color: '#f59e0b' },
  { name: 'Moliyaviy', icon: 'pul', color: '#10b981' },
  { name: 'Shaxsiy', icon: 'yulduz', color: '#a855f7' },
  { name: 'Loyihalar', icon: 'papka', color: '#64748b' },
] as const

/** Muhimlik ranglari — brenddan qat'i nazar o'zgarmaydi */
export const MUHIMLIK_RANGI: Record<number, string> = {
  1: '#dc2626',
  2: '#ea580c',
  3: '#2563eb',
  4: '#9ca3af',
}

/** Muhimlik nomi — tarjima kaliti: `t(MUHIMLIK_NOMI[p])` */
export const MUHIMLIK_NOMI: Record<number, MatnKaliti> = {
  1: 'muhimlik.1',
  2: 'muhimlik.2',
  3: 'muhimlik.3',
  4: 'muhimlik.4',
}
