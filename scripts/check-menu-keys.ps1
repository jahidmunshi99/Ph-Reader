<#
.SYNOPSIS
  Starts the app on Windows and checks that Alt and the arrow keys reach its menu bar.
.DESCRIPTION
  The browser tests cannot see this: Windows and the web view may take Alt for themselves. The keys
  are sent as a real keyboard sends them, and Windows is asked which part has the focus. Used in CI.
.PARAMETER App
  Path of ph-reader.exe.
.PARAMETER Picture
  Where to save a picture of the screen at the end.
#>
param([Parameter(Mandatory)][string]$App, [Parameter(Mandatory)][string]$Picture)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Windows.Forms, System.Drawing
Add-Type -Namespace Native -Name Input -MemberDefinition @'
[DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, System.UIntPtr extra);
[DllImport("user32.dll")] public static extern void mouse_event(uint flags, int x, int y, uint data, System.UIntPtr extra);
[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
[DllImport("user32.dll")] public static extern bool SetForegroundWindow(System.IntPtr window);
'@
$Alt = 0x12; $Left = 0x25; $Right = 0x27; $Down = 0x28; $Escape = 0x1B

function Send-Key([byte]$Key, [switch]$Press, [switch]$Release) {
  # Arrow keys are "extended" keys (1); 2 lets a key go.
  $extended = if ($Key -in $Left, $Right, $Down) { 1 } else { 0 }
  if (-not $Release) { [Native.Input]::keybd_event($Key, 0, $extended, [UIntPtr]::Zero); Start-Sleep -Milliseconds 60 }
  if (-not $Press) { [Native.Input]::keybd_event($Key, 0, $extended -bor 2, [UIntPtr]::Zero); Start-Sleep -Milliseconds 400 }
}

$script:failed = 0
function Assert-Focus([string]$Step, [string]$Expected) {
  $name = [System.Windows.Automation.AutomationElement]::FocusedElement.Current.Name
  $isRight = $name -like "$Expected*"
  if (-not $isRight) { $script:failed++ }
  "$(if ($isRight) { 'ok    ' } else { 'FAILED' }) ${Step}: focus is on '$name', expected '$Expected'"
}

$process = Start-Process $App -PassThru
try {
  # One without that name can come first: it takes files from a second copy of the app.
  for ($i = 0; $i -lt 60 -and $process.MainWindowTitle -notmatch 'PhReader$'; $i++) { Start-Sleep -Milliseconds 500; $process.Refresh() }
  Start-Sleep 5
  $null = [Native.Input]::SetForegroundWindow($process.MainWindowHandle)
  $window = [System.Windows.Automation.AutomationElement]::FromHandle($process.MainWindowHandle).Current.BoundingRectangle
  # A click on the empty part of Home, as a user does before using the keyboard.
  $null = [Native.Input]::SetCursorPos([int]($window.X + $window.Width / 2), [int]($window.Y + $window.Height - 60))
  [Native.Input]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); [Native.Input]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero)
  Start-Sleep 1

  Send-Key $Alt; Assert-Focus 'Alt' 'File'
  Send-Key $Right; Assert-Focus 'Right' 'Edit'
  Send-Key $Down; Assert-Focus 'Down' 'Undo'
  Send-Key $Escape; Send-Key $Left; Assert-Focus 'Escape, Left' 'File'
  Send-Key $Escape
  Send-Key $Alt -Press; Send-Key $Right; Assert-Focus 'Alt held, Right' 'File'
  Send-Key $Right; Send-Key $Alt -Release; Assert-Focus 'Right, Alt let go' 'Edit'
} finally {
  $area = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $bitmap = New-Object System.Drawing.Bitmap $area.Width, $area.Height
  [System.Drawing.Graphics]::FromImage($bitmap).CopyFromScreen($area.Location, [System.Drawing.Point]::Empty, $area.Size)
  $null = New-Item -ItemType Directory -Force (Split-Path $Picture)
  $bitmap.Save([IO.Path]::GetFullPath($Picture, $PWD.Path))
  taskkill /F /T /PID $process.Id | Out-Null
}
# A helper of Windows that is ending already cannot be stopped, which is no fault. PhReader must be gone.
if (-not $process.WaitForExit(10000)) { throw 'PhReader did not end' }
$global:LASTEXITCODE = 0
if ($script:failed) { throw "$($script:failed) steps failed" }
