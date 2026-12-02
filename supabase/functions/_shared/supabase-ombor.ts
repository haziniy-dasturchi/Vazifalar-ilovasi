/**
 * `XayriyaOmbori` ning haqiqiy amalga oshirilishi — Supabase service
 * role orqali (RLS chetlab o'tiladi: Payme/Click foydalanuvchi emas).
 */

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import type { Xayriya, XayriyaOmbori } from './xayriya-ombori.ts'

const USTUNLAR =
  'id, raqam, summa_tiyin, tizim, holat, tolandi_at, payme_tx_id, payme_time, ' +
  'payme_create_time, payme_perform_time, payme_cancel_time, payme_state, ' +
  'payme_reason, click_trans_id, click_paydoc_id, hisob_id, izoh, etirof'

export function supabaseOmbor(db: SupabaseClient): XayriyaOmbori {
  const jadval = () => db.from('xayriyalar')

  return {
    async idBoyicha(id) {
      const { data, error } = await jadval().select(USTUNLAR).eq('id', id).maybeSingle()
      if (error) throw error
      return data as Xayriya | null
    },

    async paymeTxBoyicha(txId) {
      const { data, error } = await jadval()
        .select(USTUNLAR)
        .eq('payme_tx_id', txId)
        .maybeSingle()
      if (error) throw error
      return data as Xayriya | null
    },

    async yangila(id, ozgarish, shart = {}) {
      let sorov = jadval().update(ozgarish).eq('id', id)
      for (const [ustun, qiymat] of Object.entries(shart)) {
        sorov = qiymat === null ? sorov.is(ustun, null) : sorov.eq(ustun, qiymat)
      }
      const { data, error } = await sorov.select(USTUNLAR).maybeSingle()
      if (error) throw error
      return data as Xayriya | null
    },

    async tranzaksiyaQatori(hisob, maydonlar) {
      // Egasi (foydalanuvchi_id) Xayriya tipida yo'q — bazadan olinadi
      const { data: asos, error: asosXato } = await jadval()
        .select('foydalanuvchi_id')
        .eq('id', hisob.id)
        .maybeSingle()
      if (asosXato) throw asosXato
      const { data, error } = await jadval()
        .insert({
          foydalanuvchi_id:
            (asos as { foydalanuvchi_id: string | null } | null)?.foydalanuvchi_id ?? null,
          tizim: hisob.tizim,
          izoh: hisob.izoh,
          etirof: hisob.etirof,
          hisob_id: hisob.hisob_id ?? hisob.id,
          ...maydonlar,
        })
        .select(USTUNLAR)
        .maybeSingle()
      if (error) {
        // 23505: shu payme_tx_id allaqachon bor — parallel so'rov ulgurgan
        if (error.code === '23505') return null
        throw error
      }
      return data as Xayriya | null
    },

    async paymeDavrda(dan, gacha) {
      const { data, error } = await jadval()
        .select(USTUNLAR)
        .not('payme_tx_id', 'is', null)
        .gte('payme_time', dan)
        .lte('payme_time', gacha)
        .order('payme_time')
      if (error) throw error
      return (data ?? []) as Xayriya[]
    },
  }
}
