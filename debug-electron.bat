@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

echo 🔍 Electron应用调试助手
echo ========================
echo.

REM 检查Node.js版本
echo 📦 Node.js版本:
node --version
echo.

REM 检查npm版本
echo 📦 npm版本:
npm --version
echo.

REM 检查是否安装了依赖
if not exist "node_modules" (
    echo ⚠️  未找到node_modules目录
    echo 正在安装依赖...
    call npm install
    echo.
)

REM 检查dist目录是否存在
if not exist "dist" (
    echo ⚠️  未找到dist目录
    echo 如果要测试打包后的应用，请先运行: npm run build
    echo.
)

REM 检查关键文件
echo 📋 检查关键文件:
if exist "electron\main.js" (echo   ✅ electron\main.js) else (echo   ❌ electron\main.js ^(缺失^))
if exist "electron\preload.js" (echo   ✅ electron\preload.js) else (echo   ❌ electron\preload.js ^(缺失^))
if exist "electron\logger.js" (echo   ✅ electron\logger.js) else (echo   ❌ electron\logger.js ^(缺失^))
if exist "package.json" (echo   ✅ package.json) else (echo   ❌ package.json ^(缺失^))
if exist "vite.config.ts" (echo   ✅ vite.config.ts) else (echo   ❌ vite.config.ts ^(缺失^))
echo.

REM 显示启动选项
echo 🚀 启动选项:
echo   1. 开发模式启动 (带详细日志)
echo   2. 查看最近的日志
echo   3. 清理缓存和日志重新启动
echo.
set /p choice="请选择 (1-3): "

if "%choice%"=="1" (
    echo.
    echo 🚀 启动开发模式...
    echo ================================
    echo 💡 提示: 请仔细查看控制台输出的emoji标记
    echo    🚀 = 启动阶段
    echo    ✅ = 成功
    echo    ⚠️  = 警告
    echo    ❌ = 错误
    echo    🪟 = 窗口操作
    echo    📄/🌐 = 加载文件
    echo ================================
    echo.
    call npm run electron:dev
) else if "%choice%"=="2" (
    echo.
    echo 📜 查找日志文件...
    set "LOG_DIR=%APPDATA%\classroom-score-system\logs"
    if exist "!LOG_DIR!" (
        echo 日志目录: !LOG_DIR!
        echo.
        for /f "delims=" %%i in ('dir /b /o-d "!LOG_DIR!\*.log" 2^>nul') do (
            set "latest_log=!LOG_DIR!\%%i"
            goto :show_log
        )
        :show_log
        if defined latest_log (
            echo 最新日志文件: !latest_log!
            echo ================================
            powershell -Command "Get-Content '!latest_log!' -Tail 50"
        ) else (
            echo 未找到日志文件
        )
    ) else (
        echo 日志目录不存在: !LOG_DIR!
    )
    pause
) else if "%choice%"=="3" (
    echo.
    echo 🧹 清理缓存和日志...
    set "APP_DIR=%APPDATA%\classroom-score-system"
    if exist "!APP_DIR!" (
        echo 删除: !APP_DIR!
        rmdir /s /q "!APP_DIR!"
    )
    echo ✅ 清理完成
    echo.
    echo 🚀 重新启动应用...
    call npm run electron:dev
) else (
    echo 无效选择
    pause
    exit /b 1
)

endlocal

