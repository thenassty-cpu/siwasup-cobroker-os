param(
    [switch]$Force
)

$ErrorActionPreference = "Stop"
$RepoDir = "C:\Users\ITss-Advice\Documents\GitHub\siwasup-cobroker-os"
$LogPath = Join-Path $RepoDir "data\kbank_auto_sync.log"
$MasterPath = Join-Path $RepoDir "data\kbank_property_master.json"

function Write-SyncLog {
    param([string]$Msg)
    $ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $line = "[$ts] $Msg"
    Add-Content -Path $LogPath -Value $line -Encoding UTF8
    Write-Host $line
}

function Show-WinToast {
    param(
        [string]$Title,
        [string]$Text,
        [string]$IconType = "Info"
    )
    try {
        Add-Type -AssemblyName System.Windows.Forms
        Add-Type -AssemblyName System.Drawing
        $notify = New-Object System.Windows.Forms.NotifyIcon
        $notify.Icon = [System.Drawing.SystemIcons]::Information
        if ($IconType -eq "Error") {
            $notify.Icon = [System.Drawing.SystemIcons]::Warning
            $notify.BalloonTipIcon = [System.Windows.Forms.ToolTipIcon]::Warning
        } else {
            $notify.BalloonTipIcon = [System.Windows.Forms.ToolTipIcon]::Info
        }
        $notify.BalloonTipTitle = $Title
        $notify.BalloonTipText = $Text
        $notify.Visible = $true
        $notify.ShowBalloonTip(8000)
        Start-Sleep -Seconds 9
        $notify.Dispose()
    } catch {
        Write-SyncLog "Toast error: $($_.Exception.Message)"
    }
}

Set-Location $RepoDir

if (-not $Force -and (Test-Path $MasterPath)) {
    $ageHours = ((Get-Date) - (Get-Item $MasterPath).LastWriteTime).TotalHours
    if ($ageHours -lt 48) {
        Write-SyncLog "Skip: kbank_property_master.json was updated $([math]::Round($ageHours, 1))h ago (< 48h)."
        exit 0
    }
}

Write-SyncLog "=== Starting KBANK 3-Day Auto-Sync (0-Token) ==="

try {
    & python scripts\crawl_kbank_all.py --full 2>&1 | Tee-Object -FilePath $LogPath -Append
    if ($LASTEXITCODE -ne 0) { throw "crawl_kbank_all.py failed (exit $LASTEXITCODE)" }

    & python update_js_bundle.py 2>&1 | Tee-Object -FilePath $LogPath -Append
    if ($LASTEXITCODE -ne 0) { throw "update_js_bundle.py failed (exit $LASTEXITCODE)" }

    & python scripts\deploy_full_catalog_to_r2.py 2>&1 | Tee-Object -FilePath $LogPath -Append
    if ($LASTEXITCODE -ne 0) { throw "deploy_full_catalog_to_r2.py failed (exit $LASTEXITCODE)" }

    & git add data/kbank_property_master.json siwasup_all_properties.json siwasup_all_properties.js data/catalog_index.json
    $diffStatus = & git diff --cached --name-only
    if ($diffStatus) {
        $stamp = Get-Date -Format "yyyy-MM-dd"
        & git commit -m "chore(auto-sync): update KBANK properties & reserve status ($stamp) [skip ci]" 2>&1 | Tee-Object -FilePath $LogPath -Append
        if ($LASTEXITCODE -ne 0) { throw "git commit failed" }
        & git pull --rebase 2>&1 | Tee-Object -FilePath $LogPath -Append
        & git push 2>&1 | Tee-Object -FilePath $LogPath -Append
        if ($LASTEXITCODE -ne 0) { throw "git push failed" }
        Write-SyncLog "Pushed updated KBANK catalog to GitHub & R2."
        Show-WinToast -Title "Siwasup KBANK Auto-Sync" -Text "อัปเดตทรัพย์ KBANK + สถานะติดจองขึ้น R2 และ GitHub เรียบร้อยแล้ว (0 Token)"
    } else {
        Write-SyncLog "No KBANK data changes detected."
        Show-WinToast -Title "Siwasup KBANK Auto-Sync" -Text "เช็กข้อมูล KBANK ล่าสุดแล้ว ไม่มีการเปลี่ยนแปลงเพิ่มเติม"
    }
} catch {
    $errMsg = $_.Exception.Message
    Write-SyncLog "ERROR: $errMsg"
    Show-WinToast -Title "Siwasup KBANK Auto-Sync แจ้งเตือน!" -Text "อัปเดต KBANK รอบนี้ไม่สำเร็จ: $errMsg (ดู Log ที่ data\kbank_auto_sync.log)" -IconType "Error"
    exit 1
}