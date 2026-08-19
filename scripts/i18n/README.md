# 翻译平台词条拉取

从 Growatt OSS 翻译平台同步 `login` / `forgot` / `register` / `station` 模块词条到 `src/locales/*.json`。

## 命令

```bash
npm run i18n:fetch   # 仅拉取
npm run build        # 会先执行 prebuild → i18n:fetch
```

## 平台 key 约定

| 平台 `onlyKey` | 生成路径 |
|----------------|----------|
| `login__brand_panel_title` | `login.brand_panel_title` |
| `forgot__title` | `forgot.title` |
| `register__account` | `register.account` |
| `station__add_station` | `station.add_station` |

## 环境变量

| 变量 | 说明 | 默认 |
|------|------|------|
| `I18N_USE_SYSTEM` | 接口 `useSystem` | `gro-minder-cn` |
| `I18N_MIN_ENTRIES` | 过滤后最少词条数，不足则不覆盖 | `50` |
| `I18N_REQUEST_TIMEOUT_MS` | 请求超时（毫秒） | `120000` |

拉取失败、词条过少或缺少 `login__brand_panel_title` 时**不会覆盖**现有 json，构建照常继续。

## 调试

成功拉取会在本目录生成 `glossary-response.js` 快照（已 gitignore）。
