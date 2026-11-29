# Samara — Play Market uchun release (upload) kalitini yaratish.
#
# BIR MARTA ishga tushiriladi. Natija:
#   .secrets\samara-release.jks      — kalit fayli (git'ga tushmaydi)
#   android\keystore.properties      — Gradle uchun yo'l va parol (git'ga tushmaydi)
#
# Parolni faqat siz kiritasiz; u ekranga chiqmaydi va hech qayerga yuborilmaydi.
# Kalit faylini va parolni IKKI joyda zaxiralang (masalan, flesh-disk + parol
# menejeri). Yo'qolsa, Play Console'da "upload key reset" so'rash kerak bo'ladi.
#
# Ishga tushirish (loyiha papkasida):
#   powershell -ExecutionPolicy Bypass -File scripts\release-kalit.ps1

$ErrorActionPreference = 'Stop'
$ildiz = Split-Path -Parent $PSScriptRoot
$jks = Join-Path $ildiz '.secrets\samara-release.jks'
$xossalar = Join-Path $ildiz 'android\keystore.properties'

if (Test-Path $jks) {
  Write-Host "Kalit allaqachon bor: $jks — qayta yaratilmaydi." -ForegroundColor Yellow
  exit 1
}

$keytool = @(
  "$env:USERPROFILE\.jdks\jbr-21.0.11\bin\keytool.exe",
  'C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe'
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $keytool) { throw 'keytool topilmadi (Android Studio o''rnatilganmi?)' }

$p1 = Read-Host 'Kalit uchun parol (kamida 8 belgi)' -AsSecureString
$p2 = Read-Host 'Parolni takrorlang' -AsSecureString
$oddiy = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($p1))
$oddiy2 = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($p2))
if ($oddiy -ne $oddiy2) { throw 'Parollar mos kelmadi' }
if ($oddiy.Length -lt 8) { throw 'Parol juda qisqa' }

New-Item -ItemType Directory -Force (Split-Path $jks) | Out-Null
# Amal muddati 10000 kun (~27 yil) — Play 2033-yildan keyin tugashini talab qiladi
& $keytool -genkeypair -v -keystore $jks -alias samara -keyalg RSA -keysize 4096 `
  -validity 10000 -storepass $oddiy -keypass $oddiy `
  -dname 'CN=Samara, O=Samara, C=UZ'
if ($LASTEXITCODE -ne 0) { throw 'keytool xato berdi' }

$jksYol = $jks.Replace('\', '/')
@"
storeFile=$jksYol
storePassword=$oddiy
keyAlias=samara
keyPassword=$oddiy
"@ | Set-Content -Encoding ascii $xossalar

Write-Host ''
Write-Host 'Tayyor. Endi kalitning SHA-1 / SHA-256 barmoq izlari:' -ForegroundColor Green
& $keytool -list -v -keystore $jks -alias samara -storepass $oddiy | Select-String 'SHA1:|SHA256:'
Write-Host ''
Write-Host 'ESLATMA: .secrets\samara-release.jks va parolni hozir zaxiralang.' -ForegroundColor Yellow
