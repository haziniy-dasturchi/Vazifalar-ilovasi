/**
 * MCP (Model Context Protocol) — JSON-RPC qatlami.
 *
 * Nega SDK emas, o'zimiz: bizga protokolning kichik bir qismi kerak —
 * `initialize`, `tools/list`, `tools/call`, `ping`. Server holatsiz
 * (stateless): har so'rov alohida, sessiya saqlanmaydi, javob doim
 * oddiy `application/json` (Streamable HTTP buni ruxsat etadi, SSE
 * shart emas). Bu Vercel'ning qisqa yashovchi funksiyalariga aynan
 * mos keladi. Bu modul tarmoq va bazadan butunlay xoli — shuning
 * uchun alohida test qilinadi.
 */

/** Biz tushunadigan protokol versiyalari, eng yangisi birinchi */
export const PROTOKOL_VERSIYALARI = ['2025-06-18', '2025-03-26', '2024-11-05'] as const

export const SERVER_MALUMOTI = {
  name: 'samara',
  title: 'Samara',
  version: '1.0.0',
} as const

export const KORSATMA =
  "Samara — vazifalar va kun rejasi ilovasi. Vazifalar papkalarda (folder) turadi, " +
  "papka ichida bo'limlar (section) bo'lishi mumkin. Har foydalanuvchida bitta " +
  "Kiruvchi (inbox) papka bor — papka ko'rsatilmasa vazifa o'sha yerga tushadi. " +
  'Muhimlik: 1 eng muhim, 4 oddiy. Sanalar YYYY-MM-DD, vaqt HH:MM, ' +
  "foydalanuvchining o'z vaqt mintaqasida. ID'larni list_folders / list_tasks dan oling. " +
  "delete_task qaytariladi (restore_task), delete_folder va delete_section esa ichidagi " +
  "vazifalar bilan butunlay o'chiradi — ulardan oldin foydalanuvchidan tasdiq oling."

export type JsonRpcId = string | number | null

export type JsonRpcSorov = {
  jsonrpc: '2.0'
  id?: JsonRpcId
  method: string
  params?: Record<string, unknown>
}

export type JsonRpcJavob =
  | { jsonrpc: '2.0'; id: JsonRpcId; result: unknown }
  | { jsonrpc: '2.0'; id: JsonRpcId; error: { code: number; message: string; data?: unknown } }

export const XATO = {
  tahlil: -32700,
  sorov: -32600,
  usulYoq: -32601,
  parametr: -32602,
  ichki: -32603,
} as const

export type AsbobIzohlari = {
  title: string
  readOnlyHint: boolean
  destructiveHint: boolean
  idempotentHint: boolean
  openWorldHint: boolean
}

export type AsbobTavsifi = {
  name: string
  title: string
  description: string
  inputSchema: Record<string, unknown>
  annotations: AsbobIzohlari
}

export type AsbobNatijasi = {
  content: { type: 'text'; text: string }[]
  structuredContent?: Record<string, unknown>
  isError?: boolean
}

/** Asbobni bajaruvchi — protokol qatlami uning ichini bilmaydi */
export type AsbobBajaruvchi = {
  royxat: AsbobTavsifi[]
  chaqir: (nom: string, argumentlar: Record<string, unknown>) => Promise<AsbobNatijasi>
}

/** Foydalanuvchiga ko'rinadigan xato (masalan, "vazifa topilmadi") */
export class AsbobXatosi extends Error {}

export function xatoJavob(id: JsonRpcId, code: number, message: string): JsonRpcJavob {
  return { jsonrpc: '2.0', id, error: { code, message } }
}

function sorovmi(x: unknown): x is JsonRpcSorov {
  if (!x || typeof x !== 'object') return false
  const s = x as Record<string, unknown>
  return (
    s.jsonrpc === '2.0' &&
    typeof s.method === 'string' &&
    (s.params === undefined || (typeof s.params === 'object' && s.params !== null))
  )
}

export function versiyaniTanla(soralgan: unknown): string {
  return typeof soralgan === 'string' &&
    (PROTOKOL_VERSIYALARI as readonly string[]).includes(soralgan)
    ? soralgan
    : PROTOKOL_VERSIYALARI[0]
}

/**
 * Bitta xabarni qayta ishlaydi. Bildirishnoma (`id` yo'q) uchun
 * `null` qaytadi — unga javob yuborilmaydi.
 */
export async function xabarniQaytaIshla(
  xabar: unknown,
  asboblar: () => AsbobBajaruvchi
): Promise<JsonRpcJavob | null> {
  if (!sorovmi(xabar)) {
    const id = (xabar as { id?: JsonRpcId } | null)?.id ?? null
    return xatoJavob(id, XATO.sorov, "Noto'g'ri JSON-RPC so'rovi")
  }

  const bildirishnoma = xabar.id === undefined
  const id = xabar.id ?? null
  const params = xabar.params ?? {}

  // Mijozdan keladigan bildirishnomalar (`notifications/initialized`
  // va h.k.) — holatsiz serverda ularga hech narsa qilish shart emas
  if (bildirishnoma) return null

  try {
    switch (xabar.method) {
      case 'initialize':
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: versiyaniTanla(params.protocolVersion),
            capabilities: { tools: { listChanged: false } },
            serverInfo: SERVER_MALUMOTI,
            instructions: KORSATMA,
          },
        }

      case 'ping':
        return { jsonrpc: '2.0', id, result: {} }

      case 'tools/list':
        return { jsonrpc: '2.0', id, result: { tools: asboblar().royxat } }

      case 'tools/call': {
        const nom = params.name
        if (typeof nom !== 'string') {
          return xatoJavob(id, XATO.parametr, "Asbob nomi ko'rsatilmagan")
        }
        const bajaruvchi = asboblar()
        if (!bajaruvchi.royxat.some((a) => a.name === nom)) {
          return xatoJavob(id, XATO.parametr, `Noma'lum asbob: ${nom}`)
        }
        const argumentlar =
          params.arguments && typeof params.arguments === 'object'
            ? (params.arguments as Record<string, unknown>)
            : {}
        try {
          return { jsonrpc: '2.0', id, result: await bajaruvchi.chaqir(nom, argumentlar) }
        } catch (e) {
          // Asbob ichidagi xato — protokol xatosi emas: model uni
          // ko'rib, so'rovni tuzatib qayta urinishi mumkin
          const matn =
            e instanceof AsbobXatosi
              ? e.message
              : 'Ichki xato yuz berdi. Birozdan keyin qayta urinib ko\'ring.'
          if (!(e instanceof AsbobXatosi)) console.error('[mcp] asbob xatosi', nom, e)
          return {
            jsonrpc: '2.0',
            id,
            result: { content: [{ type: 'text', text: matn }], isError: true },
          }
        }
      }

      default:
        return xatoJavob(id, XATO.usulYoq, `Usul topilmadi: ${xabar.method}`)
    }
  } catch (e) {
    console.error('[mcp] ichki xato', e)
    return xatoJavob(id, XATO.ichki, 'Ichki xato')
  }
}
