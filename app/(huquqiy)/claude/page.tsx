import type { Metadata } from 'next'
import { ALOQA_EMAIL, DOMEN } from '@/lib/huquqiy'
import { ASBOBLAR } from '@/lib/mcp/asboblar'

/**
 * Claude ulagichi (MCP) hujjati. Kirishsiz ochiladi: Anthropic'ning
 * ulagichlar katalogi uni tekshiradi, foydalanuvchi esa ulashdan
 * oldin o'qiydi.
 */
export const metadata: Metadata = {
  title: 'Claude ulagichi',
  description:
    'Samara vazifalaringizni Claude bilan boshqaring: bugungi rejani ko‘rish, vazifa qo‘shish, bajarish.',
}

const MISOLLAR = [
  'Bugun nimalar qilishim kerak? Eng muhimlaridan boshlab ayt.',
  'Ertaga soat 10:00 ga "Hisobotni topshirish" vazifasini qo‘sh, muhimligi 1.',
  '“Ish” papkasidagi kechikkan vazifalarni keyingi dushanbaga surib qo‘y.',
  'Shu haftada nimalarni bajardim? Qisqacha xulosa qil.',
  '“Ta’mir” papkasida “Oshxona” bo‘limini och va unga 5 ta vazifa qo‘sh, har dushanba takrorlansin.',
]

export default function ClaudeSahifasi() {
  return (
    <article className="space-y-6 text-text-muted">
      <header>
        <h1 className="text-2xl font-bold text-text-strong">Samara × Claude</h1>
        <p className="mt-2">
          Samara ulagichi Claude&apos;ga vazifalaringizni ko&apos;rish va boshqarish imkonini
          beradi: bugungi reja, kelgusi ishlar, yangi vazifa qo&apos;shish, bajarish va
          tahrirlash — hammasi suhbat ichida.
        </p>
      </header>

      <section>
        <h2 className="text-lg font-semibold text-text-strong">Qanday ulanadi</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>
            Claude&apos;da <strong>Settings → Connectors</strong> bo&apos;limini oching.
          </li>
          <li>
            Katalogdan <strong>Samara</strong> ni tanlang yoki <strong>Add custom connector</strong>{' '}
            ni bosib quyidagi manzilni kiriting:
            <code className="mt-1 block rounded-lg bg-surface-muted px-3 py-2 text-sm text-text-strong">
              {DOMEN}/api/mcp
            </code>
          </li>
          <li>Samara&apos;ga Google hisobingiz bilan kiring va ulanishga ruxsat bering.</li>
        </ol>
        <p className="mt-2">
          Ulanishni istalgan payt Claude sozlamalaridan uzishingiz mumkin.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-semibold text-text-strong">Misol so&apos;rovlar</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {MISOLLAR.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-semibold text-text-strong">Imkoniyatlar</h2>
        <ul className="mt-2 space-y-2">
          {ASBOBLAR.map((a) => (
            <li key={a.name}>
              <code className="text-sm text-text-strong">{a.name}</code> — {a.title}
              {a.annotations.readOnlyHint ? ' (faqat o‘qish)' : ''}
              {a.annotations.destructiveHint ? ' (o‘chiradi)' : ''}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-semibold text-text-strong">Maxfiylik</h2>
        <p className="mt-2">
          Claude faqat siz ruxsat bergan hisobdagi ma&apos;lumotlarni, faqat siz so&apos;ragan
          paytda ko&apos;radi. Samara ma&apos;lumotlaringizni Anthropic&apos;ga o&apos;zi yubormaydi
          va sotmaydi. Batafsil:{' '}
          <a href="/maxfiylik" className="text-brand-onsoft underline">
            Maxfiylik siyosati
          </a>
          .
        </p>
      </section>

      <section>
        <h2 className="text-lg font-semibold text-text-strong">Yordam</h2>
        <p className="mt-2">
          Savol yoki muammo bo&apos;lsa:{' '}
          <a href={`mailto:${ALOQA_EMAIL}`} className="text-brand-onsoft underline">
            {ALOQA_EMAIL}
          </a>
        </p>
      </section>
    </article>
  )
}
