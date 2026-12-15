import { describe, expect, it, vi } from 'vitest'
import {
  AsbobXatosi,
  PROTOKOL_VERSIYALARI,
  xabarniQaytaIshla,
  type AsbobBajaruvchi,
} from './protokol'
import { ASBOBLAR, asboblarniYarat, kunQosh, mintaqadaBugun } from './asboblar'
import { bearerOl } from './token'

function bajaruvchi(chaqir: AsbobBajaruvchi['chaqir'] = vi.fn()): () => AsbobBajaruvchi {
  return () => ({ royxat: ASBOBLAR, chaqir })
}

describe('MCP protokol', () => {
  it('initialize — mijoz versiyasini qaytaradi, tanimasa eng yangisini', async () => {
    const a = await xabarniQaytaIshla(
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } },
      bajaruvchi()
    )
    expect(a).toMatchObject({ id: 1, result: { protocolVersion: '2025-03-26' } })

    const b = await xabarniQaytaIshla(
      { jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '1999-01-01' } },
      bajaruvchi()
    )
    expect(b).toMatchObject({ result: { protocolVersion: PROTOKOL_VERSIYALARI[0] } })
  })

  it('bildirishnomaga javob berilmaydi', async () => {
    expect(
      await xabarniQaytaIshla({ jsonrpc: '2.0', method: 'notifications/initialized' }, bajaruvchi())
    ).toBeNull()
  })

  it("noto'g'ri so'rov va noma'lum usul — JSON-RPC xatosi", async () => {
    expect(await xabarniQaytaIshla({ foo: 1 }, bajaruvchi())).toMatchObject({
      error: { code: -32600 },
    })
    expect(
      await xabarniQaytaIshla({ jsonrpc: '2.0', id: 3, method: 'resources/list' }, bajaruvchi())
    ).toMatchObject({ error: { code: -32601 } })
  })

  it("tools/list barcha asboblarni izohlari bilan qaytaradi", async () => {
    const j = (await xabarniQaytaIshla(
      { jsonrpc: '2.0', id: 4, method: 'tools/list' },
      bajaruvchi()
    )) as { result: { tools: typeof ASBOBLAR } }
    expect(j.result.tools.length).toBe(ASBOBLAR.length)
    for (const t of j.result.tools) {
      expect(t.annotations.title).toBeTruthy()
      expect(typeof t.annotations.readOnlyHint).toBe('boolean')
      expect(typeof t.annotations.destructiveHint).toBe('boolean')
      expect(t.inputSchema.type).toBe('object')
    }
    // Faqat o'chirish asboblari "destructive"
    expect(j.result.tools.filter((t) => t.annotations.destructiveHint).map((t) => t.name)).toEqual([
      'delete_task',
      'delete_folder',
      'delete_section',
    ])
    // Nomlar takrorlanmaydi, har biri `required` maydonlari schemada bor
    expect(new Set(j.result.tools.map((t) => t.name)).size).toBe(j.result.tools.length)
    for (const t of j.result.tools) {
      const props = Object.keys(t.inputSchema.properties ?? {})
      for (const r of (t.inputSchema.required as string[] | undefined) ?? []) {
        expect(props).toContain(r)
      }
    }
  })

  it('asbob xatosi isError natija bo\'ladi, protokol xatosi emas', async () => {
    const chaqir = vi.fn().mockRejectedValue(new AsbobXatosi('Vazifa topilmadi'))
    const j = await xabarniQaytaIshla(
      { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'get_task', arguments: {} } },
      bajaruvchi(chaqir)
    )
    expect(j).toMatchObject({
      result: { isError: true, content: [{ type: 'text', text: 'Vazifa topilmadi' }] },
    })
  })

  it("noma'lum asbob — parametr xatosi", async () => {
    const j = await xabarniQaytaIshla(
      { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'yoq' } },
      bajaruvchi()
    )
    expect(j).toMatchObject({ error: { code: -32602 } })
  })
})

describe('asbob kirishini tekshirish (bazaga yetmasdan)', () => {
  // Bazaga murojaat bo'lsa test yiqiladi — xato undan oldin chiqishi kerak
  const sb = new Proxy({}, {
    get() {
      throw new Error('bazaga murojaat kutilmagan')
    },
  }) as Parameters<typeof asboblarniYarat>[0]
  const { chaqir } = asboblarniYarat(sb, '00000000-0000-0000-0000-000000000000')

  it("noto'g'ri takrorlanish qoidasi rad etiladi", async () => {
    await expect(
      chaqir('create_task', { title: 'x', recurrence: 'har kuni' })
    ).rejects.toBeInstanceOf(AsbobXatosi)
    await expect(
      chaqir('create_task', { title: 'x', recurrence: 'FREQ=HOURLY' })
    ).rejects.toBeInstanceOf(AsbobXatosi)
  })

  it("noto'g'ri muddat va ID rad etiladi", async () => {
    await expect(chaqir('create_task', { title: 'x', deadline: '15.12.2026' })).rejects.toBeInstanceOf(
      AsbobXatosi
    )
    await expect(chaqir('delete_folder', { folder_id: 'yoq' })).rejects.toBeInstanceOf(AsbobXatosi)
    await expect(chaqir('update_section', {})).rejects.toBeInstanceOf(AsbobXatosi)
  })
})

describe('yordamchilar', () => {
  it('mintaqadaBugun — Toshkent UTC dan 5 soat oldinda', () => {
    const hozir = new Date('2026-12-10T20:30:00Z')
    expect(mintaqadaBugun('Asia/Tashkent', hozir)).toBe('2026-12-11')
    expect(mintaqadaBugun('UTC', hozir)).toBe('2026-12-10')
    expect(mintaqadaBugun('Yaroqsiz/Mintaqa', hozir)).toBe('2026-12-11')
  })

  it('kunQosh oy va yil chegarasidan o\'tadi', () => {
    expect(kunQosh('2026-12-30', 3)).toBe('2027-01-02')
    expect(kunQosh('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('bearerOl', () => {
    expect(bearerOl('Bearer abc.def')).toBe('abc.def')
    expect(bearerOl('bearer  x')).toBe('x')
    expect(bearerOl('Basic x')).toBeNull()
    expect(bearerOl(null)).toBeNull()
  })
})
