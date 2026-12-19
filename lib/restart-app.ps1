# dsh-oneclick-restart restarter (v0.2).
#
# Launched by the Windows scheduled task DSHOneClickRestart through the hidden
# wscript shell (restart-app.vbs), so this script lives outside the DSH process
# tree and can kill + relaunch it.
#
# ASCII only on purpose: Windows PowerShell 5.1 reads BOM-less files as ANSI.
#
# Flow: validate target identity -> bounded graceful close attempt -> force
# terminate the verified process tree -> confirm it is gone -> relaunch
# detached -> post-check -> write terminal result -> drop scheduled task.
param([string]$Config)
$ErrorActionPreference = 'Continue'

$here = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $Config) { $Config = Join-Path $here 'target.json' }

try {
  $cfg = Get-Content -Raw -LiteralPath $Config -Encoding UTF8 | ConvertFrom-Json
} catch {
  exit 1
}

$script:LogPath = [string]$cfg.log
$script:ResultPath = if ($cfg.result) { [string]$cfg.result } else { Join-Path $here 'last-result.json' }
$script:RequestId = [string]$cfg.requestId
$script:TaskName = [string]$cfg.task
$script:Utf8 = New-Object System.Text.UTF8Encoding($false)

function Write-OcrLog([string]$m) {
  try {
    $stamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss.fff'
    [System.IO.File]::AppendAllText($script:LogPath, ("[{0}] {1}`r`n" -f $stamp, $m), $script:Utf8)
  } catch { }
}

function Write-OcrResult([string]$phase, [string]$detail) {
  try {
    $d = $detail
    if ($null -eq $d) { $d = '' }
    if ($d.Length -gt 480) { $d = $d.Substring(0, 480) }
    $obj = [ordered]@{
      requestId = $script:RequestId
      phase = $phase
      detail = $d
      ts = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
      pid = $PID
    }
    $json = $obj | ConvertTo-Json -Compress
    $tmp = $script:ResultPath + '.tmp'
    [System.IO.File]::WriteAllText($tmp, $json, $script:Utf8)
    if ([System.IO.File]::Exists($script:ResultPath)) { [System.IO.File]::Delete($script:ResultPath) }
    [System.IO.File]::Move($tmp, $script:ResultPath)
  } catch { }
}

function DropTask {
  try {
    if ($script:TaskName) { & schtasks.exe /Delete /TN $script:TaskName /F 2>&1 | Out-Null }
  } catch { }
}

function Fail([string]$phase, [string]$detail) {
  Write-OcrLog ("fail[{0}]: {1}" -f $phase, $detail)
  Write-OcrResult 'failed' ("{0}: {1}" -f $phase, $detail)
  DropTask
  exit 1
}

function Get-ExePath($proc) {
  try {
    $p = $proc.Path
    if ($p) { return [System.IO.Path]::GetFullPath([string]$p) }
  } catch { }
  return $null
}

function Test-SameExe($proc, [string]$expected) {
  $actual = Get-ExePath $proc
  if (-not $actual) { return $false }
  return [string]::Equals($actual, $expected, [System.StringComparison]::OrdinalIgnoreCase)
}

function Quote-Arg([string]$a) {
  if ($null -eq $a) { return '""' }
  if ($a.Length -eq 0) { return '""' }
  if ($a -notmatch '[\s"]') { return $a }
  $sb = New-Object System.Text.StringBuilder
  [void]$sb.Append('"')
  $backslashes = 0
  foreach ($ch in $a.ToCharArray()) {
    if ($ch -eq '\') { $backslashes++; continue }
    if ($ch -eq '"') {
      [void]$sb.Append(('\' * ($backslashes * 2 + 1)))
      [void]$sb.Append('"')
      $backslashes = 0
      continue
    }
    if ($backslashes -gt 0) { [void]$sb.Append(('\' * $backslashes)); $backslashes = 0 }
    [void]$sb.Append($ch)
  }
  if ($backslashes -gt 0) { [void]$sb.Append(('\' * ($backslashes * 2))) }
  [void]$sb.Append('"')
  return $sb.ToString()
}

# Hide any console inherited from a non-wscript launch. Through wscript this is
# a no-op (there is no visible console).
try {
  $sig = '[DllImport("kernel32.dll")] public static extern IntPtr GetConsoleWindow();'
  $sig += '[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);'
  $k = Add-Type -MemberDefinition $sig -Name DshHideConsoleV2 -Namespace DshRestart -PassThru -ErrorAction Stop
  $hwnd = $k::GetConsoleWindow()
  if ($hwnd -ne [IntPtr]::Zero) { $null = $k::ShowWindow($hwnd, 0); Write-OcrLog 'own console window hidden' }
} catch { }

function Run-Main {
  $targetPid = 0
  try { $targetPid = [int]$cfg.pid } catch { Fail 'bad-config' "invalid pid" }
  $expectedExe = ''
  try { $expectedExe = [System.IO.Path]::GetFullPath([string]$cfg.exe) } catch { Fail 'bad-config' "invalid exe path" }

  Write-OcrResult 'running' "restart script started pid=$targetPid"
  Write-OcrLog ("begin: mode={0} pid={1} request={2}" -f $cfg.mode, $targetPid, $script:RequestId)
  $delay = 0
  try { $delay = [int]$cfg.delayMs } catch { }
  if ($delay -gt 0) { Start-Sleep -Milliseconds $delay }

  # 1. Identity: alive AND the executable path matches the recorded target.
  $proc = Get-Process -Id $targetPid -ErrorAction SilentlyContinue
  if (-not $proc) { Fail 'target-not-found' "pid $targetPid is not running; nothing was killed" }
  $actualExe = Get-ExePath $proc
  if (-not $actualExe) { Fail 'identity-unknown' "cannot read executable path for pid $targetPid; refusing to kill" }
  if (-not [string]::Equals($actualExe, $expectedExe, [System.StringComparison]::OrdinalIgnoreCase)) {
    Fail 'identity-mismatch' ("pid {0} is {1}, expected {2}; refusing to kill" -f $targetPid, $actualExe, $expectedExe)
  }
  Write-OcrLog ("identity ok: pid={0} exe={1}" -f $targetPid, $actualExe)

  # 2. Bounded graceful attempt. Many Electron apps ignore WM_CLOSE and stay
  # in the tray; record what actually happened instead of assuming success.
  $graceful = $false
  try {
    $sent = $proc.CloseMainWindow()
    Write-OcrLog ("graceful close requested: CloseMainWindow={0}" -f $sent)
    if ($sent) {
      for ($i = 0; $i -lt 10; $i++) {
        if (-not (Get-Process -Id $targetPid -ErrorAction SilentlyContinue)) { $graceful = $true; break }
        Start-Sleep -Milliseconds 500
      }
    }
  } catch {
    Write-OcrLog ("graceful close failed: {0}" -f $_.Exception.Message)
  }
  if ($graceful) {
    Write-OcrLog ("old instance exited gracefully after {0}s" -f ([Math]::Round(($i + 1) * 0.5, 1)))
  } else {
    # 3. Force stop, but only after re-checking the same identity.
    $proc2 = Get-Process -Id $targetPid -ErrorAction SilentlyContinue
    if ($proc2) {
      if (-not (Test-SameExe $proc2 $expectedExe)) {
        Fail 'identity-changed' "pid $targetPid changed executable before termination; aborting"
      }
      Write-OcrLog 'still alive after graceful window; terminating verified process tree'
      & taskkill.exe /PID $targetPid /T /F 2>&1 | Out-Null
      Write-OcrLog ("taskkill exit={0}" -f $LASTEXITCODE)
      for ($j = 0; $j -lt 24; $j++) {
        if (-not (Get-Process -Id $targetPid -ErrorAction SilentlyContinue)) { break }
        Start-Sleep -Milliseconds 500
      }
    } else {
      $graceful = $true
    }
  }

  if (Get-Process -Id $targetPid -ErrorAction SilentlyContinue) {
    Fail 'target-survived' "pid $targetPid survived termination"
  }

  if ($cfg.expectName) {
    Start-Sleep -Milliseconds 300
    $left = @(Get-Process -Name ([string]$cfg.expectName) -ErrorAction SilentlyContinue)
    if ($left.Count -gt 0) {
      Fail 'old-processes-remain' ("{0} process(es) named {1} still alive" -f $left.Count, $cfg.expectName)
    }
  }

  Start-Sleep -Milliseconds 700

  # 4. Relaunch detached through ShellExecute (no inherited console).
  $newProc = $null
  try {
    $startParams = @{
      FilePath = [string]$cfg.exe
      WorkingDirectory = [string]$cfg.workdir
      PassThru = $true
    }
    if ($cfg.args) {
      $parts = @()
      foreach ($a in $cfg.args) { $parts += (Quote-Arg ([string]$a)) }
      if ($parts.Count -gt 0) { $startParams.ArgumentList = ($parts -join ' ') }
    }
    $newProc = Start-Process @startParams
    if ($newProc) { Write-OcrLog ("relaunch issued: {0} pid={1}" -f $cfg.exe, $newProc.Id) }
    else { Write-OcrLog ("relaunch issued: {0}" -f $cfg.exe) }
  } catch {
    Fail 'relaunch-failed' ("Start-Process failed: {0}" -f $_.Exception.Message)
  }

  # 5. Short post-check: the new process should still be alive.
  Start-Sleep -Milliseconds 2500
  $newAlive = $false
  if ($newProc) {
    $check = Get-Process -Id $newProc.Id -ErrorAction SilentlyContinue
    if ($check -and (-not $check.HasExited)) { $newAlive = $true }
  }
  if ($cfg.expectName) {
    $n = @(Get-Process -Name ([string]$cfg.expectName) -ErrorAction SilentlyContinue).Count
    Write-OcrLog ("post-check: {0} process(es) named {1}" -f $n, $cfg.expectName)
    if ($n -gt 0) { $newAlive = $true }
  } else {
    Write-OcrLog ("post-check: relaunched pid {0} alive={1}" -f $(if ($newProc) { $newProc.Id } else { 'none' }), $newAlive)
  }
  if (-not $newAlive) { Fail 'postcheck-failed' "relaunched process is not running after 2.5s" }

  DropTask
  Write-OcrLog 'done: new instance is running'
  Write-OcrResult 'done' "new instance is running"
  exit 0
}

try {
  Run-Main
} catch {
  Fail 'exception' ("unexpected: {0}" -f $_.Exception.Message)
}
