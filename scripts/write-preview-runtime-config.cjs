/**
 * 将 runtime-config 写入 dist 根目录，供本地 vite preview 复用开发服 API 代理。
 *
 * 用法：
 *   1. 终端 A: npm run dev          （5173，带 /api 代理）
 *   2. 终端 B: npm run preview:dev-api
 *
 * 仅写入 dist/，不会进入 public/，正式部署包默认不含此文件。
 */
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const distDir = path.join(root, 'dist')
const examplePath = path.join(root, 'runtime-config.example.json')
const outPath = path.join(distDir, 'runtime-config.json')

const baseURL = (process.env.PREVIEW_DEV_API_BASE || 'http://localhost:5173/api').replace(/\/$/, '')

if (!fs.existsSync(distDir)) {
  console.error('[preview-dev-api] 未找到 dist/，请先执行 npm run build')
  process.exit(1)
}

let payload = { baseURL }
if (fs.existsSync(examplePath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(examplePath, 'utf8'))
    if (parsed && typeof parsed.baseURL === 'string' && parsed.baseURL.trim()) {
      payload = { baseURL: parsed.baseURL.trim().replace(/\/$/, '') }
    }
  } catch (err) {
    console.warn('[preview-dev-api] 读取 runtime-config.example.json 失败，使用默认 baseURL', err)
  }
}

if (process.env.PREVIEW_DEV_API_BASE) {
  payload = { baseURL }
}

fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 4)}\n`, 'utf8')
console.info('[preview-dev-api] 已写入', outPath)
console.info('[preview-dev-api] baseURL =', payload.baseURL)
console.info('[preview-dev-api] 请保持 npm run dev（5173）运行，以便代理 API')
