/**
 * MCP asboblari — Claude (yoki boshqa MCP mijoz) Samara'da nima qila oladi.
 *
 * Barcha so'rovlar FOYDALANUVCHINING O'Z tokeni bilan yuboriladi, ya'ni
 * bazadagi RLS qoidalari xuddi ilovadagidek ishlaydi: begona vazifani
 * ko'rib ham, o'zgartirib ham bo'lmaydi. Bu yerda service_role kaliti
 * YO'Q va bo'lmasligi kerak.
 *
 * Ilova bilan bir xil qoidalar:
 *  - o'chirish yumshoq (`deleted_at`), kichik vazifalar ham birga;
 *  - bajarishda takrorlanuvchi vazifaning keyingi sanasi `lib/takrorlanish`
 *    bilan hisoblanadi (ilova ham aynan shunday qiladi);
 *  - "bugun" foydalanuvchi profilidagi vaqt mintaqasida (server UTC'da).
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { keyingiSana } from '@/lib/takrorlanish/hisob'
import { eskidanRrule, rruleEskiga } from '@/lib/takrorlanish/eski'
import { matndanQoida } from '@/lib/takrorlanish/qoida'
import {
  AsbobXatosi,
  type AsbobBajaruvchi,
  type AsbobIzohlari,
  type AsbobNatijasi,
  type AsbobTavsifi,
} from './protokol'

type Mijoz = SupabaseClient<Database>
type VazifaQatori = Database['public']['Tables']['tasks']['Row']
type Argumentlar = Record<string, unknown>

// =============================================================
// Kirish qiymatlarini tekshirish
// =============================================================

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SANA = /^\d{4}-\d{2}-\d{2}$/
const VAQT = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/

function idOl(a: Argumentlar, nom: string, majburiy: true): string
function idOl(a: Argumentlar, nom: string, majburiy?: false): string | undefined
function idOl(a: Argumentlar, nom: string, majburiy = false): string | undefined {
  const q = a[nom]
  if (q === undefined || q === null || q === '') {
    if (majburiy) throw new AsbobXatosi(`"${nom}" majburiy`)
    return undefined
  }
  if (typeof q !== 'string' || !UUID.test(q)) {
    throw new AsbobXatosi(`"${nom}" UUID bo'lishi kerak`)
  }
  return q
}

function matnOl(a: Argumentlar, nom: string, maks: number): string | undefined {
  const q = a[nom]
  if (q === undefined || q === null) return undefined
  if (typeof q !== 'string') throw new AsbobXatosi(`"${nom}" matn bo'lishi kerak`)
  if (q.length > maks) throw new AsbobXatosi(`"${nom}" ${maks} belgidan oshmasin`)
  return q
}

/** `undefined` — tegilmaydi, `null` — tozalanadi */
function sanaOl(a: Argumentlar, nom: string): string | null | undefined {
  if (!(nom in a)) return undefined
  const q = a[nom]
  if (q === null || q === '') return null
  if (typeof q !== 'string' || !SANA.test(q) || Number.isNaN(Date.parse(q))) {
    throw new AsbobXatosi(`"${nom}" YYYY-MM-DD ko'rinishida bo'lishi kerak`)
  }
  return q
}

function vaqtOl(a: Argumentlar, nom: string): string | null | undefined {
  if (!(nom in a)) return undefined
  const q = a[nom]
  if (q === null || q === '') return null
  if (typeof q !== 'string' || !VAQT.test(q)) {
    throw new AsbobXatosi(`"${nom}" HH:MM ko'rinishida bo'lishi kerak`)
  }
  return q.length === 5 ? `${q}:00` : q
}

function butunOl(a: Argumentlar, nom: string, min: number, maks: number): number | undefined {
  const q = a[nom]
  if (q === undefined || q === null) return undefined
  if (typeof q !== 'number' || !Number.isInteger(q) || q < min || q > maks) {
    throw new AsbobXatosi(`"${nom}" ${min}..${maks} oralig'idagi butun son bo'lishi kerak`)
  }
  return q
}

const RRULE = /^FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)(;[A-Z]+=[^;]+)*$/

/** `undefined` — tegilmaydi, `null` — takrorlanish olib tashlanadi */
function rruleOl(a: Argumentlar, nom: string): string | null | undefined {
  if (!(nom in a)) return undefined
  const q = a[nom]
  if (q === null || q === '') return null
  if (typeof q !== 'string') throw new AsbobXatosi(`"${nom}" matn bo'lishi kerak`)
  const r = q.trim().toUpperCase().replace(/^RRULE:/, '')
  // Bazadagi cheklov bilan bir xil shakl + ilova oynasi tushunadigan qoida
  if (r.length > 300 || !RRULE.test(r) || !matndanQoida(r)) {
    throw new AsbobXatosi(
      `"${nom}" RFC 5545 RRULE bo'lishi kerak, masalan FREQ=DAILY, ` +
        'FREQ=WEEKLY;BYDAY=MO,WE,FR, FREQ=MONTHLY;BYMONTHDAY=15, FREQ=WEEKLY;INTERVAL=2;COUNT=10'
    )
  }
  return r
}

function rangOl(a: Argumentlar, nom: string): string | undefined {
  const rang = matnOl(a, nom, 7)
  if (rang !== undefined && !/^#[0-9a-fA-F]{6}$/.test(rang)) {
    throw new AsbobXatosi(`"${nom}" #RRGGBB bo'lsin`)
  }
  return rang
}

function havolaOl(a: Argumentlar, nom: string): string | null | undefined {
  if (!(nom in a)) return undefined
  const q = matnOl(a, nom, 2000)?.trim()
  if (!q) return null
  try {
    const u = new URL(q)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error()
  } catch {
    throw new AsbobXatosi(`"${nom}" http(s) havola bo'lishi kerak`)
  }
  return q
}

function bazaXatosi(xato: { message: string; code?: string } | null): void {
  if (!xato) return
  // RLS / cheklov xatolari foydalanuvchi so'roviga tegishli — modelga
  // ko'rsatamiz, u tuzatib qayta urinishi mumkin
  if (xato.code === 'P0001' || xato.code === 'P0002' || xato.code?.startsWith('23')) {
    throw new AsbobXatosi(xato.message)
  }
  throw new Error(`${xato.code ?? ''} ${xato.message}`)
}

// =============================================================
// Sana — foydalanuvchi vaqt mintaqasida
// =============================================================

export function mintaqadaBugun(mintaqa: string, hozir: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: mintaqa,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(hozir)
  } catch {
    return mintaqadaBugun('Asia/Tashkent', hozir)
  }
}

export function kunQosh(iso: string, kun: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + kun)
  return d.toISOString().slice(0, 10)
}

// =============================================================
// Javob shakli
// =============================================================

/** Modelga qaytariladigan ixcham vazifa ko'rinishi */
export function vazifaKorinishi(v: VazifaQatori, papkalar?: Map<string, string>) {
  return {
    id: v.id,
    title: v.title,
    description: v.description || undefined,
    status: v.status,
    priority: v.priority,
    due_date: v.due_date ?? undefined,
    due_time: v.due_time ? v.due_time.slice(0, 5) : undefined,
    deadline: v.deadline ?? undefined,
    recurring: v.rrule || v.recurrence ? true : undefined,
    progress: v.progress || undefined,
    folder_id: v.folder_id,
    folder: papkalar?.get(v.folder_id),
    section_id: v.section_id ?? undefined,
    parent_id: v.parent_id ?? undefined,
    completed_at: v.completed_at ?? undefined,
  }
}

function natija(malumot: Record<string, unknown>, xulosa?: string): AsbobNatijasi {
  const json = JSON.stringify(malumot)
  return {
    content: [{ type: 'text', text: xulosa ? `${xulosa}\n${json}` : json }],
    structuredContent: malumot,
  }
}

// =============================================================
// Asboblar ta'rifi
// =============================================================

function izoh(
  title: string,
  tur: 'oqish' | 'yozish' | 'ochirish',
  idempotent = false
): AsbobIzohlari {
  return {
    title,
    readOnlyHint: tur === 'oqish',
    destructiveHint: tur === 'ochirish',
    idempotentHint: tur === 'oqish' || idempotent,
    openWorldHint: false,
  }
}

const VAZIFA_MAYDONLARI = {
  description: { type: 'string', maxLength: 10000, description: 'Batafsil izoh (ixtiyoriy).' },
  due_date: {
    type: ['string', 'null'],
    description: "Rejalashtirilgan kun, YYYY-MM-DD. null — sanani olib tashlash.",
  },
  due_time: {
    type: ['string', 'null'],
    description: 'Vaqt, HH:MM (24 soat). Faqat due_date bilan birga.',
  },
  priority: {
    type: 'integer',
    minimum: 1,
    maximum: 4,
    description: '1 — eng muhim, 4 — oddiy (sukut bo\'yicha).',
  },
  deadline: {
    type: ['string', 'null'],
    description: "Qat'iy muddat (kechiktirib bo'lmaydigan chegara), YYYY-MM-DD. null — olib tashlash.",
  },
  recurrence: {
    type: ['string', 'null'],
    description:
      'Takrorlanish, RFC 5545 RRULE (DTSTART\'siz): FREQ=DAILY, FREQ=WEEKLY;BYDAY=MO,TH, ' +
      'FREQ=MONTHLY;BYMONTHDAY=1, FREQ=YEARLY, INTERVAL/COUNT/UNTIL ham mumkin. ' +
      'null — takrorlanishni olib tashlash. Boshlanish sanasi — due_date (yo\'q bo\'lsa bugun).',
  },
  repeat_from_completion: {
    type: 'boolean',
    description: 'true — keyingi sana vazifa bajarilgan kundan hisoblanadi (sukut: rejadagi sanadan).',
  },
} as const

const ID = { type: 'string', format: 'uuid' } as const

function birId(nom: string) {
  return {
    type: 'object',
    properties: { [nom]: ID },
    required: [nom],
    additionalProperties: false,
  }
}

export const ASBOBLAR: AsbobTavsifi[] = [
  {
    name: 'list_folders',
    title: "Papkalar ro'yxati",
    description:
      "Foydalanuvchining papkalari (folders) va ulardagi bo'limlar (sections). " +
      'Vazifa yaratish yoki ko\'chirishdan oldin to\'g\'ri folder_id/section_id topish uchun ishlating.',
    inputSchema: {
      type: 'object',
      properties: {
        include_archived: { type: 'boolean', description: 'Arxivdagi papkalar ham kerakmi.' },
      },
      additionalProperties: false,
    },
    annotations: izoh("Papkalar ro'yxati", 'oqish'),
  },
  {
    name: 'list_tasks',
    title: "Vazifalar ro'yxati",
    description:
      "Vazifalarni ko'rinish bo'yicha qaytaradi. view: " +
      "today — bugungi va kechikkan ochiq vazifalar; overdue — faqat kechikkanlar; " +
      'upcoming — keyingi `days` kun (sukut 7); in_progress — jarayondagilar; ' +
      "open — barcha ochiq vazifalar; completed — oxirgi `days` kunda bajarilganlar; " +
      "deleted — oxirgi `days` kunda o'chirilganlar (restore_task bilan tiklash uchun). " +
      "folder_id, section_id, search bilan toraytirish mumkin.",
    inputSchema: {
      type: 'object',
      properties: {
        view: {
          type: 'string',
          enum: ['today', 'overdue', 'upcoming', 'in_progress', 'open', 'completed', 'deleted'],
          description: 'Sukut bo\'yicha: today.',
        },
        days: { type: 'integer', minimum: 1, maximum: 90 },
        folder_id: { type: 'string', format: 'uuid' },
        section_id: { type: 'string', format: 'uuid' },
        search: { type: 'string', maxLength: 200, description: 'Sarlavhada qidirish.' },
        limit: { type: 'integer', minimum: 1, maximum: 200, description: 'Sukut 50.' },
      },
      additionalProperties: false,
    },
    annotations: izoh("Vazifalar ro'yxati", 'oqish'),
  },
  {
    name: 'get_task',
    title: "Vazifani ko'rish",
    description: "Bitta vazifaning to'liq ma'lumoti va uning kichik vazifalari.",
    inputSchema: {
      type: 'object',
      properties: { task_id: { type: 'string', format: 'uuid' } },
      required: ['task_id'],
      additionalProperties: false,
    },
    annotations: izoh("Vazifani ko'rish", 'oqish'),
  },
  {
    name: 'create_task',
    title: 'Vazifa yaratish',
    description:
      'Yangi vazifa yaratadi. folder_id berilmasa Kiruvchi (inbox) papkaga tushadi. ' +
      'parent_id berilsa — shu vazifaning kichik vazifasi bo\'ladi (papkasi otadan olinadi).',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', minLength: 1, maxLength: 500 },
        ...VAZIFA_MAYDONLARI,
        folder_id: { type: 'string', format: 'uuid' },
        section_id: { type: 'string', format: 'uuid' },
        parent_id: { type: 'string', format: 'uuid' },
      },
      required: ['title'],
      additionalProperties: false,
    },
    annotations: izoh('Vazifa yaratish', 'yozish'),
  },
  {
    name: 'update_task',
    title: 'Vazifani tahrirlash',
    description:
      "Vazifaning sarlavhasi, izohi, sanasi, vaqti, muddati, muhimligi, takrorlanishi, " +
      "bajarilish foizi, papkasi yoki bo'limini o'zgartiradi. Faqat berilgan maydonlar o'zgaradi. " +
      "Holatni o'zgartirish uchun start_task / complete_task / reopen_task ishlating.",
    inputSchema: {
      type: 'object',
      properties: {
        task_id: { type: 'string', format: 'uuid' },
        title: { type: 'string', minLength: 1, maxLength: 500 },
        ...VAZIFA_MAYDONLARI,
        folder_id: { type: 'string', format: 'uuid', description: 'Boshqa papkaga ko\'chirish.' },
        section_id: {
          type: ['string', 'null'],
          format: 'uuid',
          description: "Bo'limga ko'chirish; null — bo'limdan chiqarish.",
        },
        progress: {
          type: 'integer',
          minimum: 0,
          maximum: 100,
          multipleOf: 10,
          description: 'Bajarilish foizi, 10 ga karrali (0..100).',
        },
      },
      required: ['task_id'],
      additionalProperties: false,
    },
    annotations: izoh('Vazifani tahrirlash', 'yozish', true),
  },
  {
    name: 'complete_task',
    title: 'Vazifani bajarish',
    description:
      'Vazifani bajarilgan deb belgilaydi. Takrorlanuvchi vazifa keyingi sanaga o\'tadi. ' +
      'include_subtasks — ochiq kichik vazifalarni ham bajarish.',
    inputSchema: {
      type: 'object',
      properties: {
        task_id: { type: 'string', format: 'uuid' },
        include_subtasks: { type: 'boolean' },
      },
      required: ['task_id'],
      additionalProperties: false,
    },
    annotations: izoh('Vazifani bajarish', 'yozish'),
  },
  {
    name: 'start_task',
    title: 'Vazifani boshlash',
    description: "Rejadagi vazifani \"Jarayonda\" holatiga o'tkazadi.",
    inputSchema: {
      type: 'object',
      properties: { task_id: { type: 'string', format: 'uuid' } },
      required: ['task_id'],
      additionalProperties: false,
    },
    annotations: izoh('Vazifani boshlash', 'yozish', true),
  },
  {
    name: 'reopen_task',
    title: 'Vazifani qayta ochish',
    description:
      "Bajarilgan vazifani qayta ochadi yoki jarayondagi vazifani rejaga qaytaradi.",
    inputSchema: {
      type: 'object',
      properties: { task_id: { type: 'string', format: 'uuid' } },
      required: ['task_id'],
      additionalProperties: false,
    },
    annotations: izoh('Vazifani qayta ochish', 'yozish', true),
  },
  {
    name: 'delete_task',
    title: "Vazifani o'chirish",
    description:
      "Vazifani (va uning barcha kichik vazifalarini) o'chiradi. Foydalanuvchi aniq so'ramaguncha ishlatmang.",
    inputSchema: {
      type: 'object',
      properties: { task_id: { type: 'string', format: 'uuid' } },
      required: ['task_id'],
      additionalProperties: false,
    },
    annotations: izoh("Vazifani o'chirish", 'ochirish', true),
  },
  {
    name: 'create_folder',
    title: 'Papka yaratish',
    description: 'Yangi papka yaratadi.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', minLength: 1, maxLength: 120 },
        color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'Masalan #6366f1.' },
        description: { type: 'string', maxLength: 2000 },
      },
      required: ['name'],
      additionalProperties: false,
    },
    annotations: izoh('Papka yaratish', 'yozish'),
  },
  {
    name: 'update_folder',
    title: 'Papkani tahrirlash',
    description:
      "Papka nomi, rangi, izohini o'zgartiradi yoki uni arxivlaydi/arxivdan chiqaradi. " +
      "Kiruvchi va Loyihalar papkalarini arxivlab bo'lmaydi.",
    inputSchema: {
      type: 'object',
      properties: {
        folder_id: ID,
        name: { type: 'string', minLength: 1, maxLength: 120 },
        color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
        description: { type: ['string', 'null'], maxLength: 2000 },
        archived: { type: 'boolean' },
      },
      required: ['folder_id'],
      additionalProperties: false,
    },
    annotations: izoh('Papkani tahrirlash', 'yozish', true),
  },
  {
    name: 'delete_folder',
    title: "Papkani o'chirish",
    description:
      "Papkani UNDAGI BARCHA bo'lim va vazifalar bilan birga butunlay o'chiradi — qaytarib bo'lmaydi. " +
      "Kiruvchi va Loyihalar papkalarini o'chirib bo'lmaydi. Faqat foydalanuvchi aniq so'raganda va " +
      "nechta vazifa o'chishini aytib tasdiq olgandan keyin ishlating; ehtiyotkor yo'l — update_folder bilan arxivlash.",
    inputSchema: birId('folder_id'),
    annotations: izoh("Papkani o'chirish", 'ochirish', true),
  },
  {
    name: 'create_section',
    title: "Bo'lim yaratish",
    description: "Papka ichida yangi bo'lim yaratadi (papka oxiriga qo'shiladi).",
    inputSchema: {
      type: 'object',
      properties: {
        folder_id: ID,
        name: { type: 'string', minLength: 1, maxLength: 120 },
        description: { type: 'string', maxLength: 2000 },
        link: { type: 'string', maxLength: 2000, description: "Bo'limga tegishli havola (http/https)." },
      },
      required: ['folder_id', 'name'],
      additionalProperties: false,
    },
    annotations: izoh("Bo'lim yaratish", 'yozish'),
  },
  {
    name: 'update_section',
    title: "Bo'limni tahrirlash",
    description: "Bo'lim nomi, izohi yoki havolasini o'zgartiradi. null — maydonni tozalash.",
    inputSchema: {
      type: 'object',
      properties: {
        section_id: ID,
        name: { type: 'string', minLength: 1, maxLength: 120 },
        description: { type: ['string', 'null'], maxLength: 2000 },
        link: { type: ['string', 'null'], maxLength: 2000 },
      },
      required: ['section_id'],
      additionalProperties: false,
    },
    annotations: izoh("Bo'limni tahrirlash", 'yozish', true),
  },
  {
    name: 'delete_section',
    title: "Bo'limni o'chirish",
    description:
      "Bo'limni UNDAGI BARCHA vazifalar bilan birga butunlay o'chiradi — qaytarib bo'lmaydi. " +
      "Vazifalarni saqlab qolish kerak bo'lsa, avval update_task bilan section_id: null qiling. " +
      "Faqat foydalanuvchi aniq so'raganda va tasdiq olgandan keyin ishlating.",
    inputSchema: birId('section_id'),
    annotations: izoh("Bo'limni o'chirish", 'ochirish', true),
  },
  {
    name: 'restore_task',
    title: 'Vazifani tiklash',
    description:
      "delete_task bilan o'chirilgan vazifani (va u bilan birga o'chgan kichik vazifalarni) qaytaradi. " +
      "O'chirilganlarni list_tasks view=deleted bilan topish mumkin.",
    inputSchema: birId('task_id'),
    annotations: izoh('Vazifani tiklash', 'yozish', true),
  },
]

// =============================================================
// Bajaruvchi
// =============================================================

export function asboblarniYarat(sb: Mijoz, foydalanuvchiId: string): AsbobBajaruvchi {
  let bugunXotira: Promise<string> | undefined

  /** Profil mintaqasidagi bugungi sana — so'rov ichida bir marta olinadi */
  function bugun(): Promise<string> {
    bugunXotira ??= (async () => {
      const { data } = await sb
        .from('profiles')
        .select('timezone')
        .eq('id', foydalanuvchiId)
        .maybeSingle()
      return mintaqadaBugun(data?.timezone ?? 'Asia/Tashkent')
    })()
    return bugunXotira
  }

  async function papkaNomlari(): Promise<Map<string, string>> {
    const { data, error } = await sb.from('folders').select('id, name')
    bazaXatosi(error)
    return new Map((data ?? []).map((p) => [p.id, p.name]))
  }

  async function vazifaOl(id: string): Promise<VazifaQatori> {
    const { data, error } = await sb
      .from('tasks')
      .select('*')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle()
    bazaXatosi(error)
    if (!data) throw new AsbobXatosi('Vazifa topilmadi')
    return data
  }

  async function bolimPapkasi(bolimId: string): Promise<string> {
    const { data, error } = await sb
      .from('sections')
      .select('folder_id')
      .eq('id', bolimId)
      .maybeSingle()
    bazaXatosi(error)
    if (!data) throw new AsbobXatosi("Bo'lim topilmadi")
    return data.folder_id
  }

  async function keyingiTartib(papkaId: string, bolimId: string | null, otaId: string | null) {
    let s = sb
      .from('tasks')
      .select('sort_order')
      .eq('folder_id', papkaId)
      .is('deleted_at', null)
    s = bolimId ? s.eq('section_id', bolimId) : s.is('section_id', null)
    s = otaId ? s.eq('parent_id', otaId) : s.is('parent_id', null)
    const { data } = await s.order('sort_order', { ascending: false }).limit(1)
    return (data?.[0]?.sort_order ?? -1) + 1
  }

  // ---------------------------------------------------------------

  async function listFolders(a: Argumentlar) {
    const arxiv = a.include_archived === true
    let s = sb
      .from('folders')
      .select('id, name, color, izoh, is_inbox, is_archived, sort_order')
      .order('sort_order', { ascending: true })
    if (!arxiv) s = s.eq('is_archived', false)
    const [papkalar, bolimlar] = await Promise.all([
      s,
      sb
        .from('sections')
        .select('id, folder_id, name, izoh, sort_order')
        .order('sort_order', { ascending: true }),
    ])
    bazaXatosi(papkalar.error)
    bazaXatosi(bolimlar.error)

    const folders = (papkalar.data ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      description: p.izoh || undefined,
      is_inbox: p.is_inbox || undefined,
      is_archived: p.is_archived || undefined,
      sections: (bolimlar.data ?? [])
        .filter((b) => b.folder_id === p.id)
        .map((b) => ({ id: b.id, name: b.name, description: b.izoh || undefined })),
    }))
    return natija({ folders })
  }

  async function listTasks(a: Argumentlar) {
    const view = a.view ?? 'today'
    if (
      typeof view !== 'string' ||
      !['today', 'overdue', 'upcoming', 'in_progress', 'open', 'completed', 'deleted'].includes(
        view
      )
    ) {
      throw new AsbobXatosi("Noma'lum view")
    }
    const kun = butunOl(a, 'days', 1, 90) ?? 7
    const limit = butunOl(a, 'limit', 1, 200) ?? 50
    const papkaId = idOl(a, 'folder_id')
    const bolimId = idOl(a, 'section_id')
    const qidiruv = matnOl(a, 'search', 200)?.trim()
    const b = await bugun()

    let s = sb.from('tasks').select('*')
    s = view === 'deleted' ? s.not('deleted_at', 'is', null) : s.is('deleted_at', null)
    // Shaxsiy ko'rinishlarda boshqa odamga biriktirilgan vazifalar chiqmaydi
    // (ilovadagi `menikiFiltri` bilan bir xil qoida)
    if (['today', 'overdue', 'upcoming', 'in_progress'].includes(view) && !papkaId && !bolimId) {
      s = s.or(`masul_id.is.null,masul_id.eq.${foydalanuvchiId}`)
    }

    switch (view) {
      case 'deleted':
        s = s.gte('deleted_at', new Date(`${kunQosh(b, -kun + 1)}T00:00:00Z`).toISOString())
        break
      case 'today':
        s = s.neq('status', 'done').lte('due_date', b)
        break
      case 'overdue':
        s = s.neq('status', 'done').lt('due_date', b)
        break
      case 'upcoming':
        s = s.neq('status', 'done').gt('due_date', b).lte('due_date', kunQosh(b, kun))
        break
      case 'in_progress':
        s = s.eq('status', 'in_progress')
        break
      case 'open':
        s = s.neq('status', 'done')
        break
      case 'completed':
        s = s
          .eq('status', 'done')
          .gte('completed_at', new Date(`${kunQosh(b, -kun + 1)}T00:00:00Z`).toISOString())
        break
    }
    if (papkaId) s = s.eq('folder_id', papkaId)
    if (bolimId) s = s.eq('section_id', bolimId)
    if (qidiruv) s = s.ilike('title', `%${qidiruv.replace(/[\\%_]/g, (x) => `\\${x}`)}%`)

    s =
      view === 'completed'
        ? s.order('completed_at', { ascending: false })
        : view === 'deleted'
          ? s.order('deleted_at', { ascending: false })
          : s
            .order('due_date', { ascending: true, nullsFirst: false })
            .order('priority', { ascending: true })
            .order('sort_order', { ascending: true })

    const [{ data, error }, nomlar] = await Promise.all([s.limit(limit + 1), papkaNomlari()])
    bazaXatosi(error)
    const qatorlar = data ?? []
    return natija({
      today: b,
      view,
      tasks: qatorlar.slice(0, limit).map((v) => vazifaKorinishi(v, nomlar)),
      has_more: qatorlar.length > limit,
    })
  }

  async function getTask(a: Argumentlar) {
    const v = await vazifaOl(idOl(a, 'task_id', true))
    const [{ data: bolalar, error }, nomlar] = await Promise.all([
      sb
        .from('tasks')
        .select('*')
        .eq('parent_id', v.id)
        .is('deleted_at', null)
        .order('sort_order', { ascending: true }),
      papkaNomlari(),
    ])
    bazaXatosi(error)
    return natija({
      task: vazifaKorinishi(v, nomlar),
      subtasks: (bolalar ?? []).map((x) => vazifaKorinishi(x)),
    })
  }

  async function createTask(a: Argumentlar) {
    const sarlavha = matnOl(a, 'title', 500)?.trim()
    if (!sarlavha) throw new AsbobXatosi('"title" majburiy')
    const izohMatni = matnOl(a, 'description', 10000)
    const sana = sanaOl(a, 'due_date') ?? null
    const vaqt = vaqtOl(a, 'due_time') ?? null
    if (vaqt && !sana) throw new AsbobXatosi('due_time faqat due_date bilan birga beriladi')
    const muhimlik = butunOl(a, 'priority', 1, 4) ?? 4
    const muddat = sanaOl(a, 'deadline') ?? null
    const qoida = rruleOl(a, 'recurrence') ?? null
    const otaId = idOl(a, 'parent_id') ?? null
    let bolimId = idOl(a, 'section_id') ?? null
    let papkaId = idOl(a, 'folder_id') ?? null

    if (otaId) {
      const ota = await vazifaOl(otaId)
      papkaId = ota.folder_id
      bolimId = ota.section_id
    } else if (bolimId) {
      const bolimniki = await bolimPapkasi(bolimId)
      if (papkaId && papkaId !== bolimniki) {
        throw new AsbobXatosi("section_id boshqa papkaga tegishli")
      }
      papkaId = bolimniki
    }
    if (!papkaId) {
      const { data, error } = await sb
        .from('folders')
        .select('id')
        .eq('is_inbox', true)
        .maybeSingle()
      bazaXatosi(error)
      if (!data) throw new AsbobXatosi('Kiruvchi papka topilmadi — folder_id bering')
      papkaId = data.id
    }

    const { data, error } = await sb
      .from('tasks')
      .insert({
        user_id: foydalanuvchiId,
        folder_id: papkaId,
        section_id: bolimId,
        parent_id: otaId,
        title: sarlavha,
        description: izohMatni?.trim() || null,
        due_date: sana,
        due_time: vaqt,
        deadline: muddat,
        priority: muhimlik,
        ...(qoida
          ? {
              rrule: qoida,
              rrule_start: sana ?? (await bugun()),
              rrule_from_completion: a.repeat_from_completion === true,
              recurrence: rruleEskiga(qoida),
              // Takrorlanuvchi vazifa sanasiz bo'lmaydi — ilova ham shunday
              due_date: sana ?? (await bugun()),
            }
          : {}),
        status: 'planned',
        sort_order: await keyingiTartib(papkaId, bolimId, otaId),
      })
      .select()
      .single()
    bazaXatosi(error)
    return natija({ task: vazifaKorinishi(data!) }, 'Vazifa yaratildi.')
  }

  async function updateTask(a: Argumentlar) {
    const id = idOl(a, 'task_id', true)
    const joriy = await vazifaOl(id)
    const oz: Database['public']['Tables']['tasks']['Update'] = {}

    if ('title' in a) {
      const t = matnOl(a, 'title', 500)?.trim()
      if (!t) throw new AsbobXatosi("Sarlavha bo'sh bo'lmasin")
      oz.title = t
    }
    if ('description' in a) oz.description = matnOl(a, 'description', 10000)?.trim() || null
    const sana = sanaOl(a, 'due_date')
    const vaqt = vaqtOl(a, 'due_time')
    if (sana !== undefined) oz.due_date = sana
    if (vaqt !== undefined) oz.due_time = vaqt
    // Sana olib tashlansa, vaqt ham ketadi (bazada cheklov bor)
    if (sana === null) oz.due_time = null
    const yakuniySana = sana === undefined ? joriy.due_date : sana
    if (oz.due_time && !yakuniySana) {
      throw new AsbobXatosi('due_time faqat due_date bilan birga beriladi')
    }
    const muhimlik = butunOl(a, 'priority', 1, 4)
    if (muhimlik !== undefined) oz.priority = muhimlik
    const muddat = sanaOl(a, 'deadline')
    if (muddat !== undefined) oz.deadline = muddat
    const foiz = butunOl(a, 'progress', 0, 100)
    if (foiz !== undefined) {
      if (foiz % 10 !== 0) throw new AsbobXatosi('"progress" 10 ga karrali bo\'lsin')
      if (joriy.status === 'done' && foiz !== 100) {
        throw new AsbobXatosi('Bajarilgan vazifa foizi 100 — avval reopen_task')
      }
      oz.progress = foiz
    }

    const qoida = rruleOl(a, 'recurrence')
    if (qoida !== undefined) {
      oz.rrule = qoida
      oz.recurrence = rruleEskiga(qoida)
      if (qoida) {
        // Qoida yangilansa hisob yangi boshlanish sanasidan boshlanadi
        const boshlanish = yakuniySana ?? (await bugun())
        oz.rrule_start = boshlanish
        if (!yakuniySana) oz.due_date = boshlanish
      } else {
        oz.rrule_start = null
      }
    }
    if (typeof a.repeat_from_completion === 'boolean') {
      oz.rrule_from_completion = a.repeat_from_completion
    }

    const papkaId = idOl(a, 'folder_id')
    const bolimBerildi = 'section_id' in a
    const bolimId = bolimBerildi ? (idOl(a, 'section_id') ?? null) : undefined

    if (papkaId !== undefined || bolimId !== undefined) {
      if (joriy.parent_id) {
        throw new AsbobXatosi("Kichik vazifa ota-vazifasi bilan birga ko'chadi")
      }
      let yangiPapka = papkaId ?? joriy.folder_id
      if (bolimId) {
        const bolimniki = await bolimPapkasi(bolimId)
        if (papkaId && papkaId !== bolimniki) {
          throw new AsbobXatosi('section_id boshqa papkaga tegishli')
        }
        yangiPapka = bolimniki
      }
      oz.folder_id = yangiPapka
      // Papka o'zgarib bo'lim aytilmasa, eski bo'lim yangi papkada yo'q
      oz.section_id =
        bolimId !== undefined ? bolimId : yangiPapka === joriy.folder_id ? joriy.section_id : null
    }

    if (Object.keys(oz).length === 0) {
      throw new AsbobXatosi("O'zgartirish uchun hech qanday maydon berilmadi")
    }

    const { data, error } = await sb.from('tasks').update(oz).eq('id', id).select().single()
    bazaXatosi(error)

    // Kichik vazifalar ota bilan bir papkada turadi
    if (oz.folder_id && oz.folder_id !== joriy.folder_id) {
      const { error: e2 } = await sb
        .from('tasks')
        .update({ folder_id: oz.folder_id, section_id: oz.section_id ?? null })
        .eq('parent_id', id)
      bazaXatosi(e2)
    }
    return natija({ task: vazifaKorinishi(data!) }, 'Vazifa yangilandi.')
  }

  async function completeTask(a: Argumentlar) {
    const id = idOl(a, 'task_id', true)
    const v = await vazifaOl(id)
    if (v.status === 'done') return natija({ task: vazifaKorinishi(v) }, 'Vazifa allaqachon bajarilgan.')

    const b = await bugun()
    const qoida = v.rrule ?? eskidanRrule(v.recurrence)
    const keyingi = qoida
      ? keyingiSana({
          rrule: qoida,
          boshlanish: v.rrule_start ?? v.due_date ?? b,
          asos: v.due_date ?? b,
          bugun: b,
          bajarilgandan: v.rrule_from_completion ?? false,
        })
      : null

    // `p_client_computed`: keyingi sana shu yerda hisoblandi (null —
    // takrorlanish yo'q/tugagan). Generatsiya qilingan turlarda bu
    // parametr hali yo'q, shu sababli argumentlar alohida tiplanadi.
    const rpcArgs = {
      task_id: id,
      include_subtasks: a.include_subtasks === true,
      p_next_due: keyingi,
      p_client_computed: true,
    } as Database['public']['Functions']['complete_task']['Args']
    const { data, error } = await sb.rpc('complete_task', rpcArgs)
    bazaXatosi(error)
    const yangi = data as unknown as VazifaQatori
    return natija(
      { task: vazifaKorinishi(yangi), next_due_date: keyingi ?? undefined },
      keyingi ? `Bajarildi. Keyingi takrorlanish: ${keyingi}.` : 'Vazifa bajarildi.'
    )
  }

  async function startTask(a: Argumentlar) {
    const id = idOl(a, 'task_id', true)
    const v = await vazifaOl(id)
    if (v.status === 'in_progress') return natija({ task: vazifaKorinishi(v) }, 'Vazifa allaqachon jarayonda.')
    if (v.status === 'done') throw new AsbobXatosi('Bajarilgan vazifani avval reopen_task bilan oching')
    const { data, error } = await sb.rpc('start_task', { task_id: id })
    bazaXatosi(error)
    return natija({ task: vazifaKorinishi(data as unknown as VazifaQatori) }, 'Vazifa boshlandi.')
  }

  async function reopenTask(a: Argumentlar) {
    const id = idOl(a, 'task_id', true)
    const v = await vazifaOl(id)
    if (v.status === 'planned') return natija({ task: vazifaKorinishi(v) }, 'Vazifa allaqachon rejada.')
    const { data, error } = await sb.rpc(
      v.status === 'done' ? 'undo_complete_task' : 'move_back',
      { task_id: id }
    )
    bazaXatosi(error)
    return natija({ task: vazifaKorinishi(data as unknown as VazifaQatori) }, 'Vazifa qayta ochildi.')
  }

  async function deleteTask(a: Argumentlar) {
    const id = idOl(a, 'task_id', true)
    const v = await vazifaOl(id)
    const { error } = await sb
      .from('tasks')
      .update({ deleted_at: new Date().toISOString() })
      .or(`id.eq.${id},parent_id.eq.${id}`)
      .is('deleted_at', null)
    bazaXatosi(error)
    return natija({ deleted_task_id: id, title: v.title }, "Vazifa o'chirildi.")
  }

  async function createFolder(a: Argumentlar) {
    const nom = matnOl(a, 'name', 120)?.trim()
    if (!nom) throw new AsbobXatosi('"name" majburiy')
    const rang = rangOl(a, 'color')
    const izohMatni = matnOl(a, 'description', 2000)?.trim() || null
    const { data: oxirgi } = await sb
      .from('folders')
      .select('sort_order')
      .order('sort_order', { ascending: false })
      .limit(1)
    const { data, error } = await sb
      .from('folders')
      .insert({
        user_id: foydalanuvchiId,
        name: nom,
        ...(rang ? { color: rang } : {}),
        izoh: izohMatni,
        sort_order: (oxirgi?.[0]?.sort_order ?? -1) + 1,
      })
      .select('id, name, color')
      .single()
    bazaXatosi(error)
    return natija({ folder: data }, 'Papka yaratildi.')
  }

  async function papkaOl(id: string) {
    const { data, error } = await sb
      .from('folders')
      .select('id, name, color, izoh, is_inbox, is_projects, is_archived')
      .eq('id', id)
      .maybeSingle()
    bazaXatosi(error)
    if (!data) throw new AsbobXatosi('Papka topilmadi')
    return data
  }

  async function bolimOl(id: string) {
    const { data, error } = await sb
      .from('sections')
      .select('id, folder_id, name, izoh, havola')
      .eq('id', id)
      .maybeSingle()
    bazaXatosi(error)
    if (!data) throw new AsbobXatosi("Bo'lim topilmadi")
    return data
  }

  function papkaKorinishi(p: Awaited<ReturnType<typeof papkaOl>>) {
    return {
      id: p.id,
      name: p.name,
      color: p.color,
      description: p.izoh || undefined,
      is_archived: p.is_archived || undefined,
    }
  }

  function bolimKorinishi(b: Awaited<ReturnType<typeof bolimOl>>) {
    return {
      id: b.id,
      folder_id: b.folder_id,
      name: b.name,
      description: b.izoh || undefined,
      link: b.havola || undefined,
    }
  }

  async function ochiqVazifalarSoni(ustun: 'folder_id' | 'section_id', id: string) {
    const { count, error } = await sb
      .from('tasks')
      .select('id', { count: 'exact', head: true })
      .eq(ustun, id)
      .is('deleted_at', null)
    bazaXatosi(error)
    return count ?? 0
  }

  async function updateFolder(a: Argumentlar) {
    const id = idOl(a, 'folder_id', true)
    await papkaOl(id)
    const oz: Database['public']['Tables']['folders']['Update'] = {}
    if ('name' in a) {
      const nom = matnOl(a, 'name', 120)?.trim()
      if (!nom) throw new AsbobXatosi("Nom bo'sh bo'lmasin")
      oz.name = nom
    }
    const rang = rangOl(a, 'color')
    if (rang) oz.color = rang
    if ('description' in a) oz.izoh = matnOl(a, 'description', 2000)?.trim() || null
    if (typeof a.archived === 'boolean') oz.is_archived = a.archived
    if (Object.keys(oz).length === 0) {
      throw new AsbobXatosi("O'zgartirish uchun hech qanday maydon berilmadi")
    }
    const { error } = await sb.from('folders').update(oz).eq('id', id)
    bazaXatosi(error)
    return natija({ folder: papkaKorinishi(await papkaOl(id)) }, 'Papka yangilandi.')
  }

  async function deleteFolder(a: Argumentlar) {
    const id = idOl(a, 'folder_id', true)
    const p = await papkaOl(id)
    if (p.is_inbox || p.is_projects) {
      throw new AsbobXatosi(`"${p.name}" papkasini o'chirib bo'lmaydi`)
    }
    const soni = await ochiqVazifalarSoni('folder_id', id)
    const { error } = await sb.from('folders').delete().eq('id', id)
    bazaXatosi(error)
    return natija(
      { deleted_folder_id: id, name: p.name, deleted_tasks: soni },
      `"${p.name}" papkasi o'chirildi (${soni} ta vazifa bilan).`
    )
  }

  async function createSection(a: Argumentlar) {
    const papkaId = idOl(a, 'folder_id', true)
    await papkaOl(papkaId)
    const nom = matnOl(a, 'name', 120)?.trim()
    if (!nom) throw new AsbobXatosi('"name" majburiy')
    const izohMatni = matnOl(a, 'description', 2000)?.trim() || null
    const havola = havolaOl(a, 'link') ?? null
    const { data: oxirgi } = await sb
      .from('sections')
      .select('sort_order')
      .eq('folder_id', papkaId)
      .order('sort_order', { ascending: false })
      .limit(1)
    const { data, error } = await sb
      .from('sections')
      .insert({
        user_id: foydalanuvchiId,
        folder_id: papkaId,
        name: nom,
        izoh: izohMatni,
        havola,
        sort_order: (oxirgi?.[0]?.sort_order ?? -1) + 1,
      })
      .select('id, folder_id, name, izoh, havola')
      .single()
    bazaXatosi(error)
    return natija({ section: bolimKorinishi(data!) }, "Bo'lim yaratildi.")
  }

  async function updateSection(a: Argumentlar) {
    const id = idOl(a, 'section_id', true)
    await bolimOl(id)
    const oz: Database['public']['Tables']['sections']['Update'] = {}
    if ('name' in a) {
      const nom = matnOl(a, 'name', 120)?.trim()
      if (!nom) throw new AsbobXatosi("Nom bo'sh bo'lmasin")
      oz.name = nom
    }
    if ('description' in a) oz.izoh = matnOl(a, 'description', 2000)?.trim() || null
    const havola = havolaOl(a, 'link')
    if (havola !== undefined) oz.havola = havola
    if (Object.keys(oz).length === 0) {
      throw new AsbobXatosi("O'zgartirish uchun hech qanday maydon berilmadi")
    }
    const { data, error } = await sb
      .from('sections')
      .update(oz)
      .eq('id', id)
      .select('id, folder_id, name, izoh, havola')
      .single()
    bazaXatosi(error)
    return natija({ section: bolimKorinishi(data!) }, "Bo'lim yangilandi.")
  }

  async function deleteSection(a: Argumentlar) {
    const id = idOl(a, 'section_id', true)
    const b = await bolimOl(id)
    const soni = await ochiqVazifalarSoni('section_id', id)
    const { error } = await sb.from('sections').delete().eq('id', id)
    bazaXatosi(error)
    return natija(
      { deleted_section_id: id, name: b.name, deleted_tasks: soni },
      `"${b.name}" bo'limi o'chirildi (${soni} ta vazifa bilan).`
    )
  }

  async function restoreTask(a: Argumentlar) {
    const id = idOl(a, 'task_id', true)
    const { data: v, error } = await sb.from('tasks').select('*').eq('id', id).maybeSingle()
    bazaXatosi(error)
    if (!v) throw new AsbobXatosi('Vazifa topilmadi')
    if (!v.deleted_at) return natija({ task: vazifaKorinishi(v) }, "Vazifa o'chirilmagan.")
    if (v.parent_id) {
      const { data: ota } = await sb
        .from('tasks')
        .select('deleted_at')
        .eq('id', v.parent_id)
        .maybeSingle()
      if (ota?.deleted_at) {
        throw new AsbobXatosi(`Avval ota vazifani tiklang (task_id: ${v.parent_id})`)
      }
    }
    // Faqat shu vazifa bilan BIRGA o'chgan kichik vazifalar qaytadi;
    // undan oldin alohida o'chirilganlari o'chirilganicha qoladi
    const { error: e2 } = await sb
      .from('tasks')
      .update({ deleted_at: null })
      .or(`id.eq.${id},parent_id.eq.${id}`)
      .eq('deleted_at', v.deleted_at)
    bazaXatosi(e2)
    return natija({ task: vazifaKorinishi({ ...v, deleted_at: null }) }, 'Vazifa tiklandi.')
  }

  const bajaruvchilar: Record<string, (a: Argumentlar) => Promise<AsbobNatijasi>> = {
    update_folder: updateFolder,
    delete_folder: deleteFolder,
    create_section: createSection,
    update_section: updateSection,
    delete_section: deleteSection,
    restore_task: restoreTask,
    list_folders: listFolders,
    list_tasks: listTasks,
    get_task: getTask,
    create_task: createTask,
    update_task: updateTask,
    complete_task: completeTask,
    start_task: startTask,
    reopen_task: reopenTask,
    delete_task: deleteTask,
    create_folder: createFolder,
  }

  return {
    royxat: ASBOBLAR,
    chaqir: (nom, argumentlar) => {
      const f = bajaruvchilar[nom]
      if (!f) throw new AsbobXatosi(`Noma'lum asbob: ${nom}`)
      return f(argumentlar)
    },
  }
}

