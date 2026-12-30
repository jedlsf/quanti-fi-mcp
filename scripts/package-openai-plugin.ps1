[CmdletBinding()]
param(
    [string]$OutputDirectory = "dist/openai-plugin",
    [string]$ArchivePath = "dist/quanti-fi-openai-plugin.zip"
)

$ErrorActionPreference = "Stop"
$repositoryRoot = Split-Path -Parent $PSScriptRoot
Push-Location $repositoryRoot

try {
    $outputPath = [System.IO.Path]::GetFullPath($OutputDirectory)
    $archiveFullPath = [System.IO.Path]::GetFullPath($ArchivePath)
    $distPath = [System.IO.Path]::GetFullPath((Join-Path $repositoryRoot "dist"))

    if (-not $outputPath.StartsWith($distPath, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw "OutputDirectory must be inside the repository dist directory."
    }
    if (-not $archiveFullPath.StartsWith($distPath, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw "ArchivePath must be inside the repository dist directory."
    }

    & node "scripts/prepare-openai-plugin.mjs" $outputPath
    if ($LASTEXITCODE -ne 0) {
        throw "OpenAI plugin package preparation failed."
    }

    $archiveParent = Split-Path -Parent $archiveFullPath
    if (-not (Test-Path $archiveParent)) {
        New-Item -ItemType Directory -Path $archiveParent -Force | Out-Null
    }
    if (Test-Path $archiveFullPath) {
        Remove-Item $archiveFullPath -Force
    }

    Compress-Archive -Path (Join-Path $outputPath "*") -DestinationPath $archiveFullPath -CompressionLevel Optimal
    Write-Host "Created plugin archive: $archiveFullPath"
    Write-Host "Inspect the ZIP contents and all public URLs before uploading it."
}
finally {
    Pop-Location
}
