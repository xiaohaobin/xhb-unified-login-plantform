import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/** production / production.global / production.china / production.australia */
function isProductionMode(mode: string): boolean {
  return mode === 'production' || mode.startsWith('production.')
}

// https://vite.dev/config/
export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const shineTarget = env.VITE_SHINE_API_TARGET || 'http://20.6.1.221:30090'
  const prodLike = isProductionMode(mode)

  if (command === 'build') {
    const envFile = mode === 'production' ? '.env.production' : `.env.${mode}`
    console.info(
      `[vite] build mode=${mode} (${prodLike ? 'production-like' : mode}) ← ${envFile}`,
    )
    console.info(
      `[vite] VITE_APP_REGION=${env.VITE_APP_REGION ?? ''} VITE_API_BASE=${env.VITE_API_BASE ?? ''}`,
    )
  }

  return {
    // vite build 时 NODE_ENV 恒为 production；自定义 mode 仅用于选择 .env.[mode]
    plugins: [
      vue(),
      AutoImport({
        resolvers: [ElementPlusResolver()],
      }),
      Components({
        resolvers: [ElementPlusResolver()],
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
    server: {
      port: 5173,
      // 允许 npm run preview（如 4173）跨域调用本机 /api 代理
      cors: {
        origin: true,
        credentials: true,
      },
      proxy: {
        '/api': {
          target: shineTarget,
          changeOrigin: true,
          rewrite: (p) => p.replace(/^\/api/, ''),
        },
      },
    },
    preview: {
      port: 4173,
    },
  }
})
