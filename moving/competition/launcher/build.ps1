# Rebuild the offline Windows launcher using .NET Framework 4.x.
$ErrorActionPreference = 'Stop'
$kit = Split-Path -Parent $PSScriptRoot
$root = Split-Path -Parent (Split-Path -Parent $kit)
$csc = Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$files = @('runtime\node.exe','runtime\NODE-LICENSE.txt','quick-room.cjs','create-room.cjs','manifest.json')
$hashes = foreach ($name in $files) {
    $hash = (Get-FileHash -LiteralPath (Join-Path $kit $name) -Algorithm SHA256).Hash
    "$name|$hash"
}
if ($hashes[0] -notlike '*|247e9693d316da9857e44990e5e11709f596f18112251b8026ec6eed80bdf38a') { throw 'Wrong Windows runtime' }
$manifest = Join-Path $PSScriptRoot 'checks.txt'
[IO.File]::WriteAllLines($manifest, [string[]]$hashes, [Text.UTF8Encoding]::new($false))
$icon = Join-Path $PSScriptRoot 'crate.ico'
Add-Type -AssemblyName System.Drawing
$bitmap = [Drawing.Bitmap]::new(128,128)
$canvas = [Drawing.Graphics]::FromImage($bitmap)
$canvas.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
function Draw-CrateFace([string]$color,[int[]]$points) {
    $shape = for($k=0;$k -lt $points.Length;$k+=2){[Drawing.Point]::new($points[$k],$points[($k+1)])}
    $brush=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($color))
    $canvas.FillPolygon($brush,[Drawing.Point[]]$shape)
    $brush.Dispose()
}
Draw-CrateFace '#123d38' @(64,1,124,28,124,98,64,127,4,98,4,28)
Draw-CrateFace '#ffe9a1' @(64,9,114,32,64,56,14,32)
Draw-CrateFace '#ffc044' @(11,38,61,62,61,118,11,94)
Draw-CrateFace '#e9892c' @(67,62,117,38,117,94,67,118)
Draw-CrateFace '#196e58' @(30,23,46,16,98,40,82,48)
Draw-CrateFace '#196e58' @(82,55,98,47,98,68,82,76)
Draw-CrateFace '#153c38' @(20,77,36,66,52,92,42,87,42,100,30,94,30,81)
$png=[IO.MemoryStream]::new()
$bitmap.Save($png,[Drawing.Imaging.ImageFormat]::Png)
$bin=[IO.BinaryWriter]::new([IO.File]::Create($icon))
$bin.Write([byte[]]@(0,0,1,0,1,0,128,128,0,0,1,0,32,0))
$bin.Write([int]$png.Length)
$bin.Write([int]22)
$bin.Write($png.ToArray())
$bin.Dispose()
$png.Dispose()
$canvas.Dispose()
$bitmap.Dispose()
$exe = Join-Path $root '一键开赛.exe'
& $csc /nologo /codepage:65001 /target:winexe /platform:x64 /optimize+ /r:System.Windows.Forms.dll /r:System.Drawing.dll "/out:$exe" "/win32icon:$icon" "/resource:$manifest,checks" "/win32manifest:$PSScriptRoot\app.manifest" "$PSScriptRoot\Launcher.cs"
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
Write-Output $exe
