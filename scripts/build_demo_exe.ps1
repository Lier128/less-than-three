$ErrorActionPreference = 'Stop'

$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$DistDir = Join-Path $Root 'dist'
$OutDir = Join-Path $Root 'submission'
$BuildTmp = Join-Path $Root 'scripts\demo_launcher\_build'
$SrcCs = Join-Path $Root 'scripts\demo_launcher\Program.cs'
$IconSrc = Join-Path $Root 'public\assets\ui\weapon_emblem_loop.png'
$IconOut = Join-Path $BuildTmp 'app.ico'
$ZipOut = Join-Path $BuildTmp 'dist.zip'
$ExeOut = Join-Path $OutDir 'LessThanThree-Demo-Win.exe'
$Csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'

if (-not (Test-Path $DistDir)) {
    throw "dist/ not found. Run npm run build first."
}
if (-not (Test-Path $Csc)) {
    throw ".NET Framework 4 csc.exe not found at $Csc"
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
New-Item -ItemType Directory -Force -Path $BuildTmp | Out-Null

# 1. Generate multi-size .ico from pixel emblem PNG
python -c "from PIL import Image; img = Image.open(r'$IconSrc').convert('RGBA'); img.save(r'$IconOut', format='ICO', sizes=[(16,16),(32,32),(48,48),(64,64),(128,128),(256,256)])"
if ($LASTEXITCODE -ne 0) { throw "Failed to generate app.ico" }

# 2. Pack dist/ into dist.zip (preserve relative paths inside dist/)
if (Test-Path $ZipOut) { Remove-Item $ZipOut -Force }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($DistDir, $ZipOut, [System.IO.Compression.CompressionLevel]::Optimal, $false)

# 3. Compile standalone Windows executable embedding dist.zip
$RefDir = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319'
& $Csc `
    /nologo `
    /target:winexe `
    /optimize+ `
    /platform:anycpu `
    "/win32icon:$IconOut" `
    "/resource:$ZipOut,LessThanThree.dist.zip" `
    "/reference:$RefDir\System.IO.Compression.dll" `
    "/reference:$RefDir\System.IO.Compression.FileSystem.dll" `
    "/reference:$RefDir\System.Windows.Forms.dll" `
    "/reference:$RefDir\System.Drawing.dll" `
    "/out:$ExeOut" `
    $SrcCs

if ($LASTEXITCODE -ne 0) {
    throw "csc.exe compilation failed with exit code $LASTEXITCODE"
}

$exeInfo = Get-Item $ExeOut
Write-Host "Built standalone Demo executable: $($exeInfo.FullName) ($([math]::Round($exeInfo.Length / 1MB, 2)) MB)"

# 4. Automated smoke test: launch exe in --smoke-test mode and verify HTML, JS, image, and MP3 Range 206
$ReadyFile = Join-Path $BuildTmp 'ready.txt'
if (Test-Path $ReadyFile) { Remove-Item $ReadyFile -Force }

$proc = Start-Process -FilePath $ExeOut -ArgumentList @('--smoke-test', "--ready-file=$ReadyFile") -PassThru
try {
    $deadline = (Get-Date).AddSeconds(12)
    while (-not (Test-Path $ReadyFile) -and (Get-Date) -lt $deadline) {
        Start-Sleep -Milliseconds 150
    }
    if (-not (Test-Path $ReadyFile)) {
        throw "Smoke test timed out waiting for server ready file."
    }

    $readyContent = Get-Content $ReadyFile -Raw
    Write-Host $readyContent.Trim()
    if ($readyContent -match 'URL=(http://127\.0\.0\.1:\d+/)') {
        $baseUrl = $Matches[1]
    } else {
        throw "Failed to parse URL from ready file."
    }

    $health = Invoke-WebRequest -Uri ($baseUrl + '__health') -UseBasicParsing -TimeoutSec 5
    $index = Invoke-WebRequest -Uri $baseUrl -UseBasicParsing -TimeoutSec 5
    $img = Invoke-WebRequest -Uri ($baseUrl + 'assets/title_bg.jpg') -UseBasicParsing -TimeoutSec 5

    # Verify JS/CSS bundle referenced by index.html
    $jsMatch = [regex]::Match($index.Content, 'src="\./(assets/index-[^"]+\.js)"')
    $cssMatch = [regex]::Match($index.Content, 'href="\./(assets/index-[^"]+\.css)"')
    if (-not $jsMatch.Success -or -not $cssMatch.Success) {
        throw "Could not find built JS/CSS references in index.html"
    }
    $jsResp = Invoke-WebRequest -Uri ($baseUrl + $jsMatch.Groups[1].Value) -UseBasicParsing -TimeoutSec 5
    $cssResp = Invoke-WebRequest -Uri ($baseUrl + $cssMatch.Groups[1].Value) -UseBasicParsing -TimeoutSec 5

    # Verify MP3 Range 206 support via .NET HttpWebRequest (PS 5.1 restricts Range in -Headers)
    $req = [System.Net.HttpWebRequest]::Create($baseUrl + 'assets/audio/bgm_title.mp3')
    $req.Timeout = 5000
    $req.AddRange(0, 1023)
    $resp = [System.Net.HttpWebResponse]$req.GetResponse()
    $rangeStatus = [int]$resp.StatusCode
    $rangeHeader = $resp.Headers['Content-Range']
    $rangeLen = $resp.ContentLength
    $resp.Close()

    Write-Host "Smoke Check /__health : $($health.StatusCode) $($health.Content)"
    Write-Host "Smoke Check /         : $($index.StatusCode) ($($index.RawContentLength) bytes)"
    Write-Host "Smoke Check JS bundle : $($jsResp.StatusCode) ($($jsResp.RawContentLength) bytes, $($jsResp.Headers['Content-Type']))"
    Write-Host "Smoke Check CSS       : $($cssResp.StatusCode) ($($cssResp.RawContentLength) bytes, $($cssResp.Headers['Content-Type']))"
    Write-Host "Smoke Check title_bg  : $($img.StatusCode) ($($img.RawContentLength) bytes, $($img.Headers['Content-Type']))"
    Write-Host "Smoke Check bgm Range : $rangeStatus ($rangeLen bytes, Content-Range=$rangeHeader)"

    if ($index.StatusCode -ne 200 -or $jsResp.StatusCode -ne 200 -or $cssResp.StatusCode -ne 200 -or $img.StatusCode -ne 200 -or $rangeStatus -ne 206) {
        throw "Smoke test HTTP assertions failed."
    }

    $null = Invoke-WebRequest -Uri ($baseUrl + '__shutdown') -UseBasicParsing -TimeoutSec 5
    $proc.WaitForExit(5000) | Out-Null
    Write-Host "Smoke test PASSED. Exited cleanly: $($proc.HasExited)"
} finally {
    if (-not $proc.HasExited) {
        Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    }
    Remove-Item $BuildTmp -Recurse -Force -ErrorAction SilentlyContinue
}
