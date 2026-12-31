<#
.SYNOPSIS
  Lets an old test build update itself on Windows: it finds the new version, downloads it, checks its
  signature, and the installer replaces and starts it.
.DESCRIPTION
  The old build and the server come from scripts/try-update.js. Used in CI. Installs and removes PhReader.
.PARAMETER App
  Path of ph-reader.exe of the old test build.
.PARAMETER Folder
  The folder of `try-update.js prepare`.
.PARAMETER Installer
  The installer of the new version.
.PARAMETER Version
  The new version.
.PARAMETER Picture
  Where to save a picture of the screen at the end.
#>
param([Parameter(Mandatory)][string]$App, [Parameter(Mandatory)][string]$Folder, [Parameter(Mandatory)][string]$Installer, [Parameter(Mandatory)][string]$Version, [Parameter(Mandatory)][string]$Picture)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Windows.Forms, System.Drawing
Add-Type -Namespace Native -Name Window -MemberDefinition @'
[DllImport("user32.dll")] public static extern bool SetForegroundWindow(System.IntPtr window);
'@
$installed = "$env:LOCALAPPDATA\PhReader\ph-reader.exe"
$log = "$env:LOCALAPPDATA\io.github.jahidmunshi99.phreader\logs\ph-reader.log"

function Wait-For([string]$What, [int]$Seconds, [scriptblock]$Test) {
  for ($i = 0; $i -lt $Seconds; $i++) {
    $found = & $Test
    if ($found) { return $found }
    Start-Sleep 1
  }
  throw "Waited in vain for $What"
}

# Parts of the window can come and go meanwhile; those have no name any more.
function Find-Button([string]$Start) {
  $isButton = New-Object System.Windows.Automation.PropertyCondition ([System.Windows.Automation.AutomationElement]::ControlTypeProperty), ([System.Windows.Automation.ControlType]::Button)
  $found = [System.Windows.Automation.AutomationElement]::FromHandle($process.MainWindowHandle).FindAll('Descendants', $isButton)
  $found | Where-Object { "$($_.Current.Name)".StartsWith($Start) } | Select-Object -First 1
}

function Invoke-Button([string]$Start) {
  $button = Wait-For "the button '$Start'" 60 { Find-Button $Start }
  $button.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
}

# What the installer is doing, and what it says, when the new version does not come.
function Show-State {
  $ErrorActionPreference = 'Continue' # Windows can go away meanwhile.
  "Installed: $(Test-Path $installed)"
  Get-ChildItem (Split-Path $installed) -ErrorAction Ignore | Format-Table Name, Length, LastWriteTime | Out-String
  $all = Get-CimInstance Win32_Process
  $all | Where-Object { $_.Name -match 'phreader|ph-reader|setup|uninst|Un_|WerFault' } | ForEach-Object { "$($_.ProcessId) (of $($_.ParentProcessId)) $($_.CommandLine)" }
  $ids = @(Get-Process | Where-Object { $_.ProcessName -match 'phreader|ph-reader|setup|uninst|Un_|WerFault' } | ForEach-Object Id)
  $root = [System.Windows.Automation.AutomationElement]::RootElement
  foreach ($window in $root.FindAll('Children', [System.Windows.Automation.Condition]::TrueCondition)) {
    if ($window.Current.ProcessId -notin $ids) { continue }
    "Window: $($window.Current.Name)"
    foreach ($part in $window.FindAll('Descendants', [System.Windows.Automation.Condition]::TrueCondition)) { "  $($part.Current.Name)" }
  }
}

if (Test-Path $installed) { throw 'PhReader is installed already' }
$server = Start-Process node -ArgumentList 'scripts/try-update.js', 'serve', $Folder, $Installer -NoNewWindow -PassThru
# In a window of its own the console would be taken for the window of the app.
$process = Start-Process $App -NoNewWindow -PassThru
try {
  # One without that name can come first: it takes files from a second copy of the app.
  $null = Wait-For 'the window' 60 { $process.Refresh(); $process.MainWindowTitle -match 'PhReader$' }
  $null = Wait-For 'the interface' 60 { Find-Button 'Search commands' }
  $null = [Native.Window]::SetForegroundWindow($process.MainWindowHandle)
  [System.Windows.Forms.SendKeys]::SendWait('^k')
  Start-Sleep 2
  [System.Windows.Forms.SendKeys]::SendWait('check for updates')
  Start-Sleep 2
  [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
  Invoke-Button 'Download and install'
  Invoke-Button 'Restart and install'
  $null = Wait-For 'the end of the old version' 60 { $process.HasExited }
  $new = Wait-For 'the new version' 120 { Get-Process ph-reader -ErrorAction Ignore | Where-Object Path -eq $installed }
  $null = Wait-For 'its log' 60 { (Get-Content $log)[-1..-5] -match "Started version $([regex]::Escape($Version))$" }
  Start-Sleep 5
  "Version $Version runs from $($new.Path)"
} catch {
  Show-State
  throw
} finally {
  'The log:'; Get-Content $log -Tail 12
  $area = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $bitmap = New-Object System.Drawing.Bitmap $area.Width, $area.Height
  [System.Drawing.Graphics]::FromImage($bitmap).CopyFromScreen($area.Location, [System.Drawing.Point]::Empty, $area.Size)
  $bitmap.Save([IO.Path]::GetFullPath($Picture, $PWD.Path))
  Stop-Process $server -Force
  if (-not $process.HasExited) { taskkill /F /T /PID $process.Id | Out-Null }
  if ($new) { taskkill /F /T /PID $new.Id | Out-Null }
}
Start-Process "$env:LOCALAPPDATA\PhReader\uninstall.exe" -ArgumentList '/S' -Wait
