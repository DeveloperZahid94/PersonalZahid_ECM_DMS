<#
  Prepares the server for the shop, once. Run it from the project folder:

      powershell -ExecutionPolicy Bypass -File deploy\Setup-Server.ps1

  It asks a few questions, signs in to your server (you type the server password), sets everything
  up there, and puts the one secret GitHub needs on your clipboard. Safe to run again.
#>
param(
    [string]$Domain,
    [string]$Shop,
    [string]$Server,
    [string]$User,
    [string]$SshPort,
    [string]$Name = 'crimson',
    [switch]$NoSsl
)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)

function Ask($value, $question, $default) {
    if ($value) { return $value }
    $answer = Read-Host "$question [$default]"
    if ($answer) { $answer.Trim() } else { $default }
}
function Stop-Here($why) { Write-Host "`nStopped: $why" -ForegroundColor Red; exit 1 }

foreach ($tool in 'ssh', 'scp', 'ssh-keygen') {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { Stop-Here "$tool is missing. In Windows: Settings > System > Optional features > OpenSSH Client." }
}

# Answers from last time are the defaults.
$conf = 'deploy\server.conf'
$last = @{ SERVER = '45.195.159.144'; SSH_PORT = '22'; SSH_USER = 'root'; DOMAIN = 'shop.arn-me.com'; SHOP = 'Crimson N Nuts' }
if (Test-Path $conf) { Get-Content $conf | ForEach-Object { if ($_ -match '^([A-Z_]+)="?([^"]*)"?$') { $last[$Matches[1]] = $Matches[2] } } }

Write-Host "Press Enter to accept the answer in [brackets].`n"
$Domain  = (Ask $Domain  'Address of the shop, without https://' $last.DOMAIN).ToLower() -replace '^https?://', '' -replace '/.*$', ''
$Shop    = Ask $Shop    'Name of the shop' $last.SHOP
$Server  = Ask $Server  'Server IP address' $last.SERVER
$User    = Ask $User    'Server user name' $last.SSH_USER
$SshPort = Ask $SshPort 'SSH port' $last.SSH_PORT

if ($Domain -notmatch '^[a-z0-9.-]+\.[a-z]{2,}$') { Stop-Here "'$Domain' is not a domain name." }
if ($Server -notmatch '^[A-Za-z0-9.-]+$' -or $User -notmatch '^[a-z_][a-z0-9_-]*$' -or $SshPort -notmatch '^\d+$') { Stop-Here 'the server address, user or port is not valid.' }
if ($Name -notmatch '^[a-z][a-z0-9]{2,20}$') { Stop-Here 'Name must be 3-21 small letters or digits.' }
if ($Shop -notmatch '^[\w .&''-]+$') { Stop-Here 'please use only letters, digits, spaces and . & - '' in the shop name.' }

if (-not $NoSsl) {
    $points = @(Resolve-DnsName $Domain -Type A -ErrorAction SilentlyContinue | Where-Object { $_.Type -eq 'A' } | ForEach-Object { $_.IPAddress })
    if ($points -notcontains $Server) {
        Write-Host "`n$Domain does not point to $Server yet. Add this DNS record where you manage the domain:" -ForegroundColor Yellow
        Write-Host "    Type: A    Name: $($Domain.Split('.')[0])    Value: $Server"
        Write-Host 'The shop can be set up now, but HTTPS needs this record. Run this again once it works.'
        if ((Read-Host 'Continue anyway? (y/N)') -ne 'y') { exit 1 }
    }
}

# The pipeline's own key. On the server it can only install a release, nothing else.
$key = Join-Path $HOME ".ssh\$Name-deploy"
if (-not (Test-Path $key)) {
    New-Item -ItemType Directory -Force (Split-Path $key) | Out-Null
    cmd /c "ssh-keygen -q -t ed25519 -N `"`" -C $Name-deploy -f `"$key`""
    if ($LASTEXITCODE) { Stop-Here 'could not make a key.' }
}
$public = (Get-Content "$key.pub" -Raw).Trim()

Write-Host "`nCopying the setup files. Type the server password when asked (nothing shows while typing)." -ForegroundColor Cyan
scp -q -P $SshPort -r deploy\server "${User}@${Server}:$Name-setup"
if ($LASTEXITCODE) { Stop-Here 'could not sign in to the server.' }

Write-Host "`nSetting up the server. Type the password once more." -ForegroundColor Cyan
$sudo = if ($User -eq 'root') { '' } else { 'sudo ' }
$quoted = $Shop.Replace("'", "'\''")
$ssl = if ($NoSsl) { ' --no-ssl' } else { '' }
$remote = "sed -i 's/\r`$//' $Name-setup/*.sh && ${sudo}bash $Name-setup/setup.sh --name $Name --domain $Domain --shop '$quoted' --key '$public'$ssl; r=`$?; rm -rf $Name-setup; exit `$r"
ssh -t -p $SshPort "${User}@${Server}" $remote
$result = $LASTEXITCODE
if ($result -ne 0 -and $result -ne 3) { Stop-Here 'the server setup did not finish. The message above says why.' }

# The pipeline only talks to a server with this fingerprint: the one just signed in to.
$entry = if ($SshPort -eq '22') { $Server } else { "[$Server]:$SshPort" }
$known = @(ssh-keygen -F $entry | Where-Object { $_ -and $_ -notmatch '^#' } | ForEach-Object { $_ -replace '^\S+', $entry })
if (-not $known) { Stop-Here "the fingerprint of $Server was not found." }
$utf8 = New-Object Text.UTF8Encoding $false
[IO.File]::WriteAllText("$PWD\deploy\known_hosts", ($known -join "`n") + "`n", $utf8)
[IO.File]::WriteAllText("$PWD\$conf", @"
# Where the pipeline installs the shop. Written by Setup-Server.ps1. Nothing here is secret.
NAME="$Name"
DOMAIN="$Domain"
SERVER="$Server"
SSH_PORT="$SshPort"
SSH_USER="$User"
SHOP="$Shop"

"@.Replace("`r", ''), $utf8)

Get-Content $key -Raw | Set-Clipboard
$repo = (git remote get-url origin) -replace '\.git$', '' -replace '^git@github\.com:', 'https://github.com/' -replace '//[^@/]*@', '//'
Write-Host "`nThe server is ready. Two things are left:" -ForegroundColor Green
Write-Host "  1. A GitHub page opens now. Name: DEPLOY_KEY   Secret: press Ctrl+V   then 'Add secret'."
Write-Host '  2. Commit and push to main. GitHub builds the shop and installs it (about 5 minutes).'
if ($result -eq 3) { Write-Host "`nHTTPS is still missing: when $Domain points to the server, run this script again." -ForegroundColor Yellow }
Start-Process "$repo/settings/secrets/actions/new"
