import type { SupabaseClient } from '@supabase/supabase-js'
import { AVATAR_BUCKET } from '@/lib/queries/profil'
import { FAYL_BUCKET } from '@/lib/queries/topshiriq-jamoa'

/**
 * Hisob o'chirilishidan OLDIN foydalanuvchi yuklagan fayllarni o'chiradi.
 *
 * Nega kerak: `hisobni_ochirish()` RPC `auth.users` qatorini o'chiradi va
 * bazadagi hamma narsa kaskad bilan ketadi — lekin Storage'dagi fayllar
 * (profil rasmi, topshiriq chatidagi rasm/video/hujjat/ovozli xabar)
 * bazaga bog'lanmagan, ular qolib ketardi. Google Play esa "hisob va
 * unga bog'liq ma'lumot" o'chishini talab qiladi, maxfiylik siyosatimiz
 * ham shuni va'da qiladi. Supabase Storage fayllarini SQL bilan o'chirishga
 * ruxsat bermaydi — shuning uchun mijoz Storage API orqali o'chiradi
 * (RLS: faqat o'z fayllari).
 *
 * Xato bo'lsa ham hisob o'chirish to'xtamaydi — natija qaytariladi,
 * chaqiruvchi qaror qiladi.
 */
export async function hisobFayllariniOchir(supabase: SupabaseClient, uid: string): Promise<boolean> {
  let hammasi = true

  // Profil rasmi: avatarlar/<uid>/...
  const { data: avatarlar, error: e1 } = await supabase.storage.from(AVATAR_BUCKET).list(uid, { limit: 1000 })
  if (e1) hammasi = false
  else if (avatarlar?.length) {
    const { error } = await supabase.storage.from(AVATAR_BUCKET).remove(avatarlar.map((f) => `${uid}/${f.name}`))
    if (error) hammasi = false
  }

  // Topshiriq chatidagi o'zi yuklagan fayllar — yo'llar izohlarda yozilgan
  const { data: izohlar, error: e2 } = await supabase
    .from('topshiriq_izohlari')
    .select('fayl_yoli')
    .eq('muallif_id', uid)
    .not('fayl_yoli', 'is', null)
  if (e2) hammasi = false
  const yollar = (izohlar ?? []).map((x: { fayl_yoli: string | null }) => x.fayl_yoli).filter(Boolean) as string[]
  for (let i = 0; i < yollar.length; i += 100) {
    const { error } = await supabase.storage.from(FAYL_BUCKET).remove(yollar.slice(i, i + 100))
    if (error) hammasi = false
  }
  return hammasi
}
