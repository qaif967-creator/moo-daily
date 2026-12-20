# Moo-Alt 本地 Agent 组装与打包指南

本压缩包已包含核心底层代码（React 18 + Tiptap + Tauri 2.x + 苹果极简/液态玻璃风格）。

## 1. 快速初始化（如尚未初始化 Tauri 2.x）
1. 在项目根目录执行：
   ```bash
   npm install
   ```
2. 如需补全 Tauri 2.x Rust 后端脚手架，执行：
   ```bash
   npm run tauri init
   ```
   并在 `src-tauri/Cargo.toml` 中添加依赖：
   - `tauri-plugin-sql = { version = "2", features = ["sqlite"] }`
   - `tauri-plugin-fs = "2"`
   在 `src-tauri/src/lib.rs` 中注册插件：
   ```rust
   .plugin(tauri_plugin_sql::Builder::default().build())
   .plugin(tauri_plugin_fs::init())
   ```
3. 保留压缩包内的 `src-tauri/capabilities/default.json` 权限配置（不要覆盖）。

## 2. 本地浏览器调试
```bash
npm run dev
```
- 纯浏览器环境下会自动降级使用 `IndexedDB` 存储，可直接测试自由排版、图片拖拽缩放、全屏预览与待办持久化。

## 3. 打包 Windows .exe
```bash
npm run tauri build
```
