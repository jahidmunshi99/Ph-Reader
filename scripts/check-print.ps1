<#
.SYNOPSIS
  Opens a document on Windows, prints it with the keyboard, and checks that the print window opens.
.DESCRIPTION
  The browser tests cannot see the print window of the web view. Nothing is printed. Used in CI.
.PARAMETER App
  Path of ph-reader.exe.
.PARAMETER Document
  A PDF file.
.PARAMETER Picture
  Where to save a picture of the screen at the end.
#>
param([Parameter(Mandatory)][string]$App, [Parameter(Mandatory)][string]$Document, [Parameter(Mandatory)][string]$Picture)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Windows.Forms, System.Drawing
Add-Type -Namespace Native -Name Window -MemberDefinition @'
[DllImport("user32.dll")] public static extern bool SetForegroundWindow(System.IntPtr window);
'@

# Names of everything with which one can do something in the windows of the app.
function Get-Controls {
  $isEnabled = New-Object System.Windows.Automation.PropertyCondition ([System.Windows.Automation.AutomationElement]::IsKeyboardFocusableProperty), $true
  $found = [System.Windows.Automation.AutomationElement]::FromHandle($process.MainWindowHandle).FindAll('Descendants', $isEnabled)
  foreach ($control in $found) { "$($control.Current.ControlType.ProgrammaticName -replace 'ControlType.'): $($control.Current.Name)" }
}

function Wait-Control([string]$Pattern) {
  for ($i = 0; $i -lt 30; $i++) {
    if (@(Get-Controls) -match $Pattern) { return }
    Start-Sleep 1
  }
  "Seen instead of '$Pattern':"; Get-Controls
  throw "'$Pattern' did not appear"
}

$process = Start-Process $App -ArgumentList "`"$Document`"" -PassThru
try {
  for ($i = 0; $i -lt 60 -and -not $process.MainWindowTitle; $i++) { Start-Sleep -Milliseconds 500; $process.Refresh() }
  $null = [Native.Window]::SetForegroundWindow($process.MainWindowHandle)
  Wait-Control '^Button: Print'
  [System.Windows.Forms.SendKeys]::SendWait('^p')
  Wait-Control '^Button: Print \d+ page'
  $before = @(Get-Controls)
  [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
  Wait-Control '^(ComboBox|Button|Edit|Spinner|RadioButton): (Printer|Copies|Layout|More settings|Destination)'
  'The print window has:'; Get-Controls | Where-Object { $_ -notin $before }
} finally {
  $area = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $bitmap = New-Object System.Drawing.Bitmap $area.Width, $area.Height
  [System.Drawing.Graphics]::FromImage($bitmap).CopyFromScreen($area.Location, [System.Drawing.Point]::Empty, $area.Size)
  $null = New-Item -ItemType Directory -Force (Split-Path $Picture)
  $bitmap.Save([IO.Path]::GetFullPath($Picture, $PWD.Path))
  taskkill /F /T /PID $process.Id | Out-Null
}
