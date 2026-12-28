$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Src = Join-Path $Root "AdarshEtrkAgent\Program.cs"
$DistDir = Join-Path $Root "dist"
$BackendAsset = Join-Path (Split-Path -Parent $Root) "backend\agent_assets\AdarshEtrkAgent.exe"
$OutExe = Join-Path $DistDir "AdarshEtrkAgent.exe"
$Csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"

if (-not (Test-Path $Csc)) {
    throw "csc.exe not found at $Csc"
}

New-Item -ItemType Directory -Force -Path $DistDir | Out-Null
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $BackendAsset) | Out-Null

& $Csc `
    /nologo `
    /target:winexe `
    /platform:anycpu `
    /optimize+ `
    /out:"$OutExe" `
    /reference:System.dll `
    /reference:System.Core.dll `
    "$Src"

if ($LASTEXITCODE -ne 0) {
    throw "csc.exe compilation failed with exit code $LASTEXITCODE"
}

Copy-Item -Force "$OutExe" "$BackendAsset"
$info = Get-Item "$BackendAsset"
Write-Host ("Built clean .NET 4.0 AnyCPU EXE (Win7-11 + WinHTTP TLS 1.2 + Assembly metadata): {0} ({1} bytes)" -f $info.FullName, $info.Length)
