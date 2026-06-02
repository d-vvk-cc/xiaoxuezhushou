#!/bin/bash
# 一键推送到 GitHub
# 使用方式：bash push-to-github.sh https://github.com/你的用户名/仓库名.git

REMOTE_URL=$1

if [ -z "$REMOTE_URL" ]; then
  echo "❌ 请提供 GitHub 仓库地址"
  echo "用法：bash push-to-github.sh https://github.com/你的用户名/仓库名.git"
  exit 1
fi

echo "▸ 初始化 Git 仓库..."
git init

echo "▸ 添加所有文件..."
git add .

echo "▸ 第一次提交..."
git commit -m "feat: 小学课程AI辅助学习小程序 - 初始提交"

echo "▸ 设置主分支为 main..."
git branch -M main

echo "▸ 添加远程仓库..."
git remote add origin "$REMOTE_URL"

echo "▸ 推送到 GitHub..."
git push -u origin main

echo ""
echo "✅ 上传完成！访问：${REMOTE_URL%.git}"
