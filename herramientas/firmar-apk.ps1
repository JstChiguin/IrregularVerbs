# Firma el APK de release con tu clave permanente. apksigner pide la contrasena por teclado:
# no se guarda ni se pasa como argumento.
#   .\herramientas\firmar-apk.ps1 -Apk app-release-unsigned.apk -Clave C:\ruta\verbos.jks
param(
    [Parameter(Mandatory)][string]$Apk,
    [Parameter(Mandatory)][string]$Clave
)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot -Parent
$version = (Get-Content (Join-Path $raiz 'package.json') -Raw | ConvertFrom-Json).version
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$apksigner = Get-ChildItem (Join-Path $sdk 'build-tools\*\apksigner.bat') | Sort-Object FullName | Select-Object -Last 1
if (-not $apksigner) { throw "No se encontro apksigner en $sdk" }

$salida = Join-Path (Get-Location) "verbos-irregulares-$version.apk"
& $apksigner.FullName sign --ks $Clave --out $salida $Apk
if ($LASTEXITCODE -ne 0) { throw 'No se pudo firmar el APK' }
& $apksigner.FullName verify --print-certs $salida
if ($LASTEXITCODE -ne 0) { throw 'La firma no es valida' }
Write-Output "APK firmado: $salida"
Write-Output "SHA-256: $((Get-FileHash $salida -Algorithm SHA256).Hash)"
