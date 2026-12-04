param([string]$Dir, [string]$Pick = "")
# Opens the renders folder in Windows Explorer and brings it to the front.
#  - an Explorer window already showing the folder is REUSED (no pile of windows); a picked file is selected INSIDE that window
#  - a new window is opened only when none exists; we then WAIT (polling, up to 6 s) until it really exists instead of guessing 800 ms
#  - the window is raised with the ALT-tap trick (a hidden background process may not take the foreground otherwise)
#  - one hard time limit, errors go to <Dir>\reveal.log (it used to fail silently = 'button stuck')
$ErrorActionPreference = "Stop"
$log = Join-Path $Dir "reveal.log"
$sw = [Diagnostics.Stopwatch]::StartNew()
try {
  Add-Type @"
using System; using System.Runtime.InteropServices;
public class SilkyWin {
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern void keybd_event(byte b, byte s, uint f, UIntPtr e);
}
"@
  $sh = New-Object -ComObject Shell.Application
  $want = $Dir.TrimEnd('\')
  function Find-Win {
    $found = $null
    try {
      foreach ($w in $sh.Windows()) {
        try { if ($w.LocationURL -and ([uri]$w.LocationURL).LocalPath.TrimEnd('\') -ieq $want) { $found = $w } } catch {}
      }
    } catch {}
    return $found
  }
  $w = Find-Win
  if (-not $w) {
    # no window for this folder yet: open one (with the file selected when asked), then wait until it shows up
    if ($Pick -and (Test-Path -LiteralPath $Pick)) { Start-Process explorer.exe -ArgumentList "/select,`"$Pick`"" }
    else { Start-Process explorer.exe -ArgumentList "`"$Dir`"" }
    for ($i = 0; $i -lt 30 -and -not $w; $i++) { Start-Sleep -Milliseconds 200; $w = Find-Win }
  } elseif ($Pick -and (Test-Path -LiteralPath $Pick)) {
    # window exists: select the file inside it (no second window)
    try {
      $doc = $w.Document
      $item = $doc.Folder.ParseName([IO.Path]::GetFileName($Pick))
      if ($item) { $doc.SelectItem($item, 0x1D) }
    } catch { Add-Content $log "$(Get-Date -Format s) select failed: $_" }
  }
  if ($w) {
    $h = [IntPtr]$w.HWND
    [SilkyWin]::keybd_event(0x12, 0, 0, [UIntPtr]::Zero)      # tap ALT: lets this process take the foreground
    [SilkyWin]::ShowWindow($h, 9) | Out-Null                  # restore if minimised
    [SilkyWin]::SetForegroundWindow($h) | Out-Null
    [SilkyWin]::keybd_event(0x12, 0, 2, [UIntPtr]::Zero)
  } else {
    Add-Content $log "$(Get-Date -Format s) window for '$Dir' did not appear within 6 s"
  }
} catch {
  try { Add-Content $log "$(Get-Date -Format s) reveal failed after $($sw.ElapsedMilliseconds) ms: $_" } catch {}
}
