$ErrorActionPreference = 'Stop'

$packages = @(Get-ChildItem -Path 'release/*.msi' -File)
if ($packages.Count -ne 1) {
    throw "Expected one MSI, found $($packages.Count)."
}

$installer = New-Object -ComObject WindowsInstaller.Installer
$database = $installer.OpenDatabase($packages[0].FullName, 0)

function Get-MsiProperty([string]$Name) {
    $view = $database.OpenView("SELECT ``Value`` FROM ``Property`` WHERE ``Property`` = '$Name'")
    [void]$view.Execute()
    $record = $view.Fetch()
    $value = if ($null -ne $record) { [string]$record.StringData(1) } else { $null }
    [void]$view.Close()
    return $value
}

if ((Get-MsiProperty 'ProductName') -ne 'Chat UI') {
    throw 'The MSI product name is missing or incorrect.'
}
if ((Get-MsiProperty 'Manufacturer') -ne 'Elkana Maina') {
    throw 'The MSI manufacturer is missing or incorrect.'
}
$icon = Get-MsiProperty 'ARPPRODUCTICON'
if ([string]::IsNullOrWhiteSpace($icon)) {
    throw 'The MSI does not reference an app icon.'
}
$view = $database.OpenView('SELECT `Name` FROM `Icon`')
[void]$view.Execute()
$iconNames = @()
while ($null -ne ($record = $view.Fetch())) {
    $iconNames += [string]$record.StringData(1)
}
[void]$view.Close()
if ($iconNames -notcontains $icon) {
    throw "MSI icon reference '$icon' was not found in the Icon table. Entries: $($iconNames -join ', ')"
}
Write-Host 'MSI branding verified.'
