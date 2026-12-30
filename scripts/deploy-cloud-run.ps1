[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$ProjectId,

    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$Region,

    [string]$Service = "quanti-fi-mcp-staging",
    [string]$ArtifactRepository = "containers",
    [string]$AllowedOrigins = "",
    [string]$NodeImage = "node:24-alpine",
    [switch]$SkipSmokeTest
)

$ErrorActionPreference = "Stop"

function Invoke-CheckedCommand {
    param(
        [Parameter(Mandatory = $true)][string]$Executable,
        [Parameter(Mandatory = $true)][string[]]$Arguments
    )

    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$Executable failed with exit code $LASTEXITCODE."
    }
}

foreach ($executable in @("git", "docker", "gcloud", "node")) {
    if (-not (Get-Command $executable -ErrorAction SilentlyContinue)) {
        throw "Required executable '$executable' was not found on PATH."
    }
}

$commitSha = ((& git rev-parse --verify HEAD | Out-String).Trim())
if ($LASTEXITCODE -ne 0 -or $commitSha.Length -lt 12) {
    throw "Unable to determine the current Git commit."
}

$workingTree = ((& git status --porcelain | Out-String).Trim())
if ($LASTEXITCODE -ne 0) {
    throw "Unable to inspect the Git working tree."
}
if ($workingTree.Length -gt 0) {
    throw "Deploy only from a clean, committed working tree. Commit or stash local changes first."
}

$activeAccount = ((& gcloud auth list --filter="status:ACTIVE" --format="value(account)" | Out-String).Trim())
if ($LASTEXITCODE -ne 0 -or $activeAccount.Length -eq 0) {
    throw "No active gcloud account is available. Run 'gcloud auth login' first."
}

$registryHost = "$Region-docker.pkg.dev"
$repositoryExists = $true
& gcloud artifacts repositories describe $ArtifactRepository --location $Region --project $ProjectId --format="value(name)" *> $null
if ($LASTEXITCODE -ne 0) {
    $repositoryExists = $false
}
if (-not $repositoryExists) {
    Invoke-CheckedCommand "gcloud" @(
        "artifacts", "repositories", "create", $ArtifactRepository,
        "--repository-format=docker",
        "--location=$Region",
        "--project=$ProjectId",
        "--description=QuantiFi MCP container images",
        "--quiet"
    )
}

Invoke-CheckedCommand "gcloud" @("auth", "configure-docker", $registryHost, "--quiet")

$imageTag = $commitSha.Substring(0, 12)
$imageUri = "$registryHost/$ProjectId/$ArtifactRepository/$($Service):$imageTag"

Invoke-CheckedCommand "docker" @(
    "build",
    "--platform", "linux/amd64",
    "--build-arg", "NODE_IMAGE=$NodeImage",
    "--tag", $imageUri,
    "."
)
Invoke-CheckedCommand "docker" @("push", $imageUri)

$environmentFile = [System.IO.Path]::GetTempFileName()
$environmentText = @"
NODE_ENV=production
HOST=0.0.0.0
MCP_TRANSPORT=http
MCP_ENDPOINT_PATH=/mcp
MCP_ALLOWED_HOSTS=bootstrap.invalid
MCP_ALLOWED_ORIGINS=$AllowedOrigins
MAX_REQUEST_BYTES=65536
REQUEST_TIMEOUT_MS=30000
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=120
LOG_LEVEL=info
"@
[System.IO.File]::WriteAllText(
    $environmentFile,
    $environmentText,
    [System.Text.UTF8Encoding]::new($false)
)

$previousSmokeUrl = $env:MCP_SMOKE_URL
$previousSmokeToken = $env:MCP_SMOKE_TOKEN

try {
    Invoke-CheckedCommand "gcloud" @(
        "run", "deploy", $Service,
        "--project=$ProjectId",
        "--region=$Region",
        "--platform=managed",
        "--image=$imageUri",
        "--port=8080",
        "--cpu=1",
        "--memory=1Gi",
        "--concurrency=4",
        "--timeout=60",
        "--min=0",
        "--max=5",
        "--execution-environment=gen2",
        "--env-vars-file=$environmentFile",
        "--startup-probe=httpGet.path=/readyz,httpGet.port=8080,timeoutSeconds=1,periodSeconds=5,failureThreshold=12",
        "--liveness-probe=httpGet.path=/healthz,httpGet.port=8080,initialDelaySeconds=10,timeoutSeconds=1,periodSeconds=10,failureThreshold=3",
        "--no-allow-unauthenticated",
        "--quiet"
    )

    $serviceUrl = ((& gcloud run services describe $Service --project $ProjectId --region $Region --format="value(status.url)" | Out-String).Trim())
    if ($LASTEXITCODE -ne 0 -or $serviceUrl.Length -eq 0) {
        throw "Unable to retrieve the deployed Cloud Run service URL."
    }

    $serviceHost = ([Uri]$serviceUrl).Host
    Invoke-CheckedCommand "gcloud" @(
        "run", "services", "update", $Service,
        "--project=$ProjectId",
        "--region=$Region",
        "--update-env-vars=MCP_ALLOWED_HOSTS=$serviceHost",
        "--quiet"
    )

    if (-not $SkipSmokeTest) {
        $identityToken = ((& gcloud auth print-identity-token "--audiences=$serviceUrl" | Out-String).Trim())
        if ($LASTEXITCODE -ne 0 -or $identityToken.Length -eq 0) {
            throw "Unable to obtain an identity token for the private staging service."
        }

        $env:MCP_SMOKE_URL = $serviceUrl
        $env:MCP_SMOKE_TOKEN = $identityToken
        Invoke-CheckedCommand "node" @("scripts/mcp-smoke-test.mjs")
    }

    Write-Host "Deployed image: $imageUri"
    Write-Host "Cloud Run service: $serviceUrl"
    Write-Host "Service remains IAM-authenticated; no public invoker binding was granted."
}
finally {
    if (Test-Path $environmentFile) {
        Remove-Item $environmentFile -Force
    }

    if ($null -eq $previousSmokeUrl) {
        Remove-Item Env:MCP_SMOKE_URL -ErrorAction SilentlyContinue
    }
    else {
        $env:MCP_SMOKE_URL = $previousSmokeUrl
    }

    if ($null -eq $previousSmokeToken) {
        Remove-Item Env:MCP_SMOKE_TOKEN -ErrorAction SilentlyContinue
    }
    else {
        $env:MCP_SMOKE_TOKEN = $previousSmokeToken
    }
}
