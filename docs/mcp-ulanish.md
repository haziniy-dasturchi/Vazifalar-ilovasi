# Samara MCP serveri — Claude ulagichi

Samara endi MCP (Model Context Protocol) serveri sifatida ishlaydi. Claude
(claude.ai, Claude Desktop, mobil ilova, Claude Code) shu manzilga ulanadi:

```
https://samarali-kun.uz/api/mcp
```

## Tuzilishi

| Fayl | Vazifasi |
|---|---|
| `app/api/mcp/route.ts` | MCP endpoint (Streamable HTTP, holatsiz, JSON javob) |
| `lib/mcp/protokol.ts` | JSON-RPC: `initialize`, `tools/list`, `tools/call`, `ping` |
| `lib/mcp/asboblar.ts` | 10 ta asbob (vazifa/papka bilan ishlash) |
| `lib/mcp/token.ts` | Bearer tokenni Supabase JWKS bilan tekshirish |
| `lib/mcp/metamalumot.ts` + `app/.well-known/oauth-*` | OAuth metama'lumotlari (RFC 9728 / 8414) |
| `app/oauth/rozilik` | Foydalanuvchi ruxsat beradigan sahifa |
| `app/(huquqiy)/claude` | Ommaviy hujjat sahifasi: `/claude` |

Kirish oqimi: Claude `/api/mcp` ga so'rov yuboradi → 401 → metama'lumotdan
Supabase avtorizatsiya serverini topadi → o'zini ro'yxatdan o'tkazadi (DCR) →
foydalanuvchi `/oauth/rozilik` da (kerak bo'lsa avval Google bilan kirib)
ruxsat beradi → Claude Supabase access token oladi. Har so'rov foydalanuvchi
tokeni bilan bajariladi, ya'ni **RLS xuddi ilovadagidek ishlaydi**;
service_role kaliti ishlatilmaydi.

Asboblar (16 ta):

| Obyekt | O'qish | Yaratish | Tahrirlash | O'chirish |
|---|---|---|---|---|
| Papka | `list_folders` | `create_folder` | `update_folder` (nom, rang, izoh, arxiv) | `delete_folder` (ichidagilar bilan, qaytmaydi) |
| Bo'lim | `list_folders` | `create_section` | `update_section` (nom, izoh, havola) | `delete_section` (ichidagilar bilan, qaytmaydi) |
| Vazifa | `list_tasks`, `get_task` | `create_task` (kichik vazifa ham) | `update_task` (sana, vaqt, muddat, takrorlanish, foiz, papka/bo'lim) | `delete_task` (yumshoq) → `restore_task` |
| Holat | — | — | `start_task`, `complete_task`, `reopen_task` | — |

Har birida `readOnlyHint` / `destructiveHint` izohlari bor (katalog talabi);
destructive — faqat uchta `delete_*`. Inbox va Loyihalar papkalarini o'chirish
yoki arxivlashni baza triggeri ham taqiqlaydi.

## 1. Supabase'ni sozlash (bir marta, majburiy)

1. Supabase Dashboard → loyiha → **Authentication → OAuth Server**.
2. **Enable OAuth server** — yoqing.
3. **Authorization path**: `/oauth/rozilik`
4. **Allow dynamic client registration** — yoqing (Claude o'zini shu orqali
   ro'yxatdan o'tkazadi).
5. **Authentication → URL Configuration** → **Site URL** `https://samarali-kun.uz`
   ekanini tekshiring (rozilik sahifasi shu manzilga qo'shiladi).
6. Tekshirish:
   ```
   curl https://eypmgzfccyesfbcsqahw.supabase.co/.well-known/oauth-authorization-server/auth/v1
   ```
   JSON qaytishi kerak (404 emas).

## 2. Deploy va o'zingiz sinab ko'rish

1. O'zgarishlarni Vercel'ga deploy qiling.
2. claude.ai → **Settings → Connectors → Add custom connector**
   → URL: `https://samarali-kun.uz/api/mcp`.
3. "Connect" → Samara'ga kiring → **Ruxsat berish**.
4. Suhbatda: "Bugun nimalar qilishim kerak?" deb so'rang.

Shu bosqichda ulagich sizda va havolani bergan har kimda ishlaydi
(custom connector sifatida). Katalogda ko'rinishi uchun 3-bosqich kerak.

## 3. Claude ulagichlar katalogiga topshirish

Samara'ning Claude'dagi **Connectors** ro'yxatida chiqishi Anthropic'ning
tekshiruvidan keyin bo'ladi — kod bilan qilib bo'lmaydi, ariza topshiriladi.

Ariza: Anthropic'ning "Connectors Directory" topshirish formasi
(claude.com/docs → Connectors → *Submitting to the directory*;
havola o'zgarishi mumkin, eng so'nggisini shu yerdan oling).

Formaga kerak bo'ladigan ma'lumotlar:

| Maydon | Qiymat |
|---|---|
| Nomi | Samara |
| MCP server URL | `https://samarali-kun.uz/api/mcp` |
| Transport | Streamable HTTP |
| Autentifikatsiya | OAuth 2.1 (DCR) |
| Hujjat | `https://samarali-kun.uz/claude` |
| Maxfiylik siyosati | `https://samarali-kun.uz/maxfiylik` |
| Foydalanish shartlari | `https://samarali-kun.uz/shartlar` |
| Aloqa | `haziniyilmmaskani2025@gmail.com` |
| Logotip | `public/brand/` dagi kvadrat SVG/PNG |
| Misol so'rovlar | `/claude` sahifasidagi 4 ta misol |

Tekshiruv uchun **sinov hisobi** kerak bo'ladi: Samara'da faqat Google
orqali kirish bor, shuning uchun alohida Google hisob ochib, unga bir nechta
namuna vazifa qo'shing va ma'lumotlarini arizada bering.

Topshirishdan oldin tekshiring:
- [ ] Supabase OAuth server yoqilgan, DCR yoqilgan (1-bosqich)
- [ ] Custom connector sifatida claude.ai va Claude Desktop'da ishlaydi
- [ ] Barcha asboblar xatosiz javob beradi (ayniqsa `complete_task` takrorlanuvchi vazifada)
- [ ] Maxfiylik siyosatida AI yordamchilar (MCP) orqali kirish haqida band bor
- [ ] `/claude` sahifasi kirishsiz ochiladi

## Eslatmalar

- Capacitor (Android/iOS) build'ida MCP va `.well-known/oauth-*` route'lari
  chetga olinadi (`scripts/build-capacitor.mjs`) — ular faqat vebda ishlaydi.
- `/api/mcp` va `/claude` middleware'da ochiq yo'llar ro'yxatida: MCP o'zi
  Bearer token tekshiradi, kirish sahifasiga yo'naltirish Claude'ni buzardi.
- "Bugun" foydalanuvchi profilidagi vaqt mintaqasida hisoblanadi
  (Vercel serveri UTC'da ishlaydi).
