$ErrorActionPreference = 'Stop'
# Ứng dụng chỉ dùng MySQL (MySQL Workbench), nên bản demo chạy giống run-mysql.ps1.
& (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) 'run-mysql.ps1')
