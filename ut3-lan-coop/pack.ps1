# pack.ps1 — собирает два дистрибутива для раздачи (Windows/PowerShell):
#   dist\ut3-host.zip   — для машины хоста  (host\*  + common\*)
#   dist\ut3-client.zip — для второго игрока (client\* + common\*)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$dist  = Join-Path $PSScriptRoot 'dist'
$build = Join-Path $PSScriptRoot 'build'
Remove-Item -Recurse -Force $dist, $build -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path $dist | Out-Null

function New-Package {
    param([string]$Name, [string[]]$Files)
    $stage = Join-Path $build $Name
    New-Item -ItemType Directory -Force -Path $stage | Out-Null
    foreach ($f in $Files) { Copy-Item $f $stage -Recurse -Force }
    Copy-Item (Join-Path $PSScriptRoot 'common') (Join-Path $stage 'common') -Recurse -Force
    Compress-Archive -Path (Join-Path $stage '*') -DestinationPath (Join-Path $dist "$Name.zip") -Force
}

New-Package -Name 'ut3-host'   -Files @('host\deploy-host.bat','host\host-game.ps1','host\notes.md')
New-Package -Name 'ut3-client' -Files @('client\deploy-client.bat','client\join-game.ps1')

Remove-Item -Recurse -Force $build
Write-Host "Готово:"
Get-ChildItem "$dist\*.zip" | Format-Table Name, Length
