# Samara — Payme kassa kalitlarini Supabase'ga yozish (PAYME_TEST_KEY, PAYME_KEY).
#
# Kalitlarni faqat siz kiritasiz; ular ekranga chiqmaydi va hech qayerga
# saqlanmaydi — to'g'ridan-to'g'ri Supabase sirlariga yoziladi.
# Bo'sh qoldirilgan kalit o'zgartirilmaydi.
#
# Ishga tushirish (PowerShell, loyiha papkasida):
#   powershell -ExecutionPolicy Bypass -File scripts\payme-kalit.ps1

$ErrorActionPreference = 'Stop'
$loyiha = 'eypmgzfccyesfbcsqahw'
$tokenFayli = 'C:\Users\user\Desktop\Vazifalar ilovasi\.secrets\supabase-token.txt'
if (-not (Test-Path $tokenFayli)) { throw "Supabase tokeni topilmadi: $tokenFayli" }
$token = (Get-Content $tokenFayli -Raw).Trim()

function Read-Kalit([string]$nom) {
  $s = Read-Host "$nom (bo'sh qoldirsangiz o'zgarmaydi)" -AsSecureString
  $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b).Trim() }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
}

$sirlar = @()
$test = Read-Kalit 'Payme TEST kaliti'
if ($test) { $sirlar += @{ name = 'PAYME_TEST_KEY'; value = $test } }
$ish = Read-Kalit 'Payme ISHCHI kaliti'
if ($ish) { $sirlar += @{ name = 'PAYME_KEY'; value = $ish } }

if (-not $sirlar.Count) { Write-Host "Hech narsa kiritilmadi." -ForegroundColor Yellow; exit 0 }

Invoke-RestMethod -Method Post `
  -Uri "https://api.supabase.com/v1/projects/$loyiha/secrets" `
  -Headers @{ Authorization = "Bearer $token" } `
  -ContentType 'application/json' `
  -Body (ConvertTo-Json -InputObject @($sirlar) -Compress) | Out-Null

Write-Host ("Saqlandi: " + (($sirlar | ForEach-Object { $_.name }) -join ', ')) -ForegroundColor Green
