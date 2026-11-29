# Renames this project's folder from ai-job-search to Navira, and moves along what is kept by the folder's path.
# Started by rename-to-navira.cmd, from a copy in %TEMP%, so it doesn't hold the folder open while it renames it.
param([string]$Old)
$ErrorActionPreference = 'Stop'
$Old = (Resolve-Path -LiteralPath $Old).Path.TrimEnd('\')
$New = Join-Path (Split-Path $Old -Parent) 'Navira'

Write-Host ""
Write-Host "This renames the folder"
Write-Host "  $Old"
Write-Host "to"
Write-Host "  $New"
Write-Host ""
Write-Host "Close VS Code (and the Claude conversation in it) first."
Read-Host "Press Enter to go on"
if (Test-Path -LiteralPath $New) { Write-Host "A folder named Navira is already there. Nothing was changed."; Read-Host "Press Enter to close"; exit 1 }

# Navira's server, if it still runs from this folder: the window of start-web.cmd and everything it started.
Get-CimInstance Win32_Process -Filter "Name='cmd.exe'" |
  Where-Object { $_.CommandLine -and $_.CommandLine -like "*$Old\start-web.cmd*" } |
  ForEach-Object { Write-Host "Stopping Navira's server..."; taskkill /PID $_.ProcessId /T /F | Out-Null }
Start-Sleep -Seconds 2

# The folder, tried again until nothing holds it open.
while ($true) {
  try { Rename-Item -LiteralPath $Old -NewName 'Navira'; break }
  catch {
    Write-Host ""
    Write-Host "Something still has the folder open: VS Code, a terminal window, or a file from it."
    Read-Host "Close it and press Enter to try again"
  }
}
Write-Host "Folder renamed."

# Claude keeps each project's memory and conversations under a name made from the folder's path.
$projects = Join-Path $env:USERPROFILE '.claude\projects'
$from = Join-Path $projects ($Old -replace '[^A-Za-z0-9]', '-')
$to = Join-Path $projects ($New -replace '[^A-Za-z0-9]', '-')
if ((Test-Path -LiteralPath $from) -and -not (Test-Path -LiteralPath $to)) {
  Rename-Item -LiteralPath $from -NewName (Split-Path $to -Leaf)
  Write-Host "Claude's memory for the project moved along."
}

# The board tools under user\mockups name the folder by its full path.
$utf8 = New-Object System.Text.UTF8Encoding $false
Get-ChildItem -LiteralPath (Join-Path $New 'user\mockups') -Recurse -File -Include *.ts, *.tsx, *.py, *.mjs, *.js, *.md -ErrorAction SilentlyContinue |
  Where-Object { $_.FullName -notmatch '\\node_modules\\' } |
  ForEach-Object {
    $text = [IO.File]::ReadAllText($_.FullName)
    $next = $text.Replace('bismillah\\ai-job-search', 'bismillah\\Navira').Replace('bismillah\ai-job-search', 'bismillah\Navira').Replace('bismillah/ai-job-search', 'bismillah/Navira')
    if ($next -ne $text) { [IO.File]::WriteAllText($_.FullName, $next, $utf8) }
  }

# The repo's address on GitHub, once it is renamed there (the old one keeps working until then, and after).
Push-Location -LiteralPath $New
$ErrorActionPreference = 'Continue'
git ls-remote https://github.com/seanfourman/Navira.git HEAD *> $null
if ($LASTEXITCODE -eq 0) {
  git remote set-url origin https://github.com/seanfourman/Navira.git
  Write-Host "Git now uses the repo's new address on GitHub."
} else {
  Write-Host "The repo on GitHub isn't renamed yet; git keeps the old address, which GitHub forwards."
}
Pop-Location

Remove-Item -LiteralPath (Join-Path $New 'rename-to-navira.cmd'), (Join-Path $New 'rename-to-navira.ps1') -ErrorAction SilentlyContinue

# Navira again, from its new folder, and VS Code on it.
Start-Process -FilePath (Join-Path $New 'start-web.cmd') -WorkingDirectory $New
$code = (Get-Command code -ErrorAction SilentlyContinue).Source
if ($code) { Start-Process -FilePath $code -ArgumentList ('"' + $New + '"') -WindowStyle Hidden }
Write-Host ""
Write-Host "Done."
Read-Host "Press Enter to close"
