import type { Task } from '@/types/vazifalar'

/**
 * Vazifalarni ota va subtasklarga ajratish (iyerarxiya faqat 1 daraja).
 *
 * Muhim: "Bugun" yoki "Kelgusi" kabi ro'yxatlarda subtask ko'rinib,
 * uning ota-vazifasi ro'yxatga tushmasligi mumkin (masalan, ota-vazifa
 * sanasi boshqa kun). Bunday subtask yo'qolib qolmasligi uchun u
 * mustaqil qator sifatida ko'rsatiladi.
 */
export function iyerarxiya(vazifalar: Task[]) {
  const mavjudId = new Set(vazifalar.map((v) => v.id))
  const otalar: Task[] = []
  const bolalar = new Map<string, Task[]>()

  for (const v of vazifalar) {
    const otaRoyxatda = v.parent_id !== null && mavjudId.has(v.parent_id)

    if (otaRoyxatda) {
      const royxat = bolalar.get(v.parent_id!)
      if (royxat) royxat.push(v)
      else bolalar.set(v.parent_id!, [v])
    } else {
      otalar.push(v)
    }
  }

  return { otalar, bolalar }
}

/** Ro'yxatda faqat ota-vazifalarni ko'rsatish uchun: subtasklari bor-yo'qligi */
export function subtasklar(bolalar: Map<string, Task[]>, otaId: string) {
  return bolalar.get(otaId) ?? []
}

/**
 * "Bugun" ro'yxatidagi (`useBugungiVazifalar`) vazifalarni "bajarilgan"
 * guruhga ajratadi — shu jumladan takrorlanib, bugun bajarilgandan
 * so'ng keyingi sanaga ko'chib ketganlarini ham.
 *
 * Nega kerak: server takrorlanuvchi vazifani bajarilgandan so'ng
 * DARHOL keyingi sanaga suradi va holatini "planned"ga qaytaradi —
 * shuning uchun uning qatori hech qachon `status === 'done'` bo'lib
 * qolmaydi. `lib/queries/vazifalar.ts`dagi so'rov bunday vazifalarni
 * (hozirgi holati "planned", sanasi kelajakda) `task_events`
 * jurnalidan topib, ro'yxatga qo'shib beradi — bu yerda esa ular
 * ko'rsatish uchun "done"/"bugun" qilib almashtiriladi.
 *
 * Bunday qatorni qayta bosib bekor qilish MUMKIN: `undo_complete_task`
 * sanani bajarishdan oldingi holatiga qaytaradi (`tasks.prev_due_date`).
 * Avval bu imkonsiz edi va doira umuman o'chirib qo'yilgandi.
 */
export function bugungiBajarilganlar(vazifalar: Task[], bugun: string) {
  const haqiqiyBajarilgan = vazifalar.filter((v) => v.status === 'done')
  const takrorBajarilgan = vazifalar.filter(
    (v) => v.status !== 'done' && v.due_date !== null && v.due_date > bugun
  )

  const bajarilgan = [
    ...haqiqiyBajarilgan,
    ...takrorBajarilgan.map((v) => ({ ...v, status: 'done' as const, due_date: bugun })),
  ]

  return { bajarilgan }
}

/**
 * Ro'yxat tartibi: avval bajarilmagan ishlar, oxirida bajarilganlar.
 *
 * Bajarilgan vazifa ro'yxat boshida turganda foydalanuvchi har safar
 * uni aylanib o'tishga majbur bo'ladi — e'tibor allaqachon
 * tugatilgan ishga ketadi. Qolgan ishlar ko'zga birinchi tashlanishi
 * kerak.
 */
export function saralash(vazifalar: Task[]): Task[] {
  return [...vazifalar].sort(
    (a, b) =>
      Number(a.status === 'done') - Number(b.status === 'done') ||
      a.priority - b.priority ||
      a.sort_order - b.sort_order ||
      a.created_at.localeCompare(b.created_at)
  )
}

/**
 * Papka, loyiha va kichik vazifalar ro'yxati tartibi — QO'LDA
 * belgilangan (`sort_order`, surib o'zgartiriladi).
 *
 * Bajarilganlar baribir oxirida. Hech qachon surilmagan ro'yxatda
 * `sort_order` hammasida 0 bo'ladi — shunda avvalgidek muhimlik va
 * qo'shilgan vaqt bo'yicha tartiblanadi, ya'ni bu o'zgarish eski
 * foydalanuvchilarning ko'rinishini buzmaydi. Bir marta surilgach
 * ro'yxat 0..n-1 deb raqamlanadi va odam qo'ygan tartib ustun bo'ladi.
 */
export function qolTartibi(vazifalar: Task[]): Task[] {
  return [...vazifalar].sort(
    (a, b) =>
      Number(a.status === 'done') - Number(b.status === 'done') ||
      a.sort_order - b.sort_order ||
      a.priority - b.priority ||
      a.created_at.localeCompare(b.created_at)
  )
}

/**
 * "Aqlli" ro'yxatlar (Bugun, Jarayonda, Kelgusi, Kechki reja) uchun.
 *
 * Asosiy qoida — sahifaning o'z tartibi (Bugun'da: vaqt bo'yicha,
 * ertarog'i tepada). Faqat odam QO'LDA SURGAN vazifalar istisno: ular
 * `kun_tartibi` da yozilgan o'rinda "qadalib" turadi, qolganlari esa
 * ular atrofida vaqt tartibida oqadi. Shunda bitta ishni surish
 * butun ro'yxatni qo'lda tartiblanganga aylantirib qo'ymaydi.
 * Bajarilganlar baribir oxirida.
 *
 * `asosiy` — sahifa allaqachon o'z qoidasi bilan tartiblagan ro'yxat.
 */
export function kunTartibi(asosiy: Task[]): Task[] {
  const ochiq = asosiy.filter((v) => v.status !== 'done')
  const bajarilgan = asosiy.filter((v) => v.status === 'done')
  const qadalgan = ochiq
    .filter((v) => v.kun_tartibi !== null)
    .sort((a, b) => a.kun_tartibi! - b.kun_tartibi!)
  const natija = ochiq.filter((v) => v.kun_tartibi === null)
  for (const v of qadalgan) {
    natija.splice(Math.min(v.kun_tartibi!, natija.length), 0, v)
  }
  return [...natija, ...bajarilgan]
}

/**
 * Bir kunlik ro'yxat ("Bugun", "Kechki reja") uchun tartib: vaqti
 * qo'yilgan ishlar xronologik (ertaroq vaqt tepada), vaqtsizlari
 * ulardan keyin. Kechikkanlar aralash kunlardan iborat bo'lgani uchun
 * avval sana bo'yicha solishtiriladi. Teng holatda — `saralash` tartibi.
 */
export function vaqtBoyichaSaralash(vazifalar: Task[]): Task[] {
  const asosiy = saralash(vazifalar)
  const orni = new Map(asosiy.map((v, i) => [v.id, i]))
  return asosiy.sort(
    (a, b) =>
      Number(a.status === 'done') - Number(b.status === 'done') ||
      (a.due_date ?? '').localeCompare(b.due_date ?? '') ||
      Number(!a.due_time) - Number(!b.due_time) ||
      (a.due_time ?? '').localeCompare(b.due_time ?? '') ||
      orni.get(a.id)! - orni.get(b.id)!
  )
}
