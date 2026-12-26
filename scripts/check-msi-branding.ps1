$ErrorActionPreference = 'Stop'

$packages = @(Get-ChildItem -Path 'release/*.msi' -File)
if ($packages.Count -ne 1) {
    throw "Expected one MSI, found $($packages.Count)."
}

$installer = New-Object -ComObject WindowsInstaller.Installer
$database = $installer.OpenDatabase($packages[0].FullName, 0)

function Get-MsiProperty([string]$Name) {
    $view = $database.OpenView("SELECT ``Value`` FROM ``Property`` WHERE ``Property`` = '$Name'")
    $view.Execute()
    $record = $view.Fetch()
    if ($null -eq $record) { return $null }
    return $record.StringData(1)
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
$view.Execute()
$found = $false
while ($null -ne ($record = $view.Fetch())) {
    if ($record.StringData(1) -eq $icon) { $found = $true }
}
if (-not $found) { throw 'The MSI app icon is not embedded.' }
Write-Host 'MSI branding verified.'
