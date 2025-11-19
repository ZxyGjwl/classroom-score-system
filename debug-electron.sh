#!/bin/bash

# 调试Electron应用启动问题的辅助脚本

echo "🔍 Electron应用调试助手"
echo "========================"
echo ""

# 检查Node.js版本
echo "📦 Node.js版本:"
node --version
echo ""

# 检查npm版本
echo "📦 npm版本:"
npm --version
echo ""

# 检查是否安装了依赖
if [ ! -d "node_modules" ]; then
    echo "⚠️  未找到node_modules目录"
    echo "正在安装依赖..."
    npm install
    echo ""
fi

# 检查dist目录是否存在（用于生产模式）
if [ ! -d "dist" ]; then
    echo "⚠️  未找到dist目录"
    echo "如果要测试打包后的应用，请先运行: npm run build"
    echo ""
fi

# 检查关键文件
echo "📋 检查关键文件:"
files=(
    "electron/main.js"
    "electron/preload.js"
    "electron/logger.js"
    "package.json"
    "vite.config.ts"
)

for file in "${files[@]}"; do
    if [ -f "$file" ]; then
        echo "  ✅ $file"
    else
        echo "  ❌ $file (缺失)"
    fi
done
echo ""

# 显示启动选项
echo "🚀 启动选项:"
echo "  1. 开发模式启动 (带详细日志)"
echo "  2. 查看最近的日志"
echo "  3. 清理缓存和日志重新启动"
echo ""
echo -n "请选择 (1-3): "
read choice

case $choice in
    1)
        echo ""
        echo "🚀 启动开发模式..."
        echo "================================"
        echo "💡 提示: 请仔细查看控制台输出的emoji标记"
        echo "   🚀 = 启动阶段"
        echo "   ✅ = 成功"
        echo "   ⚠️  = 警告"
        echo "   ❌ = 错误"
        echo "   🪟 = 窗口操作"
        echo "   📄/🌐 = 加载文件"
        echo "================================"
        echo ""
        npm run electron:dev
        ;;
    2)
        echo ""
        echo "📜 查找日志文件..."
        LOG_DIR="$HOME/Library/Application Support/classroom-score-system/logs"
        if [ -d "$LOG_DIR" ]; then
            echo "日志目录: $LOG_DIR"
            echo ""
            latest_log=$(ls -t "$LOG_DIR"/*.log 2>/dev/null | head -1)
            if [ -n "$latest_log" ]; then
                echo "最新日志文件: $latest_log"
                echo "================================"
                tail -50 "$latest_log"
            else
                echo "未找到日志文件"
            fi
        else
            echo "日志目录不存在: $LOG_DIR"
        fi
        ;;
    3)
        echo ""
        echo "🧹 清理缓存和日志..."
        LOG_DIR="$HOME/Library/Application Support/classroom-score-system"
        if [ -d "$LOG_DIR" ]; then
            echo "删除: $LOG_DIR"
            rm -rf "$LOG_DIR"
        fi
        echo "✅ 清理完成"
        echo ""
        echo "🚀 重新启动应用..."
        npm run electron:dev
        ;;
    *)
        echo "无效选择"
        exit 1
        ;;
esac

