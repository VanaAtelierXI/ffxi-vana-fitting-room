param([Parameter(Mandatory=$true)][string]$Package)
$ErrorActionPreference='Stop'
$Package=(Resolve-Path -LiteralPath $Package).Path
if ((Get-FileHash $Package).Hash -ne 'EF128016DD1E51C59178C827ED5B8AA3322C57AFA8675D930F8109505542AD74') { throw 'Expected WebView2 1.0.2903.40' }
Set-Location $PSScriptRoot
Add-Type -AssemblyName System.IO.Compression.FileSystem
$sdk=Join-Path $env:TEMP ([guid]::NewGuid().ToString())
[IO.Compression.ZipFile]::ExtractToDirectory($Package,$sdk)
New-Item -ItemType Directory desktop -Force | Out-Null
Copy-Item "$sdk/lib/net462/Microsoft.Web.WebView2.Core.dll","$sdk/lib/net462/Microsoft.Web.WebView2.WinForms.dll","$sdk/runtimes/win-x64/native/WebView2Loader.dll" desktop -Force
foreach($name in 'LICENSE','NOTICE'){ Copy-Item "$sdk/$name.txt" "licenses/WebView2-$name.txt" -Force }
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /win32icon:VA.ico /out:desktop/RoomWindow.exe /r:desktop/Microsoft.Web.WebView2.Core.dll /r:desktop/Microsoft.Web.WebView2.WinForms.dll Desktop.cs
if ($LASTEXITCODE) {throw 'Desktop build failed'}
