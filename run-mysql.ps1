$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

# Kết nối MySQL bằng tài khoản sportevent083 mà database/datn_sport_event_083.sql tạo sẵn (xem application.properties).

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
    java -jar (Join-Path $projectRoot 'target/DANTsportevent083-0.0.1-SNAPSHOT.jar') --server.port=8080
}
finally {
    Pop-Location
}
