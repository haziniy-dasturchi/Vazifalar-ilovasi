/**
 * Xayriya tasdiqlanganda Telegram guruhga ("Samara fikrlar") boradigan
 * xabar — sof mantiq (Deno ham, vitest ham ishlata oladi).
 *
 * Maqsad: qo'llab-quvvatlaganlarni Samara rasmiy kanalida e'tirof etish.
 * Ism kanalda faqat odam ROZI bo'lsa (`etirof`) tilga olinadi — xabarda
 * buni aniq ko'rsatamiz, adashib e'lon qilinmasin.
 */

import { htmlQochir, toshkentVaqti } from './fikr.ts'

const sonFormat = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')

export function xayriyaXabari(
  x: { summa_tiyin: number; izoh: string | null; etirof: boolean; tizim: string },
  kimdan: { ism: string | null; email: string | null },
  vaqt: Date
): string {
  const ism = kimdan.ism?.trim() || 'Ismsiz'
  const email = kimdan.email ? ` (${htmlQochir(kimdan.email)})` : ''
  const som = Math.round(x.summa_tiyin / 100)
  return [
    `<b>💚 Yangi xayriya: ${sonFormat(som)} so‘m</b>`,
    '',
    `👤 <b>Kimdan:</b> ${htmlQochir(ism)}${email}`,
    `🕒 <b>Qachon:</b> ${toshkentVaqti(vaqt)}`,
    `💳 <b>Orqali:</b> ${x.tizim === 'click' ? 'Click' : 'Payme'}`,
    x.etirof
      ? '📣 Kanalda ismi bilan e‘tirof etishga <b>rozi</b>'
      : '🔒 Ismini kanalda e‘lon qilmang (rozilik berilmagan)',
    '',
    x.izoh?.trim() ? `💬 ${htmlQochir(x.izoh.trim())}` : '💬 <i>Izoh qoldirilmagan</i>',
  ].join('\n')
}

/** Telegram'ga yuborish. Sozlanmagan yoki yiqilsa — `false`, xato otmaydi */
export async function telegramgaYubor(
  matn: string,
  token: string | undefined,
  chat: string | undefined
): Promise<boolean> {
  if (!token || !chat) return false
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chat,
        text: matn,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    })
    if (!r.ok) console.error('Telegram xatosi', r.status, await r.text())
    return r.ok
  } catch (e) {
    console.error('Telegram bilan aloqa yo‘q', e)
    return false
  }
}
