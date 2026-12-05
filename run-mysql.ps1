$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

if (-not $env:DB_USERNAME) {
    $env:DB_USERNAME = Read-Host 'MySQL username (usually root)'
}
if ($null -eq $env:DB_PASSWORD) {
    $securePassword = Read-Host 'MySQL password (leave empty if none)' -AsSecureString
    $passwordPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    try {
        $env:DB_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPtr)
    }
    finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPtr)
    }
}
if (-not $env:DB_URL) {
    $env:DB_URL = 'jdbc:mysql://127.0.0.1:3306/datn_sport_event_083?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Ho_Chi_Minh&characterEncoding=UTF-8'
}

$seedAnswer = Read-Host 'Create demo accounts and sample rows if tables are empty? (y/N)'
if ($seedAnswer -match '^(y|yes)$') {
    $env:DEMO_SEED = 'true'
}
else {
    $env:DEMO_SEED = 'false'
}

Push-Location (Join-Path $projectRoot 'frontend')
try {
    if (-not (Test-Path (Join-Path (Get-Location) 'node_modules'))) {
        npm ci
        if ($LASTEXITCODE -ne 0) { throw 'Không cài được thư viện giao diện.' }
    }
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'Không dựng được giao diện.' }
}
finally {
    Pop-Location
}

Push-Location $projectRoot
try {
    & (Join-Path $projectRoot 'mvnw.cmd') -q -DskipTests package
    if ($LASTEXITCODE -ne 0) { throw 'Không đóng gói được ứng dụng.' }

    Write-Host 'SportEvent đang kết nối MySQL và chạy tại http://localhost:8080' -ForegroundColor Green
    Write-Host 'Trong MySQL Workbench, mở schema datn_sport_event_083 để xem cùng dữ liệu.' -ForegroundColor DarkGray
    Write-Host 'Nhấn Ctrl+C để dừng máy chủ.' -ForegroundColor DarkGray
    java -jar (Join-Path $projectRoot 'target/DANTsportevent083-0.0.1-SNAPSHOT.jar') --spring.profiles.active=mysql --server.port=8080
}
finally {
    Pop-Location
}
