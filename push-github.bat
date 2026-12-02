@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"

echo ==================================================
echo   Trai Tim Cua But - Dong bo tu dong len GitHub
echo ==================================================
echo.

where git >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Khong tim thay Git. Vui long cai dat Git for Windows truoc.
    goto :end_error
)

set "CRED_HELPER="
for /f "delims=" %%H in ('git config credential.helper 2^>nul') do set "CRED_HELPER=%%H"
if "!CRED_HELPER!"=="" (
    git config --local credential.helper manager
)
git config --local credential.useHttpPath true

git remote get-url origin >nul 2>&1
if errorlevel 1 (
    echo [HUONG DAN] Repo nay chua ket noi voi GitHub.
    echo Hay tao repo moi tren GitHub, copy URL ^(vi du: https://github.com/ten/repo.git^)
    echo roi dan vao ben duoi va nhan Enter:
    echo.
    set /p "REPO_URL=Dan URL repo GitHub: "
    set "REPO_URL=!REPO_URL:"=!"
    set "REPO_URL=!REPO_URL: =!"
    if "!REPO_URL!"=="" (
        echo [ERROR] Ban chua nhap URL repo GitHub.
        goto :end_error
    )
    git remote add origin "!REPO_URL!"
    if errorlevel 1 (
        echo [ERROR] Khong the them remote origin: !REPO_URL!
        goto :end_error
    )
    echo [OK] Da ket noi origin: !REPO_URL!
    echo.
)

set "CURRENT_BRANCH="
for /f "delims=" %%B in ('git branch --show-current 2^>nul') do set "CURRENT_BRANCH=%%B"
if not "!CURRENT_BRANCH!"=="main" (
    git checkout main >nul 2>&1
    if errorlevel 1 (
        echo [ERROR] Khong the chuyen sang nhanh main. Nhanh hien tai: !CURRENT_BRANCH!
        goto :end_error
    )
)

if not exist ".gitignore" (
    echo [ERROR] Khong tim thay file .gitignore. Dung thao tac de tranh day nham file sach.
    goto :end_error
)
git check-ignore -q book/ >nul 2>&1
if errorlevel 1 (
    echo [ERROR] .gitignore khong chan book/. Dung thao tac de bao ve file sach.
    goto :end_error
)
git check-ignore -q __check__.pdf >nul 2>&1
if errorlevel 1 (
    echo [ERROR] .gitignore khong chan *.pdf. Dung thao tac de bao ve file PDF.
    goto :end_error
)
git check-ignore -q __check__.epub >nul 2>&1
if errorlevel 1 (
    echo [ERROR] .gitignore khong chan *.epub. Dung thao tac de bao ve file EPUB.
    goto :end_error
)

git add -A
if errorlevel 1 (
    echo [ERROR] Loi khi chay git add -A.
    goto :end_error
)

git diff --cached --quiet
if errorlevel 1 (
    set "SYNC_TIME="
    for /f "delims=" %%T in ('powershell -NoProfile -Command "Get-Date -Format 'yyyy-MM-dd HH:mm'" 2^>nul') do set "SYNC_TIME=%%T"
    if "!SYNC_TIME!"=="" set "SYNC_TIME=auto"
    git commit -m "chore: sync knowledge map !SYNC_TIME!"
    if errorlevel 1 (
        echo [ERROR] Khong the tao commit moi.
        goto :end_error
    )
    echo [OK] Da tao commit moi: chore: sync knowledge map !SYNC_TIME!
) else (
    echo [INFO] Working tree da sach, bo qua buoc commit va tien hanh push...
)

set "PUSH_LOG=%TEMP%\push_github_out_%RANDOM%.txt"
echo.
echo [INFO] Dang day code len GitHub ^(nhanh main^)...
git push -u origin main >"!PUSH_LOG!" 2>&1
if errorlevel 1 (
    type "!PUSH_LOG!"
    findstr /i /c:"unrelated histories" /c:"fetch first" /c:"non-fast-forward" "!PUSH_LOG!" >nul 2>&1
    if not errorlevel 1 (
        echo.
        echo [INFO] Phat hien repo GitHub co san lich su ^(vi du README.md^). Dang thu gop tu dong...
        git pull origin main --allow-unrelated-histories --no-edit
        if not errorlevel 1 (
            git push -u origin main >"!PUSH_LOG!" 2>&1
            if not errorlevel 1 (
                type "!PUSH_LOG!"
                del "!PUSH_LOG!" >nul 2>&1
                goto :push_success
            )
            type "!PUSH_LOG!"
        )
    )
    del "!PUSH_LOG!" >nul 2>&1
    goto :push_failed
)
type "!PUSH_LOG!"
del "!PUSH_LOG!" >nul 2>&1
goto :push_success

:push_failed
echo.
echo [ERROR] Day code len GitHub that bai.
set "CURRENT_ORIGIN="
for /f "delims=" %%U in ('git remote get-url origin 2^>nul') do set "CURRENT_ORIGIN=%%U"
if not "!CURRENT_ORIGIN!"=="" (
    echo [INFO] Dang xoa thong tin dang nhap da luu cho repo nay de lan sau chon lai tai khoan GitHub...
    (
        echo url=!CURRENT_ORIGIN!
        echo.
    ) | git credential reject >nul 2>&1
)
echo [GOI Y] Hay kiem tra lai quyen truy cap repo hoac chon dung tai khoan GitHub o lan chay tiep theo.
goto :end_error

:push_success
echo.
echo [OK] Da day code len GitHub thanh cong!
echo [INFO] Cloudflare Pages se tu dong cap nhat trang web sau khoang 15-30 giay.
echo.
pause
exit /b 0

:end_error
echo.
pause
exit /b 1
