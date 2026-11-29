import type { Metadata } from 'next'
import { ALOQA_EMAIL, YANGILANDI } from '@/lib/huquqiy'
import { XorijiyMaxfiylik } from './xorijiy'

export const metadata: Metadata = {
  title: 'Maxfiylik siyosati',
  description:
    'Samara ilovasi qanday ma’lumotlarni yig‘adi, nima uchun ishlatadi va ularni qanday himoya qiladi.',
}

export default function MaxfiylikSahifasi() {
  return (
    <article className="prose-samara">
      <h1 className="text-2xl font-bold text-text-strong">
        Maxfiylik siyosati
      </h1>
      <p className="mt-1 text-sm text-text-faint">
        Oxirgi yangilanish: {YANGILANDI}
      </p>
      <p className="mt-2 text-sm">
        <a href="#en" className="text-brand-onsoft underline">English</a>
        {" · "}
        <a href="#ru" className="text-brand-onsoft underline">Русский</a>
      </p>

      <Bolim sarlavha="Qisqacha">
        <p>
          Samara — kunlik vazifalarni rejalashtirish uchun bepul ilova. Biz
          ilovaning ishlashi uchun zarur bo‘lgan ma’lumotlarnigina
          saqlaymiz. Sizning ma’lumotlaringizni <strong>sotmaymiz</strong> va
          reklama uchun ishlatmaymiz. Ma’lumotingiz boshqa foydalanuvchiga
          faqat bitta holatda ko‘rinadi — siz unga o‘zingiz topshiriq
          yuborsangiz (quyida batafsil).
          Ilovada reklama ham, uchinchi tomon kuzatuv (tracking) yoki
          analitika tizimlari ham yo‘q — faqat o‘zimizning ichki foydalanish
          statistikamiz yuritiladi (quyida, 8-band).
        </p>
      </Bolim>

      <Bolim sarlavha="Qanday ma’lumot yig‘amiz">
        <p className="font-medium text-text-strong">
          1. Hisobingiz haqida
        </p>
        <p>
          Ilovaga Google hisobingiz orqali kirasiz. Google bizga quyidagilarni
          beradi: elektron pochta manzilingiz, ismingiz va profil rasmingiz.
          Biz Google parolingizni ko‘rmaymiz va saqlamaymiz.
        </p>

        <p className="mt-4 font-medium text-text-strong">
          2. Siz yaratgan ma’lumotlar
        </p>
        <p>
          Vazifalaringiz, ularning tavsiflari, papkalar va loyihalar, sanalar
          va vaqtlar, bajarilish foizi, takrorlanish sozlamalari. Bular
          ilovaning asosiy mazmuni — ularsiz ilova ishlay olmaydi.
        </p>

        <p className="mt-4 font-medium text-text-strong">3. Sozlamalar</p>
        <p>
          Vaqt mintaqangiz (eslatmalarni to‘g‘ri vaqtda yuborish uchun),
          mavzu (yorug‘/qorong‘i), dam olish kunlari va shunga o‘xshash
          shaxsiy sozlamalar.
        </p>

        <p className="mt-4 font-medium text-text-strong">
          4. Bildirishnoma obunasi
        </p>
        <p>
          Agar bildirishnomani <em>o‘zingiz yoqsangiz</em>, brauzeringiz
          bergan texnik manzil (endpoint) va shifrlash kalitlari, Android
          ilovasida esa Firebase Cloud Messaging bergan qurilma tokeni
          saqlanadi. Bu faqat qurilmangizga eslatma yuborish uchun kerak.
          Bildirishnomani o‘chirsangiz yoki hisobdan chiqsangiz, bu yozuv
          o‘chiriladi.
        </p>

        <p className="mt-4 font-medium text-text-strong">
          5. Topshiriq chatidagi fayllar
        </p>
        <p>
          Topshiriq suhbatiga o‘zingiz yuborgan rasm, video, hujjat va ovozli
          xabarlar saqlanadi va faqat shu topshiriq ishtirokchilariga
          ko‘rinadi. Mikrofon faqat siz ovozli xabar yozish tugmasini
          bosganingizda ishlatiladi.
        </p>

        <p className="mt-4 font-medium text-text-strong">
          6. Fikr va takliflar
        </p>
        <p>
          «Fikr va taklif» formasi orqali yozganingizda xabaringiz, ismingiz
          va email manzilingiz ishlab chiquvchiga (Telegram orqali) yetkaziladi
          — javob berish va ilovani yaxshilash uchun.
        </p>

        <p className="mt-4 font-medium text-text-strong">7. Xayriya</p>
        <p>
          Veb-saytda ixtiyoriy xayriya qilsangiz, summa, to‘lov tizimi (Payme
          yoki Click) va holati saqlanadi. Karta ma’lumotlaringizni biz
          ko‘rmaymiz — ular to‘lov tizimining o‘zida kiritiladi.
        </p>

        <p className="mt-4 font-medium text-text-strong">
          8. Foydalanish statistikasi
        </p>
        <p>
          Ilovani yaxshilash uchun qaysi kunlari ilovadan foydalanganingiz
          (vazifa qo‘shish, tahrirlash yoki bajarish) va qaysi platformadan
          (veb, Android yoki iOS) — har bir kun uchun bitta belgi sifatida
          yoziladi. Vazifalaringiz mazmuni bu yozuvga tushmaydi. Uni faqat
          ishlab chiquvchi statistika ko‘rinishida ko‘radi; u uchinchi
          tomonga berilmaydi va reklama uchun ishlatilmaydi. Hisobingiz
          o‘chirilganda bu yozuvlar ham o‘chadi.
        </p>
      </Bolim>

      <Bolim sarlavha="Nima uchun ishlatamiz">
        <p>
          Faqat shu maqsadlarda: ilovani sizga ko‘rsatish, vazifalaringizni
          qurilmalaringiz orasida sinxronlash, siz so‘ragan eslatmalarni
          yuborish, siz yozgan fikrga javob berish va ilovani yaxshilash
          uchun umumiy foydalanish statistikasini yuritish. Boshqa hech narsa
          uchun emas.
        </p>
      </Bolim>

      <Bolim sarlavha="Qayerda saqlanadi">
        <p>
          Ma’lumotlar Supabase (PostgreSQL) xizmatining Yevropa Ittifoqidagi
          serverlarida saqlanadi. Har bir foydalanuvchi faqat o‘z
          ma’lumotlarini ko‘ra oladi — bu bazaning o‘zida, satr darajasidagi
          xavfsizlik qoidalari (Row Level Security) bilan ta’minlangan,
          ya’ni ilova kodidagi xatolik ham boshqa birovning ma’lumotini
          ochib qo‘ya olmaydi.
        </p>
        <p className="mt-3">
          Ilova internetsiz ishlashi uchun ma’lumotlarning nusxasi
          qurilmangizda ham saqlanadi. Hisobdan chiqsangiz yoki brauzer
          ma’lumotlarini tozalasangiz, bu nusxa o‘chadi.
        </p>
      </Bolim>

      <Bolim sarlavha="Kim ko‘ra oladi">
        <p>
          Ma’lumotlaringizni siz ko‘rasiz. Biz ularni hech kimga sotmaymiz va
          bermaymiz. Istisno faqat qonun talab qilgan holatlar bo‘lishi
          mumkin.
        </p>
        <p className="mt-3">
          <strong>Topshiriqlar.</strong> Ilovada boshqa Samara
          foydalanuvchisiga topshiriq yuborish mumkin. Siz topshiriq
          yuborsangiz, qabul qiluvchi quyidagilarni ko‘radi: topshiriq
          matni, izohi, muddati, muhimlik darajasi va{' '}
          <strong>sizning ismingiz hamda email manzilingiz</strong>. Siz esa
          uning javobini — qabul qildimi, rad etdimi (sababi bilan) yoki
          bajardimi — ko‘rib turasiz.
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            Bu faqat siz o‘zingiz topshiriq yuborganingizda sodir bo‘ladi.
            Boshqa hech qanday ma’lumotingiz — vazifalaringiz, papkalaringiz,
            hisobotingiz — hech kimga ko‘rinmaydi.
          </li>
          <li>
            Topshiriq faqat Samara foydalanuvchilariga yuboriladi. Biz
            begona manzillarga xat yubormaymiz.
          </li>
          <li>
            Sizga kelgan topshiriqni rad etishingiz mumkin. Qabul
            qilmaguningizcha u sizning ro‘yxatingizga qo‘shilmaydi.
          </li>
          <li>
            Javob berilmagan topshiriqni yuboruvchi bekor qilishi mumkin.
            Hisobingizni o‘chirsangiz, sizga aloqador topshiriqlar ham
            o‘chadi.
          </li>
        </ul>
        <p className="mt-3">
          Ilova ishlashi uchun quyidagi xizmatlardan foydalanamiz:
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <strong>Supabase</strong> — ma’lumotlar bazasi va kirish tizimi
          </li>
          <li>
            <strong>Vercel</strong> — ilovani internetda joylashtirish
          </li>
          <li>
            <strong>Google</strong> — hisobingiz orqali kirish
          </li>
          <li>
            <strong>Firebase Cloud Messaging</strong> (Google) — Android
            ilovasiga eslatma yetkazish
          </li>
          <li>
            <strong>Telegram</strong> — fikr va takliflarni ishlab chiquvchiga
            yetkazish
          </li>
          <li>
            <strong>Payme, Click</strong> — ixtiyoriy xayriya to‘lovlari (faqat
            veb-saytda)
          </li>
        </ul>
      </Bolim>

      <Bolim sarlavha="Qancha vaqt saqlanadi">
        <p>
          Hisobingiz mavjud ekan. Hisobni o‘chirsangiz, barcha ma’lumotlaringiz
          — vazifalar, profil rasmi va siz yuklagan fayllar — ham o‘chadi va
          qaytarib bo‘lmaydi. Xayriya to‘lovlari va fikrlar yozuvi bazada
          hisobingizdan ajratilib, nomsiz holda qoladi. Telegram orqali
          yuborilgan fikr nusxasini o‘chirishni quyidagi email orqali
          so‘rashingiz mumkin.
        </p>
      </Bolim>

      <Bolim sarlavha="Sizning huquqlaringiz">
        <ul className="list-disc space-y-1 pl-5">
          <li>Istalgan vaqtda hisobingizni va barcha ma’lumotlaringizni o‘chirish</li>
          <li>Ma’lumotlaringizni ko‘rish va tahrirlash</li>
          <li>Bildirishnomalarni yoqish yoki o‘chirish</li>
        </ul>
        <p className="mt-3">
          Hisobni o‘chirish uchun ilovadagi <strong>Ko‘rish → Hisob →
          Hisobni o‘chirish</strong> bo‘limiga o‘ting yoki{' '}
          <a
            href="/hisobni-ochirish"
            className="font-medium text-brand-onsoft underline"
          >
            shu sahifadagi
          </a>{' '}
          yo‘riqnomaga qarang.
        </p>
      </Bolim>

      <Bolim sarlavha="Bolalar">
        <p>
          Ilova 13 yoshdan kichik bolalarga mo‘ljallanmagan va ulardan
          ataylab ma’lumot yig‘maydi.
        </p>
      </Bolim>

      <Bolim sarlavha="O‘zgarishlar">
        <p>
          Bu siyosat o‘zgarsa, yuqoridagi sana yangilanadi. Jiddiy
          o‘zgarishlar bo‘lsa, ilova ichida xabar beramiz.
        </p>
      </Bolim>

      <Bolim sarlavha="Bog‘lanish">
        <p>
          Savollaringiz bo‘lsa:{' '}
          <a
            href={`mailto:${ALOQA_EMAIL}`}
            className="font-medium text-brand-onsoft underline"
          >
            {ALOQA_EMAIL}
          </a>
        </p>
      </Bolim>
      <XorijiyMaxfiylik />
    </article>
  )
}

function Bolim({
  sarlavha,
  children,
}: {
  sarlavha: string
  children: React.ReactNode
}) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold text-text-strong">{sarlavha}</h2>
      <div className="mt-2 space-y-3 text-base leading-relaxed text-text-muted">
        {children}
      </div>
    </section>
  )
}
