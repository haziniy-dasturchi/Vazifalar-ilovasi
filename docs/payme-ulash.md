# Payme'ni ulash — xodimga nima beriladi, biz nima olamiz

Samara'da xayriya (qo'llab-quvvatlash) to'lovlari uchun Payme Merchant
API to'liq yozilgan va serverda joylangan. Ishga tushishi uchun faqat
Payme kassasi sozlanishi va kalitlar kiritilishi qoldi.

## 1. Payme xodimiga yuboriladigan ma'lumot (nusxalab tashlang)

```
Assalomu alaykum. Kassa sozlamalari uchun ma'lumotlar:

Sayt: https://samarali-kun.uz
Endpoint URL (Merchant API):
https://eypmgzfccyesfbcsqahw.supabase.co/functions/v1/payme

Hisob (rekvizit) maydoni: xayriya_id
Hisob turi: jamg'armali (summa va to'lovlar soniga cheklov yo'q)
Qaytish manzili (to'lovdan keyin):
https://samarali-kun.uz/qollab-quvvatlash?rahmat=1

Usullar: CheckPerformTransaction, CreateTransaction,
PerformTransaction, CancelTransaction, CheckTransaction, GetStatement
(hammasi amalga oshirilgan).
Chek yaratish usuli: GET (checkout.paycom.uz/<base64>).

Bizga kerak: kassa ID (merchant ID), test kaliti, ishchi kalit va
sandbox (test.paycom.uz) kirish.
```

**Nega `xayriya_id`:** odam summani tanlab tugmani bossa, bizda yozuv
ochiladi va uning ID'si Payme'ga hisob sifatida boradi. Shu ID orqali
to'lov kim tomonidan, qanday izoh bilan qilingani bilinadi.

**Jamg'armali:** Payme talabiga ko'ra bitta hisobga istalgan summada va
istalgancha to'lov qabul qilinadi (2-dekabr yangilanishi). Har bir to'lov
bazada alohida yozuv bo'ladi.

## 2. Payme'dan olinadigan narsalar

| Nima | Qayerga |
|---|---|
| Kassa ID (merchant ID) | Vercel → `NEXT_PUBLIC_PAYME_MERCHANT_ID` |
| Test kaliti | `scripts\payme-kalit.ps1` → `PAYME_TEST_KEY` |
| Ishchi kalit | `scripts\payme-kalit.ps1` → `PAYME_KEY` |

Kalitlarni chatga yozmang — skript ularni ekranga chiqarmay, to'g'ridan-
to'g'ri Supabase sirlariga yozadi:

```
powershell -ExecutionPolicy Bypass -File scripts\payme-kalit.ps1
```

## 3. Sinov tartibi

1. Vercel'da `NEXT_PUBLIC_PAYME_MERCHANT_ID` va `NEXT_PUBLIC_PAYME_TEST=1`,
   saytni qayta deploy qilish.
2. Payme Business sandbox'ida (test.paycom.uz) barcha testlardan o'tish —
   Payme kassani faqat shundan keyin ishga tushiradi.
3. `NEXT_PUBLIC_PAYME_TEST` ni o'chirish, qayta deploy.

## 4. To'lovdan keyin

To'lov tasdiqlanishi bilan "Samara fikrlar" Telegram guruhiga xabar
boradi: summa, kimdan, izoh va odam ismini kanalda e'tirof etishga
rozimi. **Ism kanalda faqat "rozi" deb belgilanganlarda e'lon qilinadi.**

## 5. Android/iPhone ilovasi

Ilova ichida to'lov bo'limi hozircha **yashirin**
(`lib/qollab.ts` → `ILOVADA_TOLOV_KORSATILSIN = false`). Sabab: Google
Play qoidalariga ko'ra dasturchiga ixtiyoriy pul (xayriya, "tip")
ilova ichida faqat Google Play Billing orqali qabul qilinishi kerak.
Payme'ga yo'naltirish ilovani do'kondan olib tashlashga sabab bo'lishi
mumkin. Ilovada xarajatlar va pulsiz yordam usullari ko'rinadi, to'lov
esa saytda (samarali-kun.uz) ishlaydi.
