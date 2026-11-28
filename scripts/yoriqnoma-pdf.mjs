// Play Market yo'riqnomasi: HTML yasaydi va Chrome orqali PDF'ga aylantiradi.
//   node scripts/yoriqnoma-pdf.mjs
// Natija: Samara_PlayMarket_Yoriqnoma.pdf (loyiha ildizida)
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ildiz = path.resolve(fileURLToPath(import.meta.url), '../..')
const m = JSON.parse(readFileSync(path.join(ildiz, 'dokon/matnlar.json'), 'utf8'))
const e = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const blok = (s) => `<pre>${e(s)}</pre>`

// [holat, nom, vaqt]
const QADAMLAR = [
  ['⏳', 'Play Console akkauntini ochish va tasdiqlash', '1–3 kun'],
  ['⏳', 'Release kaliti (keystore) yaratish va zaxiralash', '15 daqiqa'],
  ['⏳', 'Imzolangan AAB yig‘ish', '10 daqiqa'],
  ['⏳', 'Web’ni production’ga chiqarish (main)', '10 daqiqa'],
  ['⏳', 'Play Console’da ilova yaratish', '10 daqiqa'],
  ['✅', 'Do‘kon matnlari (3 tilda) — tayyor, joylash kerak', '30 daqiqa'],
  ['✅', 'Grafika: ikonka, feature graphic, skrinshotlar — tayyor', '10 daqiqa'],
  ['✅', 'Maxfiylik siyosati va hisobni o‘chirish havolasi — tayyor', '5 daqiqa'],
  ['⏳', 'App content: Data safety, reyting, auditoriya, reklama', '45 daqiqa'],
  ['⏳', 'Ichki test (internal testing) — o‘zingiz sinab ko‘rish', '1 kun'],
  ['⏳', 'Google kirish uchun Play SHA-1 kalitini qo‘shish', '15 daqiqa'],
  ['⏳', 'Yopiq test: 12 tester × 14 kun', '14–16 kun'],
  ['⏳', 'Production’ga ruxsat so‘rash va chiqarish', '≤ 7 kun'],
  ['⏳', 'Chiqqandan keyin yangilash tartibi', 'har safar 20 daqiqa'],
]
const qoldi = QADAMLAR.filter((q) => q[0] === '⏳').length

const qadam = (n, sarlavha, { nima, qayerda, kerak, vaqt }, qoshimcha = '') => `
<section class="qadam"><h2>${n}. ${sarlavha}</h2>
<table class="kv">
<tr><th>Nima</th><td>${nima}</td></tr>
<tr><th>Qayerda</th><td>${qayerda}</td></tr>
<tr><th>Nima kerak</th><td>${kerak}</td></tr>
<tr><th>Vaqt</th><td>${vaqt}</td></tr>
</table>${qoshimcha}</section>`

const html = `<!doctype html><html lang="uz"><head><meta charset="utf-8"><title>Samara — Play Market yo‘riqnomasi</title>
<style>
@page { size: A4; margin: 16mm 14mm 16mm 14mm; }
body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 10.5pt; color: #1f2937; line-height: 1.45; }
h1 { font-size: 20pt; color: #065f46; margin: 0 0 4pt; }
h2 { font-size: 13pt; color: #065f46; margin: 14pt 0 6pt; break-after: avoid; }
h3 { font-size: 11pt; margin: 10pt 0 4pt; break-after: avoid; }
table { border-collapse: collapse; width: 100%; margin: 4pt 0 8pt; }
th, td { border: 1px solid #d1d5db; padding: 4pt 6pt; vertical-align: top; text-align: left; }
th { background: #ecfdf5; }
.kv th { width: 22%; }
.qadam { break-inside: avoid-page; }
pre { white-space: pre-wrap; word-wrap: break-word; background: #f9fafb; border: 1px solid #e5e7eb; padding: 6pt; font-family: 'Segoe UI', Arial, sans-serif; font-size: 9.5pt; }
.ogoh { background: #fef3c7; border-left: 4px solid #d97706; padding: 6pt 8pt; margin: 6pt 0; }
.xavf { background: #fee2e2; border-left: 4px solid #dc2626; padding: 6pt 8pt; margin: 6pt 0; }
.kichik { color: #6b7280; font-size: 9pt; }
code { background: #f3f4f6; padding: 0 3pt; border-radius: 3pt; }
ul { margin: 2pt 0 6pt 16pt; padding: 0; }
</style></head><body>
<h1>Samara — Google Play’ga chiqarish yo‘riqnomasi</h1>
<p class="kichik">Tayyorlandi: 2026-yil 28-noyabr · Ilova: <b>uz.samaralikun.samara</b>, versiya 1.5 (versionCode 6) · targetSdk 36</p>

<h2>Jami ${qoldi} ta qadam qoldi</h2>
<table><tr><th>№</th><th>Qadam</th><th>Holati</th><th>Taxminiy vaqt</th></tr>
${QADAMLAR.map((q, i) => `<tr><td>${i + 1}</td><td>${q[1]}</td><td>${q[0]}</td><td>${q[2]}</td></tr>`).join('\n')}
</table>
<p class="kichik">✅ — tayyor (faqat joylash kerak), ⏳ — siz bajarishingiz kerak. Eng uzun qism — yopiq test (kamida 14 kun), shuning uchun uni imkon qadar erta boshlang.</p>

${qadam(1, 'Play Console akkauntini ochish va tasdiqlash', {
  nima: 'Shaxsiy (Personal) dasturchi akkaunti. Bir martalik ro‘yxatdan o‘tish to‘lovi ($25). Shaxsni tasdiqlash: davlat hujjati (pasport/ID). Email va telefon bir martalik kod bilan tasdiqlanadi.',
  qayerda: '<code>play.google.com/console</code> → Create account → Personal. Keyin: Play Console → Settings → Developer account → Account details.',
  kerak: 'Google akkaunt; xalqaro to‘lov yoqilgan Visa/Mastercard (UzCard/Humo ishlamaydi); pasport; <b>Android 10+ dagi haqiqiy telefon</b> — yangi shaxsiy akkauntlar qurilmaga ega ekanini “Play Console” mobil ilovasi orqali tasdiqlashi shart.',
  vaqt: 'To‘ldirish 30 daqiqa, tekshiruv 1–3 kun (ba’zan ko‘proq).',
}, '<p class="ogoh">Akkaunt tasdiqlanmaguncha ilovani tekshiruvga yuborib bo‘lmaydi. Hozirgi holatingizni Play Console’da tekshiring.</p>')}

${qadam(2, 'Release kaliti (keystore) yaratish va zaxiralash', {
  nima: 'AAB’ni imzolaydigan “upload key”. Bir marta yaratiladi.',
  qayerda: 'Loyiha papkasida PowerShell: <code>powershell -ExecutionPolicy Bypass -File scripts\\release-kalit.ps1</code>',
  kerak: 'Kuchli parol (o‘ylab toping, hech kimga bermang). Skript parolni so‘raydi, <code>.secrets\\samara-release.jks</code> va <code>android\\keystore.properties</code> faylini yaratadi (ikkalasi ham git’ga tushmaydi) va SHA-1/SHA-256 ni ko‘rsatadi.',
  vaqt: '15 daqiqa',
}, '<p class="xavf"><b>Zaxira shart:</b> <code>samara-release.jks</code> faylini va parolni kamida ikki joyda saqlang (masalan, flesh-disk + parol menejeri). Yo‘qolsa — Play Console → Setup → App signing → “Request upload key reset” orqali tiklash mumkin, lekin bu bir necha kun oladi. Faylni chatga, emailga yoki GitHub’ga yubormang.</p>')}

${qadam(3, 'Imzolangan AAB yig‘ish', {
  nima: 'Play’ga yuklanadigan fayl (.aab).',
  qayerda: 'Loyiha papkasida: <code>npm run build:app</code>, keyin <code>cd android</code> va <code>.\\gradlew.bat bundleRelease</code>. Natija: <code>android\\app\\build\\outputs\\bundle\\release\\app-release.aab</code>.',
  kerak: '2-qadam bajarilgan bo‘lishi (keystore.properties). JAVA_HOME — JDK 21 (<code>%USERPROFILE%\\.jdks\\jbr-21.0.11</code>); Android Studio’dagi JDK 25 bilan Gradle 8.14 ishlamaydi.',
  vaqt: '10 daqiqa',
}, '<p class="kichik">Tekshirildi: imzosiz AAB shu buyruq bilan muvaffaqiyatli yig‘ildi (6,4 MB). Imzoli variantni kalit sizda bo‘lgach o‘zingiz yig‘asiz.</p>')}

${qadam(4, 'Web’ni production’ga chiqarish', {
  nima: '<code>release-audit</code> branch’idagi tuzatishlar (yangilangan maxfiylik siyosati, 3 tilli kirish, hisobni o‘chirish fayllar bilan) samarali-kun.uz’ga chiqishi kerak — do‘kon havolalari shu sahifalarga ishora qiladi.',
  qayerda: 'GitHub → Pull request <code>release-audit → main</code> → Merge. Vercel avtomatik deploy qiladi.',
  kerak: 'Sizning tasdig‘ingiz.',
  vaqt: '10 daqiqa',
})}

${qadam(5, 'Play Console’da ilova yaratish', {
  nima: 'Yangi ilova yozuvi.',
  qayerda: 'Play Console → Home → <b>Create app</b>.',
  kerak: 'App name: <b>Samara — vazifalar rejasi</b>; Default language: o‘zbekcha (agar ro‘yxatda bo‘lmasa — English (United States) tanlab, o‘zbekchani tarjima sifatida qo‘shing); App or game: App; Free; ikkita deklaratsiyaga belgi.',
  vaqt: '10 daqiqa',
})}

<section><h2>6. Do‘kon matnlari (tayyor — nusxalab qo‘ying)</h2>
<p><b>Qayerda:</b> Grow users → Store presence → <b>Main store listing</b>. Tarjimalar: o‘sha sahifada “Manage translations” → Add → English, Russian.</p>
<p class="kichik">Cheklovlar (rasmiy): nom ≤ 30, qisqa tavsif ≤ 80, to‘liq tavsif ≤ 4000 belgi. Hammasi tekshirildi.</p>
${['uz', 'en', 'ru'].map((l) => `<h3>${{ uz: 'O‘zbekcha', en: 'English', ru: 'Русский' }[l]}</h3>
<table class="kv"><tr><th>Nom (${[...m[l].nom].length}/30)</th><td>${e(m[l].nom)}</td></tr>
<tr><th>Qisqa (${[...m[l].qisqa].length}/80)</th><td>${e(m[l].qisqa)}</td></tr></table>
<p><b>To‘liq tavsif (${[...m[l].toliq].length}/4000):</b></p>${blok(m[l].toliq)}`).join('\n')}
<table class="kv"><tr><th>Kategoriya</th><td>Productivity</td></tr>
<tr><th>Email</th><td>haziniyilmmaskani2025@gmail.com</td></tr>
<tr><th>Veb-sayt</th><td>https://samarali-kun.uz</td></tr></table>
</section>

${qadam(7, 'Grafika (tayyor)', {
  nima: 'Ikonka 512×512 (32-bit PNG, alfa bilan, 16 KB), feature graphic 1024×500 (24-bit PNG, alfasiz), 4 ta telefon skrinshoti 1080×1920.',
  qayerda: 'Fayllar: <code>dokon\\</code> papkasi. Joylash: Main store listing → Graphics.',
  kerak: 'Rasmiy talab: 2–8 ta telefon skrinshoti, har tomoni 320–3840 px. Hammasi mos.',
  vaqt: '10 daqiqa',
}, '<p class="kichik">Skrinshotlardagi vazifalar namunaviy — shaxsiy ma’lumot yo‘q. Ular o‘zbekcha; inglizcha/ruscha listing uchun ham ishlatsa bo‘ladi (ixtiyoriy ravishda keyin tarjima qilingan skrinshotlar qo‘shasiz).</p>')}

${qadam(8, 'Maxfiylik siyosati va hisobni o‘chirish havolasi (tayyor)', {
  nima: 'Play ikkala havolani ham talab qiladi: hisob yaratiladigan ilovada ilova ichidan va veb-havola orqali o‘chirish imkoni bo‘lishi shart.',
  qayerda: 'Privacy policy: App content → Privacy policy. Deletion URL: Data safety formasining “Data deletion” qismida.',
  kerak: 'Privacy policy: <code>https://samarali-kun.uz/maxfiylik</code> (o‘zbek, ingliz, rus tilida bitta sahifada). Account deletion: <code>https://samarali-kun.uz/hisobni-ochirish</code>. Ilova ichida: Ko‘rish → Hisob → Hisobni o‘chirish.',
  vaqt: '5 daqiqa',
}, '<p class="ogoh">4-qadam (deploy) bajarilmaguncha saytda eski, to‘liq bo‘lmagan siyosat turadi — avval deploy qiling.</p>')}

<section><h2>9. App content (ilova haqida deklaratsiyalar)</h2>
<p><b>Qayerda:</b> Play Console → Policy → <b>App content</b>. Vaqt: ~45 daqiqa. Javoblar ilova kodini tekshirib tayyorlandi.</p>
<h3>9.1 Data safety</h3>
<table>
<tr><th>Savol</th><th>Javob</th></tr>
<tr><td>Ilova foydalanuvchi ma’lumotini yig‘adimi yoki ulashadimi?</td><td>Ha (yig‘adi)</td></tr>
<tr><td>Ma’lumot uzatishda shifrlanadimi?</td><td>Ha (hammasi HTTPS/TLS orqali)</td></tr>
<tr><td>Foydalanuvchi o‘chirishni so‘ray oladimi?</td><td>Ha — ilova ichida va https://samarali-kun.uz/hisobni-ochirish</td></tr>
<tr><td>Uchinchi tomonga ulashiladimi (shared)?</td><td>Yo‘q. Supabase, Google/Firebase, Telegram — xizmat ko‘rsatuvchilar (service providers), Play qoidasiga ko‘ra “ulashish” hisoblanmaydi.</td></tr>
</table>
<table>
<tr><th>Ma’lumot turi</th><th>Yig‘iladi</th><th>Majburiy?</th><th>Maqsad</th></tr>
<tr><td>Personal info → Name</td><td>Ha</td><td>Majburiy</td><td>App functionality, Account management</td></tr>
<tr><td>Personal info → Email address</td><td>Ha</td><td>Majburiy</td><td>App functionality, Account management, Developer communications</td></tr>
<tr><td>Photos and videos → Photos, Videos</td><td>Ha</td><td>Ixtiyoriy</td><td>App functionality (profil rasmi, topshiriq chatidagi fayllar)</td></tr>
<tr><td>Audio → Voice or sound recordings</td><td>Ha</td><td>Ixtiyoriy</td><td>App functionality (ovozli xabar)</td></tr>
<tr><td>Files and docs</td><td>Ha</td><td>Ixtiyoriy</td><td>App functionality (topshiriq chatidagi hujjatlar)</td></tr>
<tr><td>Messages → Other in-app messages</td><td>Ha</td><td>Ixtiyoriy</td><td>App functionality (topshiriq izohlari), Developer communications (fikr formasi)</td></tr>
<tr><td>App activity → Other user-generated content</td><td>Ha</td><td>Majburiy</td><td>App functionality (vazifalar, papkalar)</td></tr>
<tr><td>Device or other IDs</td><td>Ha</td><td>Ixtiyoriy</td><td>App functionality (eslatma uchun FCM tokeni)</td></tr>
<tr><td>Location, Financial info, Health, Contacts, Calendar, Web history, App info & performance</td><td>Yo‘q</td><td>—</td><td>—</td></tr>
</table>
<p class="kichik">Hech bir ma’lumot reklama, analitika yoki kuzatuv uchun ishlatilmaydi. Ilovada crash/analytics SDK yo‘q. “Ephemeral” — Yo‘q. Xayriya (Payme/Click) faqat veb-saytda, ilovada to‘lov ko‘rsatilmaydi (kodda <code>ILOVADA_TOLOV_KORSATILSIN = false</code>) — shuning uchun Financial info belgilanmaydi.</p>
<h3>9.2 Boshqa deklaratsiyalar</h3>
<table>
<tr><th>Bo‘lim</th><th>Javob</th></tr>
<tr><td>Ads</td><td>No, my app does not contain ads</td></tr>
<tr><td>App access</td><td>All or some functionality is restricted → izoh: “Sign in with any Google account on the first screen. No invitation or special account is needed.”</td></tr>
<tr><td>Content rating (IARC)</td><td>Category: <b>Utility, Productivity, Communication, or Other</b>. Zo‘ravonlik, qo‘rqinchli, jinsiy, qimor, giyohvand moddalar — hammasi “No”. Foydalanuvchilar o‘zaro muloqot qiladimi — <b>Yes</b> (topshiriq chati faqat siz tanlagan odam bilan). Kontent ulashiladimi — Yes. Joylashuv ulashilmaydi. Natija odatda: Everyone / 3+ yoki 12+ bo‘ladi.</td></tr>
<tr><td>Target audience</td><td><b>18 and over</b> (ixtiyoriy ravishda 16–17 ham). 13 yoshdan kichiklarni belgilamang — aks holda “Families” siyosati talablari qo‘shiladi; maxfiylik siyosatida ham ilova 13 yoshgacha bo‘lganlar uchun emas deb yozilgan.</td></tr>
<tr><td>News app</td><td>No</td></tr>
<tr><td>Government app</td><td>No</td></tr>
<tr><td>Financial features</td><td>My app doesn’t provide any financial features</td></tr>
<tr><td>Health</td><td>No health features</td></tr>
</table>
</section>

${qadam(10, 'Ichki test (internal testing)', {
  nima: 'AAB’ni o‘zingiz telefoningizda Play orqali o‘rnatib sinash. Tekshiruvsiz, bir necha daqiqada tarqatiladi.',
  qayerda: 'Test and release → Testing → <b>Internal testing</b> → Create new release → AAB yuklang → Testers: o‘z emailingiz → Review and roll out.',
  kerak: '3-qadamdagi AAB.',
  vaqt: '1 kun (sinash bilan)',
}, '<p class="ogoh">Telefonda albatta tekshiring: Google bilan kirish, chiqish, boshqa akkauntga o‘tish, internetsiz vazifa qo‘shish va internet qaytganda sinxron, eslatma kelishi, hisobni o‘chirish (test akkauntda).</p>')}

${qadam(11, 'Google bilan kirish uchun Play SHA-1 kalitini qo‘shish', {
  nima: 'Play ilovani o‘zining “app signing key” bilan qayta imzolaydi. Uning SHA-1 kaliti Google Cloud’dagi Android OAuth mijoziga qo‘shilmasa, <b>Play’dan o‘rnatilgan ilovada Google bilan kirish ishlamaydi</b> (debug build’da ishlagani bu yerda yordam bermaydi).',
  qayerda: 'Play Console → Test and release → Setup → <b>App signing</b> → “App signing key certificate” → SHA-1 va SHA-256 ni nusxalang. Keyin Google Cloud Console (Vazifalar loyihasi) → APIs & Services → Credentials → Create credentials → OAuth client ID → Android → package: <code>uz.samaralikun.samara</code>, SHA-1: Play’dagi qiymat. Upload key SHA-1 uchun ham alohida Android client qo‘shing.',
  kerak: 'SHA-256 ni Vercel’da <code>ANDROID_SHA256</code> muhit o‘zgaruvchisiga qo‘ying (vergul bilan bir nechta) — <code>/.well-known/assetlinks.json</code> uchun. Keyin qayta deploy.',
  vaqt: '15 daqiqa',
})}

${qadam(12, 'Yopiq test: 12 tester × 14 kun', {
  nima: 'Rasmiy talab: 2023-yil 13-noyabrdan keyin ochilgan shaxsiy akkauntlar production’dan oldin yopiq test o‘tkazishi shart — <b>kamida 12 ta tester, ketma-ket kamida 14 kun</b> testga a’zo bo‘lib turishi kerak. 14 kundan oldin chiqib ketgan tester hisoblanmaydi.',
  qayerda: 'Test and release → Testing → <b>Closed testing</b> → Create track (yoki “Alpha”) → Testers → Email list yarating (Gmail manzillar) → Save. Release yarating, AAB yuklang, Review → Start rollout. Test havolasini (“Join on the web”) testerlarga yuboring — ular havola orqali “Become a tester” bosib, Play’dan o‘rnatadi.',
  kerak: '12+ kishining Gmail manzili (zaxira uchun 15–20 ta oling). Ular ilovani o‘rnatib, vaqti-vaqti bilan ochib turishi va fikr bildirishi foydali — ariza formasida test natijalari so‘raladi.',
  vaqt: 'Kamida 14 kun (+ release tekshiruvi 1–2 kun)',
})}

${qadam(13, 'Production’ga ruxsat so‘rash va chiqarish', {
  nima: '14 kun to‘lgach Dashboard’da “Apply for production” paydo bo‘ladi. Forma uch qismdan iborat: yopiq test haqida, ilova haqida, production’ga tayyorlik.',
  qayerda: 'Play Console → Dashboard → <b>Apply for production</b>. Ruxsat kelgach: Test and release → Production → Create new release → AAB → Countries: Uzbekistan (va boshqalar) → Review → Start rollout.',
  kerak: 'Javoblarni aniq yozing: nechta tester, qanday fikr kelgan, nimani tuzatgansiz.',
  vaqt: 'Ariza tekshiruvi odatda 7 kungacha; ilova tekshiruvi ham 7 kungacha (ba’zan ko‘proq).',
})}

${qadam(14, 'Chiqqandan keyin yangilash', {
  nima: 'Har yangi versiyada <code>android\\app\\build.gradle</code> da <b>versionCode</b> ni 1 ga oshiring (6 → 7 → …) va <b>versionName</b> ni o‘zgartiring (1.5 → 1.6). Play bir xil versionCode’ni qabul qilmaydi.',
  qayerda: '<code>npm run build:app</code> → <code>.\\gradlew.bat bundleRelease</code> → Production → Create new release → AAB → “Release notes” (3 tilda) → Rollout.',
  kerak: 'O‘sha keystore (2-qadam). targetSdk har yili yangilanadi: hozir 36 — talab bajarilgan (2026-yil 31-avgustdan yangi ilova va yangilanishlar uchun API 36 majburiy).',
  vaqt: 'Har safar ~20 daqiqa + tekshiruv',
})}

<section><h2>Manbalar (rasmiy hujjatlar, 2026-11-28 da tekshirildi)</h2>
<ul class="kichik">
<li>Target API talabi: support.google.com/googleplay/android-developer/answer/11926878 ; developer.android.com/google/play/requirements/target-sdk</li>
<li>Yopiq test (12 tester, 14 kun), production arizasi: support.google.com/googleplay/android-developer/answer/14151465</li>
<li>Akkaunt tasdiqlash, hujjat, qurilma: support.google.com/googleplay/android-developer/answer/10841920 ; …/answer/13628312 ; …/answer/14316361</li>
<li>Hisobni o‘chirish talabi: support.google.com/googleplay/android-developer/answer/13327111</li>
<li>Data safety: support.google.com/googleplay/android-developer/answer/10787469</li>
<li>Grafika va matn cheklovlari: support.google.com/googleplay/android-developer/answer/9866151 ; …/answer/9859152</li>
<li>Tekshiruv muddati: support.google.com/googleplay/android-developer/answer/9859751</li>
<li>App signing, upload key: developer.android.com/studio/publish/app-signing ; support.google.com/googleplay/android-developer/answer/9842756</li>
<li>Content rating: support.google.com/googleplay/android-developer/answer/9898843 ; Target audience: …/answer/9867159</li>
<li>Android developer verification (Play ilovalari avtomatik ro‘yxatga olinadi): developer.android.com/developer-verification</li>
</ul>
<p class="kichik">Eslatma: $25 to‘lov miqdori Play Console sahifasining o‘zida emas, developer.android.com dagi bog‘liq sahifada ko‘rsatilgan; to‘lov paytida Play Console ko‘rsatgan summaga qarang.</p>
</section>
</body></html>`

const htmlYol = path.join(ildiz, 'dokon', 'yoriqnoma.html')
writeFileSync(htmlYol, html)
const pdfYol = path.join(ildiz, 'Samara_PlayMarket_Yoriqnoma.pdf')
execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--disable-gpu', '--no-pdf-header-footer',
  `--print-to-pdf=${pdfYol}`, 'file:///' + htmlYol.replace(/\\/g, '/'),
], { stdio: 'inherit' })
console.log('PDF:', pdfYol)
