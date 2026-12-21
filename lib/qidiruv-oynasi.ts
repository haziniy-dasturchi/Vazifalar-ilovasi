/**
 * Global qidiruv oynasining ochiq/yopiqligi — `offline-oynasi.ts`
 * kabi oddiy obuna. Uni ochadigan joylar (yon panel tugmasi, telefon
 * sarlavhasi, Ctrl+K) daraxtning turli shoxlarida turadi.
 */

let ochiqmi = false
const tinglovchilar = new Set<() => void>()

export function qidiruvOchiqmi() {
  return ochiqmi
}

export function qidiruvgaObuna(fn: () => void) {
  tinglovchilar.add(fn)
  return () => {
    tinglovchilar.delete(fn)
  }
}

function ozgartir(yangi: boolean) {
  if (ochiqmi === yangi) return
  ochiqmi = yangi
  tinglovchilar.forEach((fn) => fn())
}

export const qidiruvniOch = () => ozgartir(true)
export const qidiruvniYop = () => ozgartir(false)

/** Klaviatura belgisi: Mac'da ⌘K, boshqasida Ctrl K */
export function qisqaTugmaMatni(): string {
  if (typeof navigator === 'undefined') return 'Ctrl K'
  return /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘K' : 'Ctrl K'
}
