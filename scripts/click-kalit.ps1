# Samara — Click kalitlarini Supabase'ga yozish va darhol sinash.
#
# Secret Key'ni faqat siz kiritasiz; u ekranga chiqmaydi va diskka
# saqlanmaydi — to'g'ridan-to'g'ri Supabase sirlariga yoziladi.
# So'ng tools\click-sinov.mjs Click'ning Prepare/Complete so'rovlarini
# taqlid qilib, funksiya to'lovni to'g'ri qabul qilishini tekshiradi
# (haqiqiy pul yechilmaydi, sinov yozuvi o'chiriladi).
#
# Ishga tushirish (PowerShell, loyiha papkasida):
#   powershell -ExecutionPolicy Bypass -File scripts\click-kalit.ps1

$ErrorActionPreference = 'Stop'
$loyiha = 'eypmgzfccyesfbcsqahw'
$serviceId = '117128'
$ildiz = Split-Path $PSScriptRoot -Parent
$tokenFayli = Join-Path $ildiz '.secrets\supabase-token.txt'
if (-not (Test-Path $tokenFayli)) { throw "Supabase tokeni topilmadi: $tokenFayli" }
$token = (Get-Content $tokenFayli -Raw).Trim()

$s = Read-Host 'Click SECRET_KEY' -AsSecureString
$b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
try { $sir = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b).Trim() }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
if (-not $sir) { Write-Host "Hech narsa kiritilmadi." -ForegroundColor Yellow; exit 0 }

$sirlar = @(
  @{ name = 'CLICK_SERVICE_ID'; value = $serviceId },
  @{ name = 'CLICK_SECRET_KEY'; value = $sir }
)
Invoke-RestMethod -Method Post `
  -Uri "https://api.supabase.com/v1/projects/$loyiha/secrets" `
  -Headers @{ Authorization = "Bearer $token" } `
  -ContentType 'application/json' `
  -Body (ConvertTo-Json -InputObject $sirlar -Compress) | Out-Null
Write-Host "Saqlandi: CLICK_SERVICE_ID, CLICK_SECRET_KEY" -ForegroundColor Green

# Sirlar funksiyaga yetib borishi uchun bir oz kutamiz
Start-Sleep -Seconds 8

$env:CLICK_SECRET_KEY = $sir
try { node (Join-Path $ildiz 'tools\click-sinov.mjs') }
finally { Remove-Item Env:CLICK_SECRET_KEY -ErrorAction SilentlyContinue }
