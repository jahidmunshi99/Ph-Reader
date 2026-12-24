<#
.SYNOPSIS
  Installs PhReader, checks the icon that Windows shows on PDF files, and uninstalls it again.
.DESCRIPTION
  Windows protects the user's choice of the app for .pdf from scripts. So a file ending of our own
  is given to PhReader, in the ways Windows knows, and a copy of the document gets that ending.
  Used in CI.
.PARAMETER Installer
  Path of the setup program.
.PARAMETER OldInstaller
  The setup program of version 0.1.0, which was called "Ph Reader". It is installed first, to see
  that the new one takes its place and keeps the data.
.PARAMETER Document
  A PDF file.
.PARAMETER Picture
  Where to save a picture of the icon as Windows draws it.
#>
param([Parameter(Mandatory)][string]$Installer, [Parameter(Mandatory)][string]$OldInstaller, [Parameter(Mandatory)][string]$Document, [Parameter(Mandatory)][string]$Picture)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -Namespace Native -Name Shell -MemberDefinition @'
[StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
public struct FileInfo {
  public System.IntPtr Icon; public int Index; public uint Attributes;
  [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string DisplayName;
  [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 80)] public string TypeName;
}
[DllImport("shell32.dll", CharSet = CharSet.Unicode)]
public static extern System.IntPtr SHGetFileInfo(string path, uint attributes, ref FileInfo info, uint size, uint flags);
[DllImport("shell32.dll")]
public static extern void SHChangeNotify(int what, uint flags, System.IntPtr first, System.IntPtr second);
[DllImport("shlwapi.dll", CharSet = CharSet.Unicode)]
public static extern int AssocQueryString(uint flags, uint what, string extension, string extra, System.Text.StringBuilder result, ref uint size);
'@

$classes = 'HKCU:\Software\Classes'
$ending = '.ph-reader-check'
$entries = 'PhReader.pdf', 'Applications\ph-reader.exe'
$auto = 'pdf_auto_file' # Windows 10 makes it when someone picks ph-reader.exe by hand.

# The icon that Windows has on record for the file ending.
function Get-IconPath {
  $size = [uint32]1024
  $text = New-Object System.Text.StringBuilder 1024
  $result = [Native.Shell]::AssocQueryString(0, 15, $ending, $null, $text, [ref]$size) # 15: ASSOCSTR_DEFAULTICON
  if ($result -ne 0) { throw "Windows knows no icon ($result)" }
  $text.ToString()
}

# What Windows draws on the document now. This process lives as long as the script, like Explorer, so
# an icon that Windows remembers wrongly shows here too.
function Test-Icon([string]$when) {
  $info = New-Object Native.Shell+FileInfo
  $null = [Native.Shell]::SHGetFileInfo($path, 0, [ref]$info, [Runtime.InteropServices.Marshal]::SizeOf($info), 0x100) # SHGFI_ICON, 32 px
  if ($info.Icon -eq [IntPtr]::Zero) { throw "Windows drew no icon $when" }
  $drawn = [System.Drawing.Icon]::FromHandle($info.Icon).ToBitmap()
  $drawn.Save([IO.Path]::GetFullPath($Picture, $PWD.Path))
  # The outline of the page is red, a third of the way down on its left side.
  $left = 0..($drawn.Width / 4) | ForEach-Object { $drawn.GetPixel($_, $drawn.Height / 3) }
  if (-not ($left | Where-Object { $_.A -gt 200 -and $_.R -gt 220 -and $_.G -lt 90 -and $_.B -lt 90 })) { throw "Windows drew another icon $when" }
  "The icon is right $when"
}

$null = New-Item -ItemType Directory -Force (Split-Path $Picture)
$path = "$env:TEMP\document$ending"
Copy-Item $Document $path

$apps = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall'
$oldFolder = "$env:LOCALAPPDATA\Ph Reader"
$data = "$env:APPDATA\io.github.jahidmunshi99.phreader\ph-reader.db"
Start-Process $OldInstaller -ArgumentList '/S' -Wait
if (-not (Test-Path "$oldFolder\ph-reader.exe")) { throw 'The old version was not installed' }
if (-not (Test-Path "$apps\Ph Reader")) { throw 'Windows does not list the old version' }
if (-not (Test-Path $data)) { throw 'There is no data to keep' }
$before = (Get-FileHash $data).Hash
$null = New-Item "$classes\$ending"
Set-Item "$classes\$ending" 'PhReader.pdf'
[Native.Shell]::SHChangeNotify(0x08000000, 0x1000, [IntPtr]::Zero, [IntPtr]::Zero)
Test-Icon 'with the old version'
$null = New-Item "$classes\$auto\shell\open\command" -Force
Set-Item "$classes\$auto\shell\open\command" "`"$oldFolder\ph-reader.exe`" `"%1`""

Start-Process $Installer -ArgumentList '/S' -Wait
Test-Icon 'after the new version took its place'
if (Test-Path $oldFolder) { throw "The folder of the old version is still there, with: $((Get-ChildItem $oldFolder -Recurse).Name -join ', ')" }
if (Test-Path "$apps\Ph Reader") { throw 'Windows still lists the old version' }
if (-not (Test-Path "$apps\PhReader")) { throw 'Windows does not list the new version' }
$menu = [Environment]::GetFolderPath('Programs')
if (Get-ChildItem $menu, ([Environment]::GetFolderPath('Desktop')) -Recurse -Filter 'Ph Reader.lnk') { throw 'A shortcut of the old version is still there' }
if (-not (Get-ChildItem $menu -Recurse -Filter 'PhReader.lnk')) { throw 'Not in the Start menu' }
if ((Get-FileHash $data).Hash -ne $before) { throw 'The data was changed' }
$folder = "$env:LOCALAPPDATA\PhReader"
$icon = "$folder\pdf-file.ico"
if (-not (Test-Path $icon)) { throw "'$icon' was not installed" }
$helper = "$folder\ph-reader-helper.exe"
if (-not (Test-Path $helper)) { throw "'$helper' was not installed" }
if ((Get-Item "$classes\.pdf").GetValue('')) { throw 'The installer took over PDF files without asking' }
if ((Get-Item "$classes\.pdf\OpenWithProgids").GetValueNames() -notcontains 'PhReader.pdf') { throw 'Not in the "Open with" list' }

# A newer version removes the one before it by default. The choice of the app stays in Windows.
Start-Process "$folder\uninstall.exe" -ArgumentList '/S', "_?=$folder" -Wait
if (Test-Path $icon) { throw 'The icon is still there after uninstalling' }
$between = New-Object Native.Shell+FileInfo
$null = [Native.Shell]::SHGetFileInfo($path, 0, [ref]$between, [Runtime.InteropServices.Marshal]::SizeOf($between), 0x100) # An open folder draws it too.
Start-Process $Installer -ArgumentList '/S' -Wait
Test-Icon 'after removing and installing'
Start-Process $Installer -ArgumentList '/S' -Wait
Test-Icon 'after installing over it'

$opens = (Get-Item "$classes\$auto\shell\open\command").GetValue('')
if ($opens -ne "`"$folder\ph-reader.exe`" `"%1`"") { throw "A double-click would start $opens" }
foreach ($entry in $entries + $auto) {
  Set-Item "$classes\$ending" $entry
  [Native.Shell]::SHChangeNotify(0x08000000, 0x1000, [IntPtr]::Zero, [IntPtr]::Zero)
  $found = Get-IconPath
  "$entry shows $found"
  if ($found -ne $icon) { throw "Expected '$icon'" }
  Test-Icon "with $entry"
}

Remove-Item $path, "$classes\$ending"
Start-Process "$folder\uninstall.exe" -ArgumentList '/S', "_?=$folder" -Wait
foreach ($entry in $entries) { if (Test-Path "$classes\$entry") { throw "'$entry' is still there after uninstalling" } }
if ((Get-Item "$classes\.pdf\OpenWithProgids").GetValueNames() -contains 'PhReader.pdf') { throw 'Still in the "Open with" list' }
if (Test-Path "$classes\$auto\DefaultIcon") { throw "The icon of '$auto' is still set after uninstalling" }
Set-Item "$classes\$auto\shell\open\command" '"C:\Other\reader.exe" "%1"'
Start-Process $Installer -ArgumentList '/S' -Wait
if (Test-Path "$classes\$auto\DefaultIcon") { throw 'The installer changed the entry of another app' }
Start-Process "$folder\uninstall.exe" -ArgumentList '/S', "_?=$folder" -Wait
Remove-Item "$classes\$auto" -Recurse
if (Test-Path $icon) { throw 'The icon is still there after uninstalling' }
if (Test-Path $helper) { throw 'The helper program is still there after uninstalling' }
'Installed, shown and removed.'
