[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$ProjectId,

    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$Region,

    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$Domain,

    [string]$Service = "quanti-fi-mcp-public",
    [string]$ArtifactRepository = "containers",
    [string]$AllowedOrigins = "",
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$NodeImage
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

$domainUri = $null
if (-not [Uri]::TryCreate("https://$Domain", [UriKind]::Absolute, [ref]$domainUri)) {
    throw "Domain must be a valid DNS hostname without scheme, path, or port."
}
if ($domainUri.Host -ne $Domain -or $domainUri.AbsolutePath -ne "/" -or $domainUri.Query.Length -gt 0 -or $domainUri.Fragment.Length -gt 0) {
    throw "Domain must be a hostname only; do not include scheme, path, query, or port."
}

if ($NodeImage -notmatch "^.+@sha256:[0-9a-fA-F]{64}$") {
    throw "NodeImage must use an immutable sha256 digest, for example node:24-alpine@sha256:<verified-digest>."
}

foreach ($executable in @("git", "docker", "gcloud")) {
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

$runtimeServiceAccountId = "quanti-fi-mcp-public-runtime"
$runtimeServiceAccount = "$runtimeServiceAccountId@$ProjectId.iam.gserviceaccount.com"
& gcloud iam service-accounts describe $runtimeServiceAccount --project $ProjectId --format="value(email)" *> $null
if ($LASTEXITCODE -ne 0) {
    Invoke-CheckedCommand "gcloud" @(
        "iam", "service-accounts", "create", $runtimeServiceAccountId,
        "--project=$ProjectId",
        "--display-name=QuantiFi MCP public runtime (no API roles)",
        "--quiet"
    )
}

Invoke-CheckedCommand "gcloud" @("services", "enable", "artifactregistry.googleapis.com", "iam.googleapis.com", "--project=$ProjectId", "--quiet")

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
MCP_ALLOWED_HOSTS=$Domain
MCP_ALLOWED_ORIGINS=$AllowedOrigins
MCP_CLIENT_IP_HEADER=x-quanti-fi-client-ip
MAX_REQUEST_BYTES=65536
REQUEST_TIMEOUT_MS=30000
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=1200
LOG_LEVEL=info
"@
[System.IO.File]::WriteAllText(
    $environmentFile,
    $environmentText,
    [System.Text.UTF8Encoding]::new($false)
)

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
        "--service-account=$runtimeServiceAccount",
        "--env-vars-file=$environmentFile",
        "--startup-probe=httpGet.path=/readyz,httpGet.port=8080,timeoutSeconds=1,periodSeconds=5,failureThreshold=12",
        "--liveness-probe=httpGet.path=/healthz,httpGet.port=8080,initialDelaySeconds=10,timeoutSeconds=1,periodSeconds=10,failureThreshold=3",
        "--ingress=internal-and-cloud-load-balancing",
        "--no-default-url",
        "--allow-unauthenticated",
        "--quiet"
    )

    Write-Host "Deployed public-service image: $imageUri"
    Write-Host "Cloud Run service: $Service"
    Write-Host "Configured hostname: $Domain"
    Write-Host "Cloud Run ingress is restricted to internal and Cloud Load Balancing traffic."
    Write-Host "Unauthenticated invocation is enabled only for the protected ingress path."
    Write-Host "Runtime identity has no application API roles assigned by this script: $runtimeServiceAccount"
    Write-Host "Next: apply deploy/public-cloud-run Terraform, configure DNS, wait for TLS, and run the public smoke test."
}
finally {
    if (Test-Path $environmentFile) {
        Remove-Item $environmentFile -Force
    }
}
