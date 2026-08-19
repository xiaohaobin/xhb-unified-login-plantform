import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { initHttpFromRuntimeConfig } from './api/http'
import { router } from './router'
import { i18n } from './i18n'
import './style.css'

async function bootstrap() {
  // 须在任意 API 请求前完成，以便 preview 可通过 runtime-config.json 覆盖 baseURL
  await initHttpFromRuntimeConfig()

  const app = createApp(App)
  app.use(createPinia())
  app.use(router)
  app.use(i18n)
  app.mount('#app')
}

void bootstrap()
