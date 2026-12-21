/**
 * Ulashilgan papkada bitta vazifa — bir nechta ijrochi ("har biri
 * bajaradi"). Baza tomoni: `20261221090000_vazifa_ijrochilari.sql`.
 *
 *   * `ijrochilar` — kimlar bajaradi (2+ bo'lsa — har biri alohida);
 *   * `ijro_holati` — kim qachon bajargani: {"<user_id>": "<vaqt>"};
 *   * hammasi bajargach vazifa o'zi "done" bo'ladi.
 *
 * Bu yerda faqat sof mantiq — kesh (optimistik yangilash) va qator
 * ko'rinishi bir xil qoidaga tayansin.
 *
 * Migratsiya hali qo'llanmagan bazada ustunlar umuman kelmaydi
 * (`undefined`) — hamma funksiya buni "ijrochi yo'q" deb qabul qiladi.
 */

export type IjroHolati = Record<string, string>

type IjroVazifa = {
  masul_id?: string | null
  ijrochilar?: string[] | null
  ijro_holati?: unknown
}

/** Bazada yangi ustunlar bormi (migratsiya qo'llanganmi) */
export function ijrochilarUstuniBormi(v: IjroVazifa | undefined | null): boolean {
  return Array.isArray(v?.ijrochilar)
}

/** Ijrochilar ro'yxati; eski yozuvda — mas'ulning o'zi */
export function ijrochilarRoyxati(v: IjroVazifa): string[] {
  if (Array.isArray(v.ijrochilar) && v.ijrochilar.length > 0) return v.ijrochilar
  return v.masul_id ? [v.masul_id] : []
}

export function ijroHolati(v: IjroVazifa): IjroHolati {
  const h = v.ijro_holati
  if (!h || typeof h !== 'object' || Array.isArray(h)) return {}
  return h as IjroHolati
}

/** "Har biri bajaradi" rejimi: 2 va undan ko'p ijrochi */
export function kopIjrochilimi(v: IjroVazifa): boolean {
  return ijrochilarRoyxati(v).length >= 2
}

/** Bajarib bo'lgan ijrochilar (ro'yxat tartibida) */
export function bajarganlar(v: IjroVazifa): string[] {
  const h = ijroHolati(v)
  return ijrochilarRoyxati(v).filter((id) => id in h)
}

/** Men ijrochiman va o'z qismimni ALOHIDA belgilashim kerakmi */
export function ozQismimmi(v: IjroVazifa, men: string | undefined): boolean {
  return Boolean(men) && kopIjrochilimi(v) && ijrochilarRoyxati(v).includes(men!)
}

export function menBajardimmi(v: IjroVazifa, men: string | undefined): boolean {
  return Boolean(men) && men! in ijroHolati(v)
}

/** Belgilashdan keyingi holat (server `ijrochi_bajardi` bilan bir xil) */
export function holatniBelgila(
  h: IjroHolati,
  men: string,
  bajardi: boolean,
  hozir: string
): IjroHolati {
  const yangi = { ...h }
  if (bajardi) yangi[men] = hozir
  else delete yangi[men]
  return yangi
}

export function hammasiBajardimi(ijrochilar: string[], h: IjroHolati): boolean {
  return ijrochilar.length > 0 && ijrochilar.every((id) => id in h)
}
