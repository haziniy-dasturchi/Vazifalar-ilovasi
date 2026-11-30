'use client'

import { MaslahatKarta } from '@/components/ui/maslahat-karta'
import { ListChecks, Play } from 'lucide-react'
import { Sahifa } from '@/components/app/sahifa'
import { BoshHolat, XatoHolati, Yuklanmoqda } from '@/components/ui/holatlar'
import { VazifaQatori } from '@/components/vazifa/vazifa-qatori'
import {
  useBugungiVazifalar,
  useJarayondagiVazifalar,
} from '@/lib/queries/vazifalar'
import { usePapkalar } from '@/lib/queries/papkalar'
import { useBolimNomlari } from '@/lib/queries/bolimlar'
import { bugunISO } from '@/lib/sana'
import { iyerarxiya, kunTartibi, saralash, subtasklar } from '@/lib/vazifa-yordam'
import { TartibliVazifalar } from '@/components/vazifa/tartibli-vazifalar'
import type { Task } from '@/types/vazifalar'
import { useT } from '@/components/app/til-provayder'

/**
 * Ilovaning bosh sahifasi.
 *
 * Mantiq sodda: agar boshlangan ish bo'lsa — foydalanuvchi uni ko'radi
 * va davom ettiradi. Bo'lmasa — shu yerning o'zida bugungi ishlar
 * ro'yxati chiqadi va bittasini ▶ bilan boshlashi mumkin. Shunday
 * qilib "nima qilishim kerak?" degan savol har safar bir bosishda
 * hal bo'ladi.
 */
export function JarayondaKorinishi() {
  const t = useT()
  const { data, isPending, isError, refetch } = useJarayondagiVazifalar()
  const { data: papkalar } = usePapkalar()
  const bolimNomlari = useBolimNomlari()
  const papkaMap = new Map(papkalar?.map((p) => [p.id, p]))

  const { otalar: boshlanganlar, bolalar } = iyerarxiya(data ?? [])
  // Odam surib qo'ygan tartib ustun, qolganlari — boshlangan vaqti bo'yicha
  const otalar = kunTartibi(boshlanganlar)

  function qator(v: Task, bolalarManbasi = bolalar) {
    const papka = papkaMap.get(v.folder_id)
    return (
      <VazifaQatori
        key={v.id}
        vazifa={v}
        subtasklar={subtasklar(bolalarManbasi, v.id)}
        papkaNomi={papka?.name}
        papkaRangi={papka?.color}
        bolimNomi={v.section_id ? bolimNomlari.get(v.section_id) : undefined}
      />
    )
  }

  return (
    <Sahifa
      sarlavha={t('nav.jarayonda')}
      tavsif={
        otalar.length > 0
          ? `${otalar.length} ta vazifa ustida ishlayapsiz`
          : undefined
      }
    >
      {isPending ? (
        <Yuklanmoqda qator={2} />
      ) : isError ? (
        <XatoHolati qayta={() => refetch()} />
      ) : otalar.length === 0 ? (
        <BugundanTanlash qator={qator} />
      ) : (
        <TartibliVazifalar vazifalar={otalar} qator={(v) => qator(v)} tur="kun" />
      )}
    </Sahifa>
  )
}

/**
 * Jarayonda ish bo'lmaganda ko'rinadi: bugungi ochiq ishlar ro'yxati,
 * har birini ▶ tugmasi bilan darhol boshlash mumkin.
 */
function BugundanTanlash({
  qator,
}: {
  qator: (v: Task, bolalarManbasi?: Map<string, Task[]>) => React.ReactNode
}) {
  const t = useT()
  const { data, isPending } = useBugungiVazifalar()

  const bugun = bugunISO()
  const { otalar, bolalar } = iyerarxiya(data ?? [])

  // Kechikkanlar oldinda — ular ko'proq e'tibor talab qiladi
  const kechikkan = saralash(
    otalar.filter(
      (v) => v.status !== 'done' && v.due_date !== null && v.due_date < bugun
    )
  )
  const bugungi = saralash(
    otalar.filter((v) => v.status !== 'done' && v.due_date === bugun)
  )
  // Bugun sahifasidagi bilan bir xil: har guruh o'z ichida surilgan tartibda
  const tanlov = [...kunTartibi(kechikkan), ...kunTartibi(bugungi)]

  if (isPending) return <Yuklanmoqda qator={2} />

  if (tanlov.length === 0) {
    return (
      <BoshHolat
        ikonka={Play}
        sarlavha={t('sahifa.jarayonda.bosh')}
        matn={t('sahifa.jarayonda.boshMatn')}
      />
    )
  }

  return (
    <>
      <MaslahatKarta
        ikonka={ListChecks}
        sarlavha={t('sahifa.jarayonda.tanlang')}
        matn={t('sahifa.jarayonda.tanlangMatn')}
      />

      <h2 className="mb-2 px-1 text-sm font-semibold text-text-muted">
        {t('sahifa.jarayonda.bugungi')}
        <span className="ml-2 font-normal text-text-faint">
          {tanlov.length}
        </span>
      </h2>
      <TartibliVazifalar vazifalar={tanlov} qator={(v) => qator(v, bolalar)} tur="kun" />
    </>
  )
}
