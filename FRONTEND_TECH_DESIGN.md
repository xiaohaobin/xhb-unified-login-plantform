# 户用 + 工商储统一登录平台 —— 前端技术方案

> 版本：v1.0 ｜ 状态：草案 ｜ 适用代码库：`unified-login-plantform/`
> 依据：《户用+工商储统一登录平台》PRD（V1.1，2026-05-07，邓丽）
> 关联前代：`shine-unified-login-platform-mini/`（Vue2 老平台，作为能力对齐参考）

---

## 0. 文档导航

1. [需求拆解与边界](#1-需求拆解与边界)
2. [技术选型](#2-技术选型)
3. [目录结构](#3-目录结构)
4. [路由设计](#4-路由设计)
5. [状态管理](#5-状态管理)
6. [鉴权 / Token / 权限](#6-鉴权--token--权限)
6.5. [单点登录（SSO）方案](#65-单点登录sso方案)
7. [请求层](#7-请求层)
8. [UI 体系 / 主题 / 国际化](#8-ui-体系--主题--国际化)
9. [构建与部署](#9-构建与部署)
10. [质量保障](#10-质量保障)
11. [迁移路径与里程碑](#11-迁移路径与里程碑)
12. [风险与未决项](#12-风险与未决项)

---

## 1. 需求拆解与边界

### 1.1 业务核心

**一套账号，多类型电站。** 户用平台（server Web + ShinePhone APP）和工商储平台（grominder Web + APP）共用同一套账号体系、统一入口、聚合电站列表，但**底层两套数据库物理隔离**——前端的关键挑战是**"聚合视图 + 双源路由"**。

### 1.2 角色与场景

| 角色 | 入口 | 关键场景 |
|---|---|---|
| 新用户 | 统一登录页 → 注册 | 用户名规则（@/. 支持、Grt 开头禁用）、邮箱/短信验证 |
| 老用户（仅户用） | 统一登录页 → 自动判定 | 登录后**直跳 server 总览**（仅一种电站类型时） |
| 老用户（仅工商储） | 统一登录页 → 自动判定 | 登录后**直跳 grominder 总览** |
| 双类型用户 | 统一登录页 → 聚合列表 | 看到双源混合卡片、跨系统新建电站、跨系统免登跳转 |
| 已登录跨系统跳转用户 | 子系统退出 | 退到统一登录页（不是子系统自己的登录页） |

### 1.3 功能模块清单（前端视角）

| ID | 模块 | 说明 | 依赖 |
|---|---|---|---|
| F1 | 登录页 | 左品牌区 + 右表单（登录/注册/找回/语言切换） | F8 i18n、F6 鉴权 |
| F2 | 注册流程 | 用户名规则前端校验 + 失焦校验 + 异常文案 | i18n |
| F3 | 聚合电站列表 | 双源拉取、Tab/搜索/分页/无限滚动、容错降级 | F6、F7 请求 |
| F4 | 新建电站弹窗 | 类型选择 → 跳转对应子系统新建页 | F6 跨域跳转 |
| F5 | 跨系统跳转 | 全局 Token 透传、子系统免登（≤1.5s） | F6 |
| F6 | 鉴权层 | 登录 / 静默刷新 / 跨系统退出 / Token 失效 | — |
| F7 | 请求层 | 双 BaseURL（server / grominder）、错误统一处理 | F6 |
| F8 | 国际化 | 4 级优先级（cookie > 服务器环境 > 浏览器 > URL）+ 登录后同步用户表 | F6、F11 |
| F9 | 主题 / 视觉 | 与 server / grominder 既有 UI 兼容（无学习成本） | UI 库 |
| F10 | 错误 / 空态 | 局部容错（一边成功一边失败、筛选无结果、整页报错） | UI |
| F11 | 用户配置接口 | 语言写回数据库，跨设备同步 | F7 |

### 1.4 非功能性需求（来自 PRD §3.6）

- 数据接口响应 ≤ **1s**
- 子系统免登跳转 ≤ **1.5s**
- 页面首屏加载 ≤ **2s**
- 全球 / 中国双区域部署（按服务器环境拉对应区域数据库）

### 1.5 显式边界（**本平台前端不做什么**）

- 不重写 server / grominder 子系统的电站详情 / 用户中心 / 账号管理（PRD §3.4 明确"保持不变"）
- 不实现 APP 端（仅 Web 端）
- 不合并两个数据库（前端只做聚合视图层）

---

## 2. 技术选型

> 选型原则：**最少必要、对齐现状、双区域可部署、与既有 mini 项目同栈或更现代**。

| 维度 | 选型 | 版本（已锁） | 理由 | 被否决方案 |
|---|---|---|---|---|
| 框架 | **Vue 3** | 3.5.34 | 与 mini（Vue2）同生态，团队零学习成本；Composition API 利于复用 i18n/scroll/auth 等横切逻辑 | React（团队栈不匹配）｜继续 Vue2（Vue2 已 EOL 2023-12） |
| 语言 | **TypeScript** | 6.0 | PRD 字段多、状态机复杂（双源、Token 静默刷新），类型是事实文档；scaffold 已开 `noUnusedLocals/Parameters` 严格模式 | 纯 JS（PRD 字段一变难追） |
| 构建 | **Vite** | 8.0 | scaffold 已用；冷启动 < 1s 利于 PRD §3.6 dev 体验；Rollup 产物 tree-shake 干净 | Webpack（mini 在用，但启动慢） |
| 类型构建 | **vue-tsc** | 3.2 | `build` 脚本里 `vue-tsc -b && vite build`——构建即类型检查，CI 一道闸 | tsc + 单独 vue-tsc 拆步骤（漏检风险） |
| 路由 | **Vue Router** | 4.6 | Vue3 官方；history 模式 + 守卫足够 | 自研、Tanstack（小题大做） |
| 状态 | **Pinia** | 3.0 | Vue3 官方；按域拆 store（`auth`/`station`/`app`），TS 推导原生 | Vuex 4（已不推荐）｜Zustand（生态不匹配） |
| HTTP | **Axios** | 1.16 | 拦截器 = 静默刷新 + Token 注入 + 错误归一的最短路径 | fetch + 手写包装（重复造轮子） |
| i18n | **vue-i18n** | 11 | 与 mini 历史一致；支持运行时切换 + 异步 messages（小语种按需） | 自研（PRD §3.1 i18n 规则复杂，自研得不偿失） |
| UI 库 | **Element Plus** | ^2.8（拟） | 业务后台型；表单 / 弹窗 / 表格 / 无限滚动 / Tabs 全覆盖；on-demand import 体积可控；与 mini 的 Element-UI 视觉/API 同源，**对应 PRD"无学习成本"硬约束** | Naive UI（设计偏 SaaS）｜Ant Design Vue（生态偏中后台 React 习惯）｜全自研（违反"轻量化改造"原则） |
| CSS | **CSS Modules + CSS 变量** | 原生 | 主题切换走 `--brand-*` 变量；样式不污染 | Tailwind（团队风格未对齐）｜SCSS 嵌套（复杂度上来易失控） |
| 图标 | **`@element-plus/icons-vue`** + 业务 SVG sprite | — | 业务图（电站类型、状态）走 sprite，按需注入 | iconfont 远程（首屏阻塞） |
| 包管理 | **pnpm** | — | 与 mini 一致（mini 用 pnpm-lock）；workspace 友好 | npm（lockfile 体积大）｜yarn（无明显收益） |
| 代码风格 | **ESLint 9 flat + Prettier + Stylelint** | — | mini 已有完整配置可继承；规则跨项目对齐 | 仅 Prettier（漏 lint） |
| Git Hook | **simple-git-hooks + lint-staged** | — | 提交前自动 lint；比 husky 轻 | husky（依赖重） |
| 单测 | **Vitest** | — | 与 Vite 同生态、零配置；TS 原生 | Jest（需额外 esbuild/Babel 配置） |
| 组件文档 | **Histoire**（可选） | — | Vue3 原生；可视化沉淀 UI 组件 | Storybook（重，启动慢） |
| 错误监控 | **Sentry**（拟） | — | 与现有 Growatt 监控栈对齐（如已有） | 自研 window.onerror（信息维度不足） |
| Mock | **scaffold 内置 `VITE_USE_MOCK` 开关** + MSW（拟） | — | 已有内存 mock 利于无后端调；MSW 走 service worker 不污染代码 | json-server（多一个进程） |

---

## 3. 目录结构

> 已结合 scaffold 现状（路径别名 `@/*` 指向 `src/*`）。**新增项标 🆕，已存在标 ✅**。

```
unified-login-plantform/
├─ public/
├─ src/
│  ├─ App.vue                          ✅ 根组件（router-view + 全局 Toast）
│  ├─ main.ts                          ✅ 引导：i18n / pinia / router / 全局样式
│  ├─ style.css                        ✅ reset + CSS 变量根
│  ├─ vite-env.d.ts                    ✅ import.meta.env 类型补全
│  │
│  ├─ api/                             ✅ 后端契约层（**每个文件 = 一组接口**）
│  │   ├─ http.ts                      ✅ Axios 实例工厂 + 拦截器
│  │   ├─ auth.ts                      ✅ 登录 / 注册 / 静默刷新 / 退出
│  │   ├─ station.ts                   ✅ 双源电站拉取
│  │   ├─ user.ts                      🆕 用户配置（语言写回）
│  │   └─ types.ts                     🆕 DTO 类型（与后端字段一一对应）
│  │
│  ├─ assets/                          ✅ 图片 / SVG sprite 源
│  │   ├─ hero.png                     ✅ 登录页左侧主视觉
│  │   └─ icons/                       🆕 业务 SVG（电站类型、状态徽标）
│  │
│  ├─ components/                      ✅ 可复用 UI（**不含业务路由**）
│  │   ├─ common/                      🆕 通用：EmptyState / ErrorPanel / LangSwitcher
│  │   ├─ form/                        🆕 表单原子：UsernameField / PasswordField
│  │   └─ station/                     ✅
│  │       ├─ StationCard.vue          ✅
│  │       └─ AddStationTypeDialog.vue ✅
│  │
│  ├─ composables/                     ✅ 可复用逻辑（hooks）
│  │   ├─ useLanguage.ts               ✅ PRD §3.1 四级 i18n 优先级 + 写回
│  │   ├─ useInfiniteScroll.ts         ✅ PRD §3.2 无限滚动 + 错误重试
│  │   ├─ useDualSourceList.ts         🆕 双源列表的"成功一边/失败一边"状态机
│  │   └─ useCrossSystemRedirect.ts    🆕 携带 Token 跨域跳转 + ≤1.5s 计时上报
│  │
│  ├─ i18n/
│  │   └─ index.ts                     ✅ vue-i18n 实例 + 异步 loadLocaleMessages
│  │
│  ├─ locales/                         ✅ 文案
│  │   ├─ zh-CN.json                   ✅
│  │   └─ en.json                      ✅
│  │
│  ├─ router/
│  │   └─ index.ts                     ✅ 路由表 + 守卫（鉴权 + 单类型直跳）
│  │
│  ├─ stores/                          ✅ Pinia
│  │   ├─ auth.ts                      ✅ user / token / 静默刷新计时器
│  │   ├─ station.ts                   ✅ 户用列表 / 工商储列表 / 分页 / 筛选
│  │   └─ app.ts                       🆕 region / locale / theme 全局应用态
│  │
│  ├─ types/
│  │   ├─ station.ts                   ✅
│  │   ├─ user.ts                      🆕
│  │   └─ env.d.ts                     🆕 ImportMetaEnv 强类型
│  │
│  ├─ utils/                           ✅ 纯函数（无副作用）
│  │   ├─ token.ts                     ✅ 存取（localStorage + cookie 双写）
│  │   ├─ envLocale.ts                 ✅ 服务器/浏览器环境判定
│  │   ├─ usernameValidate.ts          ✅ PRD §3.1 用户名规则
│  │   ├─ regionRoute.ts               🆕 按 region 选择 API base
│  │   └─ time.ts                      🆕 时间格式化
│  │
│  └─ views/                           ✅ 路由级页面
│      ├─ login/
│      │   ├─ LoginPage.vue            ✅
│      │   ├─ RegisterPage.vue         🆕
│      │   └─ ForgotPasswordPage.vue   🆕
│      ├─ stations/
│      │   └─ StationListPage.vue      ✅
│      └─ error/                       🆕
│          ├─ NotFoundPage.vue
│          └─ ExpiredPage.vue
│
├─ mock/                               🆕 MSW handler（仅 dev）
├─ tests/                              🆕 vitest 单测
│   ├─ unit/
│   └─ setup.ts
├─ .env.example                        ✅（凭据相关变量必须 .example 模板化）
├─ index.html                          ✅
├─ vite.config.ts                      ✅
├─ tsconfig.json / tsconfig.app.json   ✅
└─ package.json                        ✅
```

**分层原则**：

- **api / utils / types 不能 import views/components/stores**（防环依赖）
- **components 不能 import stores**（保持纯 UI；状态通过 props/events 出入）
- **composables 是 view 与 store 的胶水**——复杂逻辑下沉到这里，view 只组合

---

## 4. 路由设计

```ts
// src/router/index.ts
const routes = [
  { path: '/', redirect: '/login' },
  { path: '/login',    name: 'Login',    component: () => import('@/views/login/LoginPage.vue'),    meta: { public: true } },
  { path: '/register', name: 'Register', component: () => import('@/views/login/RegisterPage.vue'), meta: { public: true } },
  { path: '/forgot',   name: 'Forgot',   component: () => import('@/views/login/ForgotPasswordPage.vue'), meta: { public: true } },
  { path: '/stations', name: 'Stations', component: () => import('@/views/stations/StationListPage.vue'), meta: { requiresAuth: true } },
  { path: '/expired',  name: 'Expired',  component: () => import('@/views/error/ExpiredPage.vue'),  meta: { public: true } },
  { path: '/:pathMatch(.*)*', name: 'NotFound', component: () => import('@/views/error/NotFoundPage.vue'), meta: { public: true } },
]
```

### 4.1 全局守卫（PRD §3.7 & §3.2.8）

```ts
router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (to.meta.public) return true
  if (!auth.token) return { name: 'Login', query: { redirect: to.fullPath } }

  // 关键：登录后只有一种电站类型时直跳子系统总览（PRD §3.2.8）
  if (to.name === 'Stations' && auth.singleSystemRedirect) {
    window.location.href = auth.singleSystemRedirect  // server / grominder 总览 URL
    return false
  }
  return true
})
```

**理由**：单类型用户走外跳而非站内路由，因为子系统是独立部署的应用（不同 origin / 不同框架版本），无法做内嵌 SPA 切换。外跳前在 `auth.store` 里持有 Token，跳转 URL 携带 Token + region。

### 4.2 懒加载

所有 view 用 `() => import(...)`，Vite 自动按路由分 chunk，对齐 PRD §3.6 首屏 ≤ 2s。

---

## 5. 状态管理

### 5.1 Store 划分

| Store | 持有数据 | 副作用 |
|---|---|---|
| `auth` | `user`, `token`, `refreshToken`, `tokenExpiresAt`, `singleSystemRedirect`, `refreshTimer` | 登录、刷新、退出、计时器 |
| `station` | `homeList`, `industryList`, `pagination`, `filter`, `loadingStates`, `errorStates` | 双源拉取、分页、重试 |
| `app` | `region`, `locale`, `theme` | 持久化到 localStorage，登录后语言同步到后端 |

### 5.2 双源列表状态机（核心）

PRD §3.2.5 明确：户用成功 / 工商储失败 → 列表只展示户用，工商储位置显示局部错误 + 仅重试失败那一边。这是**最容易写崩**的地方，独立成 composable + state 机：

```ts
// src/composables/useDualSourceList.ts
type SourceState = 'idle' | 'loading' | 'success' | 'error' | 'no-data'
interface DualState { home: SourceState; industry: SourceState }

export function useDualSourceList() {
  const home = ref<SourceState>('idle')
  const industry = ref<SourceState>('idle')
  // 关键规则：reload 必须按 source 粒度，不能整体刷
  function reload(source: 'home' | 'industry' | 'all') { /* ... */ }
  const isAllError    = computed(() => home.value === 'error' && industry.value === 'error')
  const isAllNoData   = computed(() => home.value === 'no-data' && industry.value === 'no-data')
  const isPartialError= computed(() => (home.value === 'error') !== (industry.value === 'error'))
  return { home, industry, reload, isAllError, isAllNoData, isPartialError }
}
```

**理由**：把"哪一边失败"的判定从模板和 store 里抽出来，view 只声明式地用 `isAllError / isPartialError` 切换 UI 状态，避免模板里嵌 5 层三元。

### 5.3 持久化

- `auth.token` / `refreshToken`：`localStorage` + 必要时 cookie（cross-domain 跳转需要）
- `app.locale` / `app.region`：`localStorage`（PRD §3.1 明确 "切换后语言仅存本地，不写库"，除非登录态）
- `station.*`：**不持久化**（每次进入聚合页都重新拉）

---

## 6. 鉴权 / Token / 权限

### 6.1 Token 模型

| 字段 | 来源 | 用途 |
|---|---|---|
| `accessToken` | 登录响应 | API 鉴权（Bearer） |
| `refreshToken` | 登录响应 | 静默刷新 |
| `expiresAt` | 登录响应 | 决定何时静默刷新 |
| `availableSystems: ('home' \| 'industry')[]` | 登录响应 | 决定是否触发 PRD §3.2.8 单类型直跳 |

### 6.2 静默刷新策略

PRD §3.2.7：**按 server 的静默时间刷新**。

- 登录后启动**单一计时器** `refreshTimer = setTimeout(refresh, expiresAt - now - 60s)`
- 拒绝"并发请求遇到 401 各自触发刷新" → 用 **promise 锁**：
  ```ts
  let refreshing: Promise<string> | null = null
  function ensureFreshToken() {
    if (!refreshing) refreshing = doRefresh().finally(() => { refreshing = null })
    return refreshing
  }
  ```
- 刷新成功 → 重置计时器；失败 → 清 Token、跳 `/login?reason=expired`

### 6.3 跨系统 Token 透传（F5）

跳转子系统使用 **一次性 ticket 模式**，不直接在 URL 透传长 Token。完整流程见 §6.5 单点登录方案。

### 6.4 跨系统退出

PRD §3.5：
- 在统一列表页退出 → 清 Token、调用 `/sso/logout` 通知 IdP 全局登出 → 跳统一登录页
- 从统一平台跳到子系统后，在子系统退出 → 子系统识别 `entryFrom=unified` → 跳回统一登录页（不是子系统自己的登录页）

实现见 §6.5.5 全局登出（Single Logout）。

---

## 6.5 单点登录（SSO）方案

> 本节是整套统一登录平台的**底层逻辑核心**：一套账号管理 server / grominder 两个子系统。
> PRD §3.2.7、§3.2.8、§3.5、§3.6（≤1.5s 子系统免登）的硬指标都落在这里。

### 6.5.1 选型：为什么用"统一登录平台 + 一次性 ticket"，而不是 OAuth2/OIDC/CAS

| 方案 | 是否采纳 | 理由 |
|---|---|---|
| **自建 IdP + 一次性 ticket（采纳）** | ✅ | 与 PRD"轻量化改造、不重构底层"对齐；ticket 短时一次性使用，可控；前端实现量最小；子系统改造点收敛在"接收 ticket → 换 Token"一个入口 |
| OAuth2 Authorization Code + PKCE | ❌ | 标准但重——子系统需实现完整 OAuth client，server / grominder 都要改 SDK；本质上 ticket 模式就是 OAuth code 的简化版，无第三方接入需求时不必上完整协议 |
| OIDC (OAuth2 + id_token) | ❌ | 同上；且 id_token 是 JWT，jwks 轮换、签名校验、issuer 校验等子系统接入成本高 |
| CAS 3.0 | ❌ | 协议成熟但生态偏 Java；前端 SPA 集成相对老派；XML 协议体积大 |
| iframe + postMessage | ❌ | 受第三方 cookie 收紧政策影响（Safari ITP / Chrome 2024 全面阻断），跨主域不可靠 |
| 共享主域 cookie（`*.growatt.com`） | ❌（独立用） | 仅在 server / grominder / unified 同主域时才可行；现实是子系统可能跨主域；且 cookie 方式难以承载"一次性"约束 |
| 直接 URL 传 accessToken | ❌ | 长 Token 暴露在浏览器 history / referer / 服务器日志 / 第三方分析脚本中，泄露面太大 |

**最终方案 = 统一登录平台（IdP 角色）+ 后端 ticket 颁发接口 + 子系统 ticket 兑换接口**。下面只讲前端职责。

### 6.5.2 整体时序

```
┌─────────┐         ┌──────────────────┐       ┌─────────────┐       ┌──────────────┐
│ 浏览器  │         │ 统一登录平台 IdP │       │ server子系统 │       │ grominder子系统│
│ (用户)  │         │  unified.* (SPA) │       │  server.*   │       │  grominder.* │
└────┬────┘         └────────┬─────────┘       └──────┬──────┘       └──────┬───────┘
     │                       │                        │                     │
     │ 1. 访问统一平台        │                        │                     │
     ├──────────────────────►│                        │                     │
     │                       │                        │                     │
     │ 2. 登录（用户名+密码）  │                        │                     │
     ├──────────────────────►│                        │                     │
     │                       │  3. POST /sso/login    │                     │
     │                       │  → uniToken + refresh  │                     │
     │ 4. 渲染聚合电站列表    │                        │                     │
     │◄──────────────────────┤                        │                     │
     │                       │                        │                     │
     │ 5. 点击某 server 电站  │                        │                     │
     ├──────────────────────►│                        │                     │
     │                       │  6. POST /sso/ticket   │                     │
     │                       │   {target:'server'}    │                     │
     │                       │  ← {ticket, exp:30s}   │                     │
     │                       │                        │                     │
     │ 7. 302 → server子系统  │                        │                     │
     │   ?ticket=xxx&entry=  │                        │                     │
     │    unified&lang=zh    │                        │                     │
     ├───────────────────────┼───────────────────────►│                     │
     │                       │                        │ 8. POST /sso/exchange│
     │                       │                        │  {ticket}            │
     │                       │                        │  → server自己的Token │
     │                       │                        │                     │
     │ 9. server总览页加载    │                        │                     │
     │◄───────────────────────┼────────────────────────┤                     │
     │                       │                        │                     │
     │ 10. 后续在 server 内部活动                       │                     │
     │     用 server 自己的 Token，与 IdP 无关          │                     │
     │                       │                        │                     │
     │ 11. 子系统 Token 过期 → 静默回 IdP 取新 ticket  │                     │
     │     （iframe 静默或后端 server-to-server）       │                     │
```

**关键事实**：
- 浏览器 URL 上**只出现 ticket（短时、一次性、≤30 秒、用后失效）**，绝不出现 `uniToken` 或 `accessToken`
- 子系统拿到 ticket 后**立即** `history.replaceState` 清掉 URL 参数，避免泄露到 referer / 浏览器历史 / 分析脚本
- 子系统拿 ticket 通过 **server-to-server** 请求 IdP 的 `/sso/exchange` 换回 `userId + 自家 Token`，**ticket 内容不出后端**

### 6.5.3 ticket 数据结构（与后端契约）

前端不解析 ticket（不透明字符串），但需要后端约定字段以便：
- 调用 `/sso/ticket` 的请求体
- 在 §12 列出与后端必须对齐的字段

**前端 → IdP（`POST /sso/ticket`）**：
```ts
interface TicketRequest {
  target: 'server' | 'grominder'  // 子系统标识
  redirectPath?: string           // 子系统内的深链，如 '/plant/123/overview'
}
interface TicketResponse {
  ticket: string         // 不透明字符串（建议 32+ 字节随机 base64url）
  ticketExpiresIn: 30    // 秒，建议 30s
  targetOrigin: string   // IdP 配置好的子系统地址（防 open redirect）
}
```

**为什么 `targetOrigin` 由后端返回而不是前端拼**：防 open redirect 攻击。前端如果自己拼 `targetOrigin`，攻击者可以诱导用户访问 `unified.growatt.com/jump?target=evil.com&ticket=...`，攻击者站点就拿到 ticket 了。后端白名单是唯一安全保证。

### 6.5.4 前端实现要点

#### A. 跨系统跳转的 composable

```ts
// src/composables/useCrossSystemRedirect.ts
import { useAuthStore } from '@/stores/auth'
import { useAppStore } from '@/stores/app'
import { requestTicket } from '@/api/sso'

export function useCrossSystemRedirect() {
  const auth = useAuthStore()
  const app  = useAppStore()

  async function redirect(target: 'server' | 'grominder', redirectPath?: string) {
    const start = performance.now()
    const { ticket, targetOrigin } = await requestTicket({ target, redirectPath })

    const url = new URL(targetOrigin)
    url.searchParams.set('ticket', ticket)        // ⚡ 仅短时 ticket，绝不传长 Token
    url.searchParams.set('entryFrom', 'unified')  // §3.5 退出回跳依据
    url.searchParams.set('lang', app.locale)      // §3.1 i18n 透传
    url.searchParams.set('region', app.region)
    if (redirectPath) url.searchParams.set('redirect', redirectPath)

    // 埋点：PRD §3.6 ≤1.5s 硬指标必须有数据证明
    reportMetric('cross_system_redirect_initiated', {
      target, elapsed_ms: performance.now() - start,
    })

    window.location.href = url.toString()
  }

  return { redirect }
}
```

#### B. SSO 接口封装

```ts
// src/api/sso.ts
import { http } from './http'

export interface TicketRequest    { target: 'server' | 'grominder'; redirectPath?: string }
export interface TicketResponse   { ticket: string; ticketExpiresIn: number; targetOrigin: string }

export const requestTicket = (req: TicketRequest) =>
  http.post<TicketResponse>('/sso/ticket', req)

export const ssoLogout = () =>
  http.post<void>('/sso/logout')  // IdP 失效全局会话 + 通知所有子系统失效本地 Token
```

#### C. 在统一平台 SPA 内部的鉴权（**不走 ticket**）

统一登录平台自己是 SPA，登录后浏览器内的 `auth.accessToken` 就是 IdP 颁发的 uniToken，直接用 Bearer 调 IdP 自己的 API（`/api/stations/aggregate` 等）。**ticket 机制只用于跨子系统跳转，不用于统一平台内部请求**。

#### D. 用户首次进入统一平台时的"已登录嗅探"

PRD §3.2.8："如果登录后拉取电站数据，只有户用电站或工商储电站，直接跳转至 server 总览或 grominder 总览"——意味着用户可能从未访问过统一平台，直接从子系统旧入口进来。

兼容方案（在路由守卫里）：
```ts
router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (to.meta.public) return true
  if (!auth.token && to.query.uniToken) {
    // 从已登录的子系统回跳过来，带着上一次的 uniToken
    await auth.restoreFromUniToken(to.query.uniToken as string)
    return { path: to.path, query: {}, replace: true }  // 清 URL
  }
  if (!auth.token) return { name: 'Login', query: { redirect: to.fullPath } }
  return true
})
```

### 6.5.5 全局登出（Single Logout）

PRD §3.5 要求"在统一列表页退出 → 清全局 Token → 跳统一登录页"，含义是**所有子系统会话同步失效**。

```ts
// src/stores/auth.ts
async function logout() {
  try {
    await ssoLogout()  // IdP 标记全局会话失效，并通知 server / grominder 失效用户的本地 Token
  } finally {
    clearTokens()
    stopRefreshTimer()
    router.replace({ name: 'Login' })
  }
}
```

**后端契约**（前端只调一次，剩下由后端推）：
- IdP 内部维护 `globalSessionId ↔ [serverToken, grominderToken]` 映射
- 调用 `/sso/logout` 后，IdP 异步通知 server / grominder 的 `POST /internal/session/revoke`
- 子系统下一次 API 请求即返回 401 → 子系统自己跳登录页 → 因 `entryFrom=unified` 跳回统一登录

子系统侧退出回跳的实现：
```ts
// 在 server / grominder 子系统的退出逻辑里（**这是子系统的活，本前端不实现，但写到契约里**）
function logout() {
  const entryFrom = localStorage.getItem('entryFrom')
  clearLocalToken()
  if (entryFrom === 'unified') {
    window.location.href = `https://unified.growatt.com/login?reason=logout`
  } else {
    window.location.href = '/login'  // 子系统自己的登录页
  }
}
```

### 6.5.6 Token 静默刷新与跨子系统的关系

- 统一平台的 `uniToken` 静默刷新 → 见 §6.2，发生在统一平台 SPA 内
- 子系统的 Token 由子系统自己刷新（拿自己的 refreshToken），**不依赖** ticket
- **ticket 只在跨系统跳转那一刻使用一次**，用后即弃
- 例外：子系统的 refreshToken 也过期了 → 子系统返回 401 → 子系统跳回 `unified.growatt.com/jump?target=server&redirect=...`，由 IdP 重新发 ticket（用户感知为"自动透传"，前提是 IdP 这边的 uniToken 还有效）

### 6.5.7 安全清单

| 风险 | 缓解 |
|---|---|
| ticket 在 URL 泄露到 referer | 子系统侧 `history.replaceState({}, '', location.pathname)` 立刻清除 |
| ticket 被中间人截获重放 | 一次性（exchange 后 IdP 立即作废）+ 30s 超时 + 强 TLS + ticket 与目标子系统绑定（兑换时校验 target） |
| open redirect 攻击 | `targetOrigin` 由 IdP 后端白名单返回，前端不允许覆盖 |
| XSS 偷 uniToken | accessToken 放 `httpOnly` cookie（如果跨域支持）或 `sessionStorage`（不放 `localStorage` 减少持久化风险）；严格 CSP；vue-i18n 文案禁 v-html |
| CSRF | 所有 `/sso/*` POST 走 `SameSite=Lax` cookie 或自定义请求头 `X-Requested-With`，IdP 校验 |
| 时钟漂移导致 ticket 早 expire | 服务端用 UTC 绝对时间；前端不参与时间判定，只信后端 401 |
| 用户从 A 子系统跳 B 子系统（绕过统一平台） | 子系统不应直接跳子系统；必须回到统一平台拿 ticket。子系统侧实现"跨系统跳转"功能时统一调 `/sso/ticket` 获取 ticket |

### 6.5.8 与 PRD §3.6 性能指标的对齐

子系统免登跳转 ≤ 1.5s 拆解（前端可控部分）：

| 阶段 | 预算 | 措施 |
|---|---|---|
| 用户点击 → 调 `/sso/ticket` | ≤ 200ms | 接口必须走同区域 IdP；ticket 接口不能依赖电站等慢查询 |
| `/sso/ticket` 返回 → `window.location.href` | ≤ 50ms | 不做额外 await；不弹 loading 弹窗 |
| 子系统接收 → exchange ticket → 首屏渲染 | ≤ 1250ms | 子系统职责，前端通过埋点上报 `cross_system_redirect_initiated` 协助定位 |

**前端必埋点**：
- `cross_system_redirect_initiated` (target, t)
- `cross_system_redirect_landed` (target, t) — 子系统侧调用 → 由子系统埋
- 后端 Sentry / 自研 APM 取差值监控 P95

---

## 7. 请求层

### 7.1 Axios 实例工厂（双源）

PRD §3.6 要 ≤ 1s 响应；前端为双源，需要**两个 base**（户用 / 工商储），但**共用一套拦截器**：

```ts
// src/api/http.ts
function createHttp(baseURL: string, source: 'home' | 'industry') {
  const ins = axios.create({ baseURL, timeout: 10_000 })
  ins.interceptors.request.use(injectAuth)         // 注入 Bearer + region
  ins.interceptors.response.use(unwrapData, handleError)
  return ins
}
export const homeHttp     = createHttp(baseFor('home'), 'home')
export const industryHttp = createHttp(baseFor('industry'), 'industry')
```

### 7.2 错误统一处理

| 后端状态 | 前端动作 |
|---|---|
| 200 + `code === 0` | 解包 `data` 直接返回 |
| 200 + `code !== 0` | 抛 `BizError(code, msg)`，调用方决定要不要 Toast |
| 401 | 触发 `ensureFreshToken()`，成功后 retry 一次；失败 → 登出 |
| 403 | Toast + 留在原页 |
| 5xx / 网络错 | 抛 `NetError`，列表层降级到局部错误态（PRD §3.2.5） |
| timeout（默认 10s） | 同 5xx |

**理由**：业务错（`code !== 0`）和网络错严格区分——前者展示后端文案，后者展示前端兜底文案，避免把英文堆栈给用户。

### 7.3 取消与重试

- 进入列表页：上一次未完成的请求用 `AbortController` 取消
- 滚动加载下一页失败：仅"加载失败，重试"按钮，不自动重试（避免循环失败刷流量）

---

## 8. UI 体系 / 主题 / 国际化

### 8.1 视觉栈

| 层 | 选择 |
|---|---|
| 设计 token | CSS 变量（`--brand-primary`, `--text-1`, `--bg-1`...）写在 `style.css` |
| 组件库 | Element Plus 按需 import（`unplugin-vue-components` + `unplugin-auto-import`） |
| 业务组件 | `components/station/*`、`components/common/*`（不依赖 store） |
| 布局 | `views/*` 直接写 layout；不引入 nuxt 式 layout 系统（小题大做） |

### 8.2 主题切换（拟）

- 默认主题对齐 server 当前色板（绿色品牌）
- 双套色板（light / dark）走 CSS 变量切换；Element Plus 的 dark 模式跟随
- 切换后状态持久化到 `app.theme`

### 8.3 国际化（PRD §3.1）

**未登录态优先级**（在 `useLanguage().resolveInitial()` 中实现）：

```
1. cookie `language`
2. 服务器环境（全球→en；cn/test→cn）  ← 由 utils/envLocale.ts 提供
3. 浏览器 navigator.language
4. URL ?language=xxx                  ← H5 跳转时透传
```

**登录态**：
- 登录成功 → 读 localStorage 当前 locale → 一次性写入用户表
- 切换语言 → 调 `PUT /api/user/config` 同步后端 → 更新 cookie

**实现约束**：所有文案走 `t('key')`，**禁止硬编码中文/英文**（lint 规则可加 `@intlify/vue-i18n/no-raw-text`）。

### 8.4 异步语言包

```ts
// src/i18n/index.ts
export async function loadLocaleMessages(locale: 'zh-CN' | 'en') {
  const messages = await import(`../locales/${locale}.json`)
  i18n.global.setLocaleMessage(locale, messages.default)
}
```

首屏只打包默认语言（按 region 决定），其他语言用户切换时再 fetch，对齐首屏 ≤ 2s。

---

## 9. 构建与部署

### 9.1 环境变量（不在文档中粘贴值，仅列变量名）

| 变量 | 用途 |
|---|---|
| `VITE_APP_REGION` | `cn` / `global`，决定 API base 和默认语言 |
| `VITE_API_BASE` | 统一登录平台自有 API |
| `VITE_API_HOME_BASE` | 户用（server）数据源 |
| `VITE_API_INDUSTRY_BASE` | 工商储（grominder）数据源 |
| `VITE_SERVER_ORIGIN` | 跳转 server Web 的目标 origin |
| `VITE_GROMINDER_ORIGIN` | 跳转 grominder Web 的目标 origin |
| `VITE_USE_MOCK` | 仅 dev；启用内存 mock |
| `VITE_SENTRY_DSN` | 错误上报（生产） |

> ⚠️ 凭据相关变量（如 mock 模式下的测试账号）**只放在 `.env.example` 模板里写说明**，真实值由 CI 注入或本地 `.env.local`（已 gitignore）。

### 9.2 构建产物

```bash
pnpm build           # vue-tsc -b && vite build
```

- 产物：`dist/`（含 hashed assets）
- chunk 策略：路由级懒加载 + `manualChunks` 分 `vendor/element/i18n`
- 体积预算：首屏 JS gzip ≤ 250KB（在 vite 配置里加 `rollup-plugin-visualizer` 监控）

### 9.3 部署拓扑

```
                  ┌──────────────────────────────────────────┐
                  │  Nginx / CDN（按 region 分发）            │
                  └──────────────────────────────────────────┘
                       │ /            │ /api          │ /api-home    │ /api-industry
                       ▼              ▼               ▼              ▼
              统一登录 SPA       统一平台后端    server 后端    grominder 后端
              (dist/ 静态)       (Token 颁发)    (户用电站)     (工商储电站)
```

- **双区域独立部署**：`cn.unified.growatt.com` 走 cn 后端，`unified.growatt.com` 走全球后端
- SPA `try_files $uri /index.html` 兜底，支持深链
- 缓存策略：`index.html` no-cache；`assets/*` 带 hash 用 `immutable, max-age=31536000`

### 9.4 CI / CD（拟）

| 阶段 | 动作 |
|---|---|
| PR | `pnpm install --frozen-lockfile && pnpm lint && pnpm typecheck && pnpm test && pnpm build` |
| merge to main | 自动部署到 staging |
| tag `v*` | 手动 approve → 部署到 prod |

---

## 10. 质量保障

### 10.1 静态检查

| 工具 | 范围 | 入闸 |
|---|---|---|
| `vue-tsc` | 全量类型 | build & CI |
| ESLint 9 flat + `eslint-plugin-vue` + `@typescript-eslint` | `**/*.{ts,vue}` | CI + pre-commit |
| Prettier | 全部 | pre-commit |
| Stylelint + `stylelint-config-standard-vue` | `**/*.{vue,css}` | CI |
| `@intlify/vue-i18n` lint | `views/`, `components/` | CI（禁硬编码文案） |

### 10.2 单元测试（Vitest）

**重点覆盖**：

- `utils/usernameValidate.ts`——PRD §3.1 用户名规则的 8 个分支（长度、字符、Grt 开头、开头字母/数字）
- `useDualSourceList`——双源 4 种组合状态（成功/失败排列组合）
- `auth.store` 静默刷新 promise 锁——并发场景模拟
- `useLanguage().resolveInitial()`——4 级优先级矩阵

> 覆盖率目标：**utils 90%+，composables 70%+，stores 60%+，components 不强制**（组件靠 E2E）。

### 10.3 端到端（拟，下个迭代）

- **Playwright** 跑 3 条 happy path：登录、聚合列表加载、跨系统跳转
- 跑在 CI 的 nightly job 上

### 10.4 性能闸

- Lighthouse CI：PR 自动跑 staging URL，性能分 < 80 阻塞合并
- bundle size：vite-plugin-bundle-analyzer 报告作为 CI artifact

### 10.5 可观测性

- Sentry：JS 异常、Vue 错误边界、route navigation failure
- 自定义埋点：登录成功率、跨系统跳转耗时（PRD §3.6 的 1.5s 要数据证明，不是写在文档里）

---

## 11. 迁移路径与里程碑

| 阶段 | 周期 | 交付 | 验收 |
|---|---|---|---|
| **M0 基础设施** | 0.5 周 | i18n / router / store / http 骨架；Element Plus 集成；CI 跑通 | `pnpm dev` 出空白页正常路由 |
| **M1 登录注册** | 1 周 | F1/F2/F8；用户名规则前端 100% 校验 | 单测 + 真后端联调登录、注册、找回 |
| **M2 聚合列表** | 1.5 周 | F3/F10；双源状态机 + 无限滚动 + 容错 | PRD §3.2.5 的 4 种异常组合可视化通过 |
| **M3 跨系统跳转 + 新建电站** | 1 周 | F4/F5/F6 跨系统退出；Token 透传 | 真子系统联调，跳转 ≤ 1.5s |
| **M4 i18n 完整化 + 性能** | 0.5 周 | 异步语言包；首屏 ≤ 2s；Lighthouse ≥ 80 | 性能闸通过 |
| **M5 上线** | 0.5 周 | 双区域部署；Sentry 接入；回归测试 | UAT 通过 |

**复用 mini 的部分**（**不重写**）：

- 文案 zh-CN/en JSON 的 key 命名习惯 → 迁移
- `.eslintrc.js` / `.stylelintrc.js` / `prettier.config.js` 规则 → 平移到 ESLint 9 flat
- mock 数据结构 → 复用为 MSW handler 的初始 dataset
- LCP/CLS 优化经验（mini 仓库里有两份 `LCP/CLS优化分析报告.md`）→ 当作"已知踩坑"知识库

---

## 12. 风险与未决项

| # | 类型 | 描述 | 负责人 / 待定 | 兜底 |
|---|---|---|---|---|
| R1 | 安全 | Token 通过 URL query 跨系统传递可能被 referer / 日志泄露 | 后端协议（已采纳一次性 ticket，见 §6.5） | 待后端落地 `/sso/ticket` + `/sso/exchange` + `/sso/logout` 三接口 |
| R2 | 性能 | 双源并行拉取，慢的一边拖整体感知 | 待联调 | 各自独立加载状态，不互相阻塞（已设计） |
| R3 | UX | grominder 不支持某些语言时的回退 | PRD §3.1 已明确"默认英文" | 前端跳转前判断目标语言支持表 |
| R4 | 兼容 | scaffold 用 TypeScript 6.0（前沿），Vite 8、vue-tsc 3 部分插件可能未跟进 | 开发期观察 | 锁版本；遇坑回退到 TS 5.x + Vite 5 |
| R5 | 部署 | 双区域 DNS / CDN 切流策略未敲定 | 运维 | M5 前必须确定 |
| R6 | 协议 | 静默刷新的 `expiresAt` 字段后端是否返回？返回的是绝对时间还是 ttl？ | 后端 | M1 前对齐 |
| R7 | 业务 | "Grt 开头禁用"是前端硬规则还是要查重接口？PRD §3.1 措辞含糊（"用户名已存在"提示） | 产品 | 先硬规则 + 失焦异步查重双层 |
| R8 | 业务 | 跨系统创建电站后"主动通知统一平台刷新缓存"（PRD §3.3.4）走什么通道？postMessage / WebSocket / 轮询？ | 产品 + 后端 | M3 前确定，否则用聚焦时刷新兜底 |

---

## 附录 A：与 mini（Vue2）项目的对应表

| mini 概念 | 本项目对应 | 说明 |
|---|---|---|
| `layouts/` | `views/*` 各页面自己写布局 | Vue3 + Vite 不需要 layout 抽象层 |
| Vuex modules | Pinia stores | 一对一映射，TS 推导更清晰 |
| Element-UI | Element Plus | Vue3 同源版本，API 90% 兼容 |
| `mock/` (mockjs) | `mock/` (MSW) | Service Worker 拦截，不污染代码 |
| `fetchLanguagePacks.js` | `i18n/loadLocaleMessages` | 异步动态 import |
| `.eslintrc.js`(legacy) | `eslint.config.js`(flat) | ESLint 9 必须用 flat |

## 附录 B：关键文件清单（实现时 owner 必读）

- `src/api/http.ts`——拦截器是整个系统的"咽喉"
- `src/composables/useDualSourceList.ts`——PRD §3.2.5 双源容错的唯一真相
- `src/stores/auth.ts`——静默刷新的并发安全
- `src/utils/usernameValidate.ts`——PRD §3.1 用户名规则的可执行规范
- `src/router/index.ts`——单类型直跳逻辑

---

**文档结束。** 决策有理由、风险有兜底、里程碑有验收。
