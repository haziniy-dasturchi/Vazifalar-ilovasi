'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, X } from 'lucide-react'
import { useTil } from '@/components/app/til-provayder'
import { OvozTugmasi } from './ovoz-tugmasi'
import { TUR_QADAMLARI, nishonniTop } from '@/lib/bolimlar-turi'
import { ovozBormi, ovozniToxtat, useOvoz, useOvozHolati } from '@/lib/ovoz'
import { useOrqagaYopish } from '@/lib/orqaga'

type Joy = { x: number; y: number; w: number; h: number }

const BOSHLIQ = 6
const KARTA_KENGLIGI = 340

/**
 * Bo'limlar bo'ylab ovozli tur (izoh: lib/bolimlar-turi.ts).
 *
 * Har qadamda nishon element yoritiladi (atrofi qorayadi), yonida
 * izoh kartasi chiqadi va ovoz o'qiydi. Ovoz tugagach keyingi qadamga
 * o'zi o'tadi; ovoz o'chiq yoki fayl yo'q bo'lsa — "Keyingi" tugmasi.
 */
export function BolimlarTuri({ tugat }: { tugat: () => void }) {
  const { til, t } = useTil()
  const [qadam, setQadam] = useState(0)
  const [joy, setJoy] = useState<Joy | null>(null)
  const [ekran, setEkran] = useState({ w: 0, h: 0 })
  const joriyQadam = TUR_QADAMLARI[qadam]
  const oxirgi = qadam === TUR_QADAMLARI.length - 1

  const yop = useCallback(() => {
    ovozniToxtat()
    tugat()
  }, [tugat])
  useOrqagaYopish(true, yop)

  // ---- Nishon joyini o'lchash (aylantirish va o'lcham o'zgarsa ham) ----
  useLayoutEffect(() => {
    const olch = () => {
      setEkran({ w: window.innerWidth, h: window.innerHeight })
      const el = nishonniTop(joriyQadam.nishon)
      if (!el) {
        setJoy(null)
        return
      }
      const r = el.getBoundingClientRect()
      setJoy({ x: r.left - BOSHLIQ, y: r.top - BOSHLIQ, w: r.width + BOSHLIQ * 2, h: r.height + BOSHLIQ * 2 })
    }
    const el = nishonniTop(joriyQadam.nishon)
    el?.scrollIntoView({ block: 'nearest' })
    olch()
    window.addEventListener('resize', olch)
    window.addEventListener('scroll', olch, true)
    return () => {
      window.removeEventListener('resize', olch)
      window.removeEventListener('scroll', olch, true)
    }
  }, [joriyQadam.nishon])

  // ---- Ovoz: o'zi ijro etadi; tugagach keyingi qadamga ----
  const ovozKaliti = til === 'uz' && ovozBormi(joriyQadam.ovoz) ? joriyQadam.ovoz : null
  useOvoz(ovozKaliti, til)
  const { yoqilgan, joriy } = useOvozHolati()
  const boshlanganVaqt = useRef<number | null>(null)
  useEffect(() => {
    boshlanganVaqt.current = null
  }, [qadam])
  useEffect(() => {
    if (!ovozKaliti) return
    if (joriy === ovozKaliti) {
      boshlanganVaqt.current ??= Date.now()
      return
    }
    // Ovoz haqiqatan eshitildi va o'zi tugadi (bloklangan yoki darhol
    // to'xtagan bo'lsa — o'tib ketmaymiz, odam o'zi bosadi)
    const b = boshlanganVaqt.current
    if (joriy === null && yoqilgan && b && Date.now() - b > 1200 && !oxirgi) {
      boshlanganVaqt.current = null
      const v = setTimeout(() => setQadam((q) => Math.min(q + 1, TUR_QADAMLARI.length - 1)), 900)
      return () => clearTimeout(v)
    }
  }, [joriy, ovozKaliti, yoqilgan, oxirgi])

  // Klaviatura: → / Enter — keyingi, ← — orqaga, Esc — yopish
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') yop()
      else if (e.key === 'ArrowRight') setQadam((q) => Math.min(q + 1, TUR_QADAMLARI.length - 1))
      else if (e.key === 'ArrowLeft') setQadam((q) => Math.max(q - 1, 0))
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [yop])

  // ---- Karta joyi: kompyuterda nishon yonida, telefonda pastda/tepada ----
  /*
    Telefonda karta HAR DOIM ekran chetiga (tepa yoki pastga) yopishadi
    va balandligi cheklanadi — oldin u nishon ostidan boshlanardi va
    pastki qismi ekrandan chiqib ketardi. Nishonsiz (salom/yakun)
    qadamda esa `left: 50%` tufayli karta ekranning YARMIGA siqilib,
    tor va uzun bo'lib qolardi.
  */
  const telefon = ekran.w < 768
  const CHET = 12
  const tepaChet = `calc(env(safe-area-inset-top) + ${CHET}px)`
  const pastChet = `calc(env(safe-area-inset-bottom) + ${CHET}px)`
  let kartaUslubi: React.CSSProperties
  if (!joy || ekran.w === 0) {
    // `transform` bilan EMAS: `tanishuv-pop` animatsiyasi (fill: both)
    // transform'ni o'ziniki bilan almashtiradi va karta markazdan
    // o'ngga-pastga siljib, ekrandan chiqib ketardi
    kartaUslubi = {
      inset: 0,
      margin: 'auto',
      height: 'fit-content',
      width: `min(${KARTA_KENGLIGI + 40}px, calc(100vw - ${CHET * 2}px))`,
      maxHeight: `calc(100dvh - ${CHET * 4}px)`,
    }
  } else if (telefon) {
    // Nishon pastki yarmida (pastki menyu, «+») — karta tepada, aks holda pastda
    const pastda = joy.y + joy.h / 2 <= ekran.h / 2
    const boshJoy = pastda ? ekran.h - (joy.y + joy.h) : joy.y
    kartaUslubi = {
      left: CHET,
      right: CHET,
      ...(pastda ? { bottom: pastChet } : { top: tepaChet }),
      // Nishonni yopib qo'ymasin, lekin juda kichik ham bo'lmasin
      maxHeight: Math.max(220, boshJoy - CHET * 3),
    }
  } else {
    const ongda = joy.x + joy.w + 16 + KARTA_KENGLIGI < ekran.w
    const top = Math.min(Math.max(16, joy.y), ekran.h - 260)
    kartaUslubi = ongda
      ? { left: joy.x + joy.w + 16, top, width: KARTA_KENGLIGI }
      : { left: Math.max(16, joy.x - KARTA_KENGLIGI - 16), top: Math.max(16, joy.y - 240), width: KARTA_KENGLIGI }
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="tur-sarlavha" className="fixed inset-0 z-[75]">
      {/* Qoraytirish: nishon bo'lsa — atrofi (katta soya), bo'lmasa — butun ekran */}
      {joy ? (
        <>
          {/* Teshik atrofidagi to'rtta qora bo'lak. Ulkan box-shadow ba'zi
              WebView/telefonlarda umuman chizilmaydi — bu usul hamma joyda */}
          {[
            { left: 0, top: 0, width: '100%', height: Math.max(0, joy.y) },
            { left: 0, top: joy.y + joy.h, width: '100%', bottom: 0 },
            { left: 0, top: joy.y, width: Math.max(0, joy.x), height: joy.h },
            { left: joy.x + joy.w, top: joy.y, right: 0, height: joy.h },
          ].map((s, i) => (
            <div key={i} aria-hidden className="absolute bg-black/60" style={s} />
          ))}
          <div
            aria-hidden
            className="pointer-events-none absolute rounded-xl ring-2 ring-brand-primary transition-all duration-300 ease-out"
            style={{ left: joy.x, top: joy.y, width: joy.w, height: joy.h }}
          />
        </>
      ) : (
        <div aria-hidden className="absolute inset-0 bg-black/60" />
      )}

      <div
        key={qadam}
        className="tanishuv-pop absolute overflow-y-auto overscroll-contain rounded-2xl bg-surface p-5 shadow-float"
        style={kartaUslubi}
      >
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold tracking-wide text-brand-onsoft uppercase">
              {qadam + 1} / {TUR_QADAMLARI.length}
            </p>
            <h2 id="tur-sarlavha" className="mt-1 text-lg font-bold text-text-strong">
              {t(joriyQadam.sarlavha)}
            </h2>
          </div>
          <OvozTugmasi kalit={ovozKaliti} />
          <button
            type="button"
            onClick={yop}
            aria-label={t('tur.otkazish')}
            title={t('tur.otkazish')}
            className="flex size-10 min-h-0 shrink-0 items-center justify-center rounded-xl text-text-muted transition hover:bg-surface-muted hover:text-text-strong"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">{t(joriyQadam.matn)}</p>

        {/* Qadamlar nuqtalari */}
        <div className="mt-4 flex items-center gap-1" aria-hidden>
          {TUR_QADAMLARI.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === qadam ? 'w-5 bg-brand-primary' : i < qadam ? 'w-1.5 bg-brand-primary/50' : 'w-1.5 bg-surface-sunken'
              }`}
            />
          ))}
        </div>

        <div className="mt-4 flex items-center gap-2">
          {qadam > 0 ? (
            <button
              type="button"
              onClick={() => setQadam((q) => q - 1)}
              className="flex min-h-touch items-center gap-1 rounded-xl px-3 text-sm font-medium text-text-muted transition hover:bg-surface-muted hover:text-text-strong"
            >
              <ChevronLeft className="size-4" aria-hidden />
              {t('tur.orqaga')}
            </button>
          ) : (
            <button
              type="button"
              onClick={yop}
              className="min-h-touch rounded-xl px-3 text-sm font-medium text-text-muted transition hover:bg-surface-muted hover:text-text-strong"
            >
              {t('tur.otkazish')}
            </button>
          )}
          <button
            type="button"
            autoFocus
            onClick={() => (oxirgi ? yop() : setQadam((q) => q + 1))}
            className="ml-auto min-h-touch rounded-xl bg-brand-primary px-5 text-sm font-semibold text-white transition hover:bg-brand-primary-hover"
          >
            {oxirgi ? t('tur.tugatish') : t('tur.keyingi')}
          </button>
        </div>
      </div>
    </div>
  )
}
