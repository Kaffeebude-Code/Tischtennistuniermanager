# Start the actual packaged app on a Windows runner, in a clean, writable folder.
$ErrorActionPreference = 'Stop'
$root = Join-Path ([System.IO.Path]::GetTempPath()) ("Turnier Test " + [guid]::NewGuid())
$folder = Join-Path $root 'Programm'
$zip = Join-Path $PSScriptRoot '../dist/Neujahrsturnier-Windows-Direkt.zip'
$proc = $null
try {
    Expand-Archive -LiteralPath $zip -DestinationPath $folder
    $data = Join-Path $folder 'Turnierdaten'
    if (!(Test-Path $data -PathType Container) -or (Get-ChildItem -LiteralPath $data -Force)) {
        throw 'Das Paket muss mit einem leeren Ordner Turnierdaten ausgeliefert werden.'
    }
    $exe = Join-Path $folder 'Neujahrsturnier.exe'
    if (Test-Path (Join-Path $folder 'Neujahrsturnier-Windows.exe')) {
        throw 'Unerwarteter Selbstentpacker im Direktstart-Paket.'
    }
    Get-FileHash -LiteralPath $exe -Algorithm SHA256 | Format-List
    # Compare identical files across ZIP containers with different timestamps.
    [string[]]$names = Get-ChildItem -LiteralPath $folder -File -Recurse | ForEach-Object {
        [IO.Path]::GetRelativePath($folder, $_.FullName).Replace('\', '/')
    }
    [Array]::Sort($names, [StringComparer]::Ordinal)
    $entries = foreach ($name in $names) {
        $hash = (Get-FileHash -LiteralPath (Join-Path $folder $name) -Algorithm SHA256).Hash.ToLowerInvariant()
        "$name=$hash`n"
    }
    $bytes = [Text.Encoding]::UTF8.GetBytes(($entries -join ''))
    Write-Host "SHA256 ($($names.Length) Dateien): $([Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes)))"
    $profileDir = Join-Path $root 'Profil'
    $proc = Start-Process -FilePath $exe -WorkingDirectory $folder -ArgumentList ('--user-data-dir="' + $profileDir + '"') -PassThru
    $deadline = (Get-Date).AddSeconds(60)
    do {
        Start-Sleep -Milliseconds 500
        $proc.Refresh()
        if ($proc.HasExited) { throw "Programm vorzeitig beendet mit Code $($proc.ExitCode)" }
        if ($proc.MainWindowTitle -like '*Neujahrsturnier*Tischtennis*') { break }
    } while ((Get-Date) -lt $deadline)
    if ($proc.MainWindowTitle -notlike '*Neujahrsturnier*Tischtennis*') {
        throw "Hauptfenster nicht geladen. Fenstertitel: $($proc.MainWindowTitle)"
    }
    foreach ($sub in 'Archiv', 'Ergebnisse') {
        if (!(Test-Path (Join-Path $data $sub) -PathType Container)) { throw "Datenordner fehlt: $sub" }
    }
    Write-Host "Start erfolgreich: $($proc.MainWindowTitle), Archiv und Ergebnisse angelegt."
    if (!$proc.CloseMainWindow() -or !$proc.WaitForExit(15000) -or $proc.ExitCode -ne 0) {
        throw 'Programm wurde nicht sauber beendet.'
    }
} finally {
    if ($null -ne $proc -and !$proc.HasExited) { $proc.Kill($true); $proc.WaitForExit() }
    if (Test-Path $root) { Remove-Item -Recurse -Force -LiteralPath $root -ErrorAction SilentlyContinue }
}
