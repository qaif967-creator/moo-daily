# Moo Daily

本地优先的日记 + 待办 + 日历应用。React 18 + Tiptap + Tauri 2，一套核心代码复用桌面端与移动端。

## 功能

- **自由排版编辑器**：字号/字体/颜色/高亮/粗斜体/对齐/标题/引用/分割线，支持 Markdown 快捷键
- **图片自由插放**：任意位置插入、拖拽调序、拖拽缩放、左右中对齐、双击全屏、图片备注
- **每日待办**：独立清单 + 内嵌复选框，未完成事项自动顺延
- **日历备忘**：自由翻月、点击任意日期写日记或加待办
- **时间轴**：全部历史 + 关键词搜索 + 按心情/标签筛选
- **天气 / 心情 / 自定义标签**

## 开发

```bash
npm install
npm run dev      # 浏览器调试
npm run build    # 生产构建
npm run tauri    # 桌面端开发（需 Rust 环境）
```

## 打包

推送到 `main` 分支，`.github/workflows/release.yml` 会在 GitHub Actions 的 Windows runner 上自动编译，同时在 Windows 和 Ubuntu runner 上自动编译，产出 Windows `.exe` 安装包和 Android `.apk` 并上传为 Artifact。

## 数据存储

浏览器端用 IndexedDB，桌面端用 SQLite，统一走 `src/lib/storage.ts` 的 Storage Adapter 层。
图片单独存放在 `images/{diary_uuid}/{img_uuid}.ext`，正文只保存相对路径，不存 Base64。
