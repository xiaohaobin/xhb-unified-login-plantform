# 户用 + 工商储统一登录平台（Web）

基于 **Vue 3 + TypeScript + Vite**，对齐《户用+工商储统一登录平台》需求的前端骨架：统一登录/注册、多语言、聚合电站列表（双源分页 + 无限滚动）、新建电站类型弹窗与子系统跳转占位、Token 与静默刷新拦截器。

## 本地开发

```bash
npm install
npm run dev
```

默认 `.env.development` 中 `VITE_USE_MOCK=true`，可在无后端情况下登录并浏览演示列表。对接真实 API 时将该变量设为 `false` 或删除，并按 `.env.example` 配置 `VITE_API_BASE`、子系统地址等。

## 脚本

| 命令 | 说明 |
|------|------|
| `npm run dev` | 开发服务（默认端口 5173） |
| `npm run build` | 类型检查 + 生产构建 |
| `npm run preview` | 预览构建产物 |

## 目录说明

- `src/views/login` — 登录/注册页（左品牌区 + 右表单，注册用户名规则）
- `src/views/stations` — 聚合电站列表
- `src/api` — HTTP 封装、鉴权与电站接口
- `src/stores` — Pinia：`auth`、`station`
- `src/locales` — 中英文文案
- `src/router` — 路由与登录守卫

## 技术栈

Vue 3、Vue Router 4、Pinia、vue-i18n 11、Axios。
