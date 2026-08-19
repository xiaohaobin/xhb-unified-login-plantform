# 户用 + 工商储统一登录平台 — 项目说明

本文档描述本仓库的功能范围、技术架构、插件与代码组织，供开发与 AI 辅助编码快速对齐上下文。Cursor 规则见 [`.cursor/rules/`](.cursor/rules/)。

---

## 1. 项目定位与功能

面向 Growatt **户用（Residential）** 与 **工商储（Commercial / Shine Industry IoT）** 的统一 Web 入口，主要能力：

| 模块 | 功能要点 |
|------|----------|
| 登录 | 账号密码；手机/邮箱验证码；多账号选择；记住账号 |
| 注册 | 注册表单校验（用户名、密码、手机/邮箱等），成功后自动登录 |
| 找回密码 | 手机/邮箱 OTP → 选账号 → 重置密码 |
| 会话 | Access / Refresh Token、路由守卫、401 静默刷新 |
| 电站列表 | 户用 + 工商储双源分页、状态筛选、关键词、无限滚动 |
| 新建电站 | 类型弹窗，跳转户用 SSO / Server 或工商储同域入口 |
| 多语言 | 十余种语言包；语言 cookie / 用户扩展信息同步 |
| 区域 | `cn` / `global` 影响默认语言与部分跳转参数 |

演示/无后端：开发环境可开 `VITE_USE_MOCK=true` 走内置 Mock。

---

## 2. 技术架构

```
浏览器
  └─ Vue 3 SPA (Vite)
       ├─ Vue Router（登录守卫 + 懒加载页面）
       ├─ Pinia（auth / station）
       ├─ vue-i18n（locales/*.json）
       ├─ Element Plus（UI + Icons，按需自动导入）
       └─ Axios（http 实例）
            ├─ Bearer + content-language
            ├─ Shine code=401 → 刷新 Token 重试
            └─ 开发代理 /api → VITE_SHINE_API_TARGET
```

### 2.1 核心依赖

| 包 | 用途 |
|----|------|
| `vue` ^3.5 | 视图与 Composition API |
| `vue-router` ^4.6 | 路由与 `meta.requiresAuth` / `public` |
| `pinia` ^3 | 鉴权态、电站双源列表态 |
| `vue-i18n` ^11 | 多语言（`legacy: false`） |
| `axios` ^1.16 | HTTP 客户端 |
| `element-plus` ^2.14 | 表单、消息、弹窗等 UI |
| `@element-plus/icons-vue` | 图标 |
| `js-md5` | 登录等接口密码摘要 |

### 2.2 构建与开发插件

| 插件 / 工具 | 用途 |
|-------------|------|
| `vite` ^8 | 开发服务与生产打包 |
| `@vitejs/plugin-vue` | SFC 编译 |
| `unplugin-auto-import` + ElementPlusResolver | API / 组件相关自动导入 |
| `unplugin-vue-components` + ElementPlusResolver | 组件按需注册 |
| `vue-tsc` | 构建前类型检查 |
| `typescript` ~6 | 类型系统 |
| `scripts/i18n/fetch-glossary-locales.cjs` | 从翻译平台拉取词条（`prebuild` / `i18n:fetch`） |

路径别名：`@` → `src/`（见 `vite.config.ts`）。

开发代理：请求 `/api/*` 转发到 `VITE_SHINE_API_TARGET`，并去掉 `/api` 前缀。

### 2.3 环境变量（摘录）

详见 `.env.example` 与 `src/vite-env.d.ts`。

| 变量 | 说明 |
|------|------|
| `VITE_APP_REGION` | 登录页区域下拉默认值：`cn` \| `global` \| `australia` |
| `VITE_API_BASE` | API 前缀，默认 `/api` |
| `VITE_SHINE_API_TARGET` | 开发代理目标 Shine 服务 |
| `VITE_SERVER_ORIGIN` | Server 子系统基址（新建/总览等） |
| `VITE_RESIDENTIAL_SSO_ORIGIN` | 户用测试 SSO |
| `VITE_COMMERCIAL_JUMP_*` | 工商储 jump（全球/中国/澳洲） |
| `VITE_USE_MOCK` | 是否启用内置 Mock |
| `I18N_USE_SYSTEM` / `I18N_MIN_ENTRIES` | 词条拉取脚本（非 `VITE_`） |

---

## 3. 代码架构

### 3.1 目录结构

```
src/
├── api/           # HTTP 与业务接口（auth / station / plant / shine / refreshToken）
├── assets/        # 静态图（login、plantList 等）
├── components/    # 跨页组件（如 station/StationCard、AddStationTypeDialog）
├── composables/   # 通用组合式函数（无限滚动、语言）
├── i18n/          # i18n 实例、语言选项、Element Plus 语言包映射
├── locales/       # 各语言 JSON 词条
├── router/        # 路由表与 beforeEach 守卫
├── stores/        # Pinia：auth、station
├── types/         # 共享类型（如 StationCardDTO）
├── utils/         # token、校验、区域、错误文案、指标格式化等
├── views/         # 页面：login / register / stations
├── App.vue
├── main.ts
└── style.css
scripts/
└── i18n/          # 翻译平台拉取脚本与说明
.cursor/rules/     # Cursor Agent 项目规则
```

### 3.2 分层约定

```
views / components
    → composables（页面逻辑） / stores（跨页状态）
        → api/*（请求与 DTO 映射，含 Mock 分支）
            → http（Axios）+ shine（统一响应约定）
```

- **不要**在 Vue 文件里直接 `axios.create` 或裸调后端路径。
- Shine 统一响应：`{ code, message, data }`；成功用 `assertShineOk`，业务失败抛 `ApiBusinessError`。

### 3.3 路由

| 路径 | 名称 | 说明 |
|------|------|------|
| `/login` | login | 公开；已登录则跳转电站或 `redirect` |
| `/register` | register | 公开 |
| `/forgot` | — | 重定向到 login 并带 `panel=forgot` |
| `/stations` | stations | 需登录；会话恢复失败则回登录 |
| `/` 与其它 | — | 重定向到 `/stations` |

### 3.4 状态与鉴权

- **Token**：`localStorage` 键 `ulp_access_token` / `ulp_refresh_token` / `ulp_display_name`（`utils/token.ts`）。
- **auth store**：登录态、`userInfo` / `userExpand`、登录/注册/找回/登出、语言同步到用户扩展信息。`isAuthenticated` 依赖响应式 `hasAccessToken`，不要只用 `getToken()` 的 computed。
- **station store**：户用/工商储各自分页游标、加载/错误态、关键词与状态筛选、Tab 切换互斥。
- **http 拦截器**：自动 Bearer；识别 HTTP 401 或 body `code === 401`；单飞刷新 Token；失败清 token 并跳转 `/login?redirect=...`。公开接口使用 `skipAuth`。

### 3.5 页面组织示例

- **登录**：`LoginPage.vue` + `composables/useLogin.ts` + `components/*Panel.vue` + `styles/*.css`
- **注册**：`RegisterPage.vue` + `register.css`
- **电站**：`StationListPage.vue` + `StationCard` / `AddStationTypeDialog` + `station-list.css`

### 3.6 多语言

- 消息：`src/locales/*.json`，由 `i18n/index.ts` 的 `import.meta.glob` 加载。
- 平台 key：`模块__词条` → `模块.词条`（见 `scripts/i18n/README.md`）。
- 切换：`useLanguage` 写本地存储与 cookie，已登录调用 `auth.updateLanguage`。
- 请求：拦截器附加 `content-language`。

---

## 4. 常用脚本

| 命令 | 说明 |
|------|------|
| `npm run dev` | 开发服务（默认端口 5173，`/api` 代理） |
| `npm run i18n:fetch` | 拉取翻译平台词条 |
| `npm run build` | 默认生产包（`.env.production`，`prebuild` 会先 `i18n:fetch`） |
| `npm run build:global` | 全球生产包（`.env.production.global`） |
| `npm run build:china` | 中国生产包（`.env.production.china`） |
| `npm run build:australia` | 澳洲生产包（`.env.production.australia`） |
| `npm run preview` | 构建后本地预览（使用构建期 `VITE_API_BASE`，无网关时常 404） |
| `npm run preview:dev-api` | 构建后写入 `dist/runtime-config.json` 并 preview，API 走 `http://localhost:5173/api`（需另开 `npm run dev`） |

区域构建均走 `vite build --mode production.*`：`NODE_ENV` 仍为 production，仅加载的 `.env.[mode]` 不同。

### 4.1 本地 preview 复用开发 API（runtime-config）

生产包默认 `VITE_API_BASE=/unified`。若 `dist/runtime-config.json` 存在且含 `baseURL`，应用启动时会覆盖 Axios `baseURL`（见 `src/utils/runtimeConfig.ts`、`initHttpFromRuntimeConfig`）。

示例内容见仓库根目录 `runtime-config.example.json`：

```json
{ "baseURL": "http://localhost:5173/api" }
```

无该文件时保持构建期 baseURL，本地 preview 请求 `/unified/*` 通常 404（符合预期）。正式部署不要带指向 localhost 的 `runtime-config.json`。

---

## 5. 本地联调建议

1. `npm install` → `npm run dev`
2. 无后端：保持 `VITE_USE_MOCK=true`
3. 接真机：`VITE_USE_MOCK=false`，配置 `VITE_API_BASE` / `VITE_SHINE_API_TARGET` 及子系统跳转相关变量
4. 新增用户可见文案：走 i18n key；尽量同步翻译平台模块后再 `i18n:fetch`

---

## 6. Cursor 规则索引

| 规则文件 | 作用范围 |
|----------|----------|
| `project-overview.mdc` | 始终生效：项目定位与全局约定 |
| `vue-typescript.mdc` | `src/**/*.{vue,ts}` 组件与分层 |
| `api-http.mdc` | `src/api/**` HTTP / Shine / Mock |
| `i18n-locales.mdc` | i18n、locales、语言切换 |

更细的实现以源码为准；本文档随架构变更应同步更新。
