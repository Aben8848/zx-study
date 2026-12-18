@echo off
chcp 65001 >nul
title 正贤学习平台 · 网页版服务
cd /d "%~dp0"

set PORT=7788
set STUDY_USER_DATA=%~dp0data
set STUDY_RESOURCES=%~dp0resources
set STUDY_WEB_ROOT=%~dp0dist-web

echo ============================================================
echo   正贤学习平台 网页版
echo   启动后请不要关闭本窗口；关闭窗口即停止服务。
echo ============================================================
echo.

node "%~dp0out-web\server.cjs"

echo.
echo 服务已停止。按任意键关闭窗口。
pause >nul
