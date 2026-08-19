/**
 * 从 Growatt 翻译平台拉取词条，生成 src/locales/*.json（与 vue-i18n 一致）。
 *
 * 接口：POST https://oss.growatt.com/common/findGlossaryManageList.do
 * Body：application/x-www-form-urlencoded，默认 useSystem=gro-minder-cn
 *
 * 运行：npm run i18n:fetch
 * 构建前：npm run build 会先执行 prebuild → i18n:fetch（失败则保留本地 json，不阻断构建）
 *
 * 环境变量：
 *   I18N_USE_SYSTEM  覆盖 useSystem（如 unified-login 在平台登记的系统码）
 */
const fs = require('fs')
const path = require('path')
const https = require('https')

const API_URL = 'https://oss.growatt.com/common/findGlossaryManageList.do'
const USE_SYSTEM = process.env.I18N_USE_SYSTEM || 'gro-minder-cn'
const BODY = `useSystem=${encodeURIComponent(USE_SYSTEM)}`

/** 拉取并过滤后，词条数少于此值则不覆盖本地 */
const MIN_ENTRIES = Number(process.env.I18N_MIN_ENTRIES || '50')
/** 必须存在的核心词条 onlyKey（平台格式，双下划线） */
const REQUIRED_KEYS = ['login__brand_panel_title']
const REQUEST_TIMEOUT_MS = Number(process.env.I18N_REQUEST_TIMEOUT_MS || String(120 * 1000))
const REQUEST_HEADERS = { 'Content-Type': 'application/x-www-form-urlencoded' }

/** 只保留本项目使用的模块前缀（平台 onlyKey：module__key） */
const MODULE_PREFIXES = ['login__', 'forgot__', 'register__', 'station__']

/** API 字段 → vue-i18n locale（与 src/i18n/locale-options.ts 的 value 一致） */
const LOCALE_CONFIG = [
  { field: 'chinese', element: 'zh-CN' },
  { field: 'english', element: 'en' },
  { field: 'japanese', element: 'ja' },
  { field: 'traditionalChinese', element: 'zh-TW' },
  { field: 'french', element: 'fr' },
  { field: 'greek', element: 'el' },
  { field: 'german', element: 'de' },
  { field: 'nederland', element: 'nl' },
  { field: 'italiano', element: 'it' },
  { field: 'polish', element: 'pl' },
  { field: 'portuguese', element: 'pt' },
  { field: 'espanol', element: 'es' },
  { field: 'turkish', element: 'tr' },
  { field: 'vietnamese', element: 'vi' },
  { field: 'korean', element: 'ko' },
  { field: 'thai', element: 'th' },
  { field: 'czech', element: 'cs' },
  { field: 'romanian', element: 'ro' },
]

const rootDir = path.resolve(__dirname, '../..')
const outDir = path.join(rootDir, 'src', 'locales')
const snapshotPath = path.join(__dirname, 'glossary-response.js')

function exitWithLocalFallback(message) {
  console.warn(message)
  process.exit(0)
}

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key)
}

function normalizeLocaleValue(value) {
  if (value == null) return ''
  const text = typeof value === 'string' ? value : String(value)
  return escapeVueI18nMessageLiterals(text)
}

/** vue-i18n 中 @ / { / } 为语法字符，写入 json 前转义为 {'@'} 等形式 */
function escapeVueI18nMessageLiterals(text) {
  if (!text || !/[@{}]/.test(text)) return text
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const literal = text.slice(i).match(/^\{'[@{}]'\}/)
    if (literal) {
      out += literal[0]
      i += literal[0].length - 1
      continue
    }
    const ch = text[i]
    if (ch === '@' || ch === '{' || ch === '}') {
      out += `{'${ch}'}`
      continue
    }
    out += ch
  }
  return out
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true })
}

function writeSnapshot(rawResponse) {
  const fetchedAt = new Date().toLocaleString('sv-SE')
  const snapshotContent =
    '/** 拉取时间: ' + fetchedAt + ' */\nmodule.exports = ' + rawResponse + ';'
  fs.writeFileSync(snapshotPath, snapshotContent, 'utf8')
}

function postForm(url, formBody) {
  const u = new URL(url)
  const headers = {
    ...REQUEST_HEADERS,
    'Content-Length': Buffer.byteLength(formBody, 'utf8'),
  }

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: u.hostname,
        port: u.port || 443,
        path: u.pathname + u.search,
        method: 'POST',
        headers,
      },
      res => {
        const chunks = []
        res.on('data', chunk => chunks.push(chunk))
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8')
          const statusCode = res.statusCode || 0

          if (statusCode < 200 || statusCode >= 300) {
            reject(new Error('HTTP ' + statusCode + ': ' + raw.slice(0, 200)))
            return
          }

          try {
            resolve({ parsed: JSON.parse(raw), raw })
          } catch {
            reject(new Error('响应非 JSON: ' + raw.slice(0, 200)))
          }
        })
      },
    )

    req.setTimeout(REQUEST_TIMEOUT_MS, () => {
      req.destroy()
      reject(new Error('请求超时'))
    })
    req.on('error', reject)
    req.write(formBody, 'utf8')
    req.end()
  })
}

function filterListForProject(list) {
  return list.filter(item => {
    const onlyKey = item && item.onlyKey
    if (!onlyKey) return false
    return MODULE_PREFIXES.some(prefix => onlyKey.startsWith(prefix))
  })
}

/**
 * onlyKey 含 __ 时按第一个 __ 拆成 module / innerKey；否则根级平铺（本项目一般不用）。
 */
function buildLocaleObject(list, valueField) {
  const root = {}
  for (const item of list) {
    const onlyKey = item.onlyKey
    if (onlyKey == null || onlyKey === '') continue
    if (onlyKey.includes(' ')) continue
    if (onlyKey.includes('_Backend')) continue

    const value = normalizeLocaleValue(item[valueField])
    const idx = onlyKey.indexOf('__')
    if (idx > 0 && idx < onlyKey.length - 2) {
      const topKey = onlyKey.slice(0, idx)
      const innerKey = onlyKey.slice(idx + 2)
      if (!root[topKey]) root[topKey] = {}
      root[topKey][innerKey] = value
    } else {
      root[onlyKey] = value
    }
  }
  return root
}

function countLocaleEntries(obj) {
  let count = 0
  for (const v of Object.values(obj)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      count += Object.keys(v).length
    } else {
      count += 1
    }
  }
  return count
}

function sortKeysDeep(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj
  const sorted = {}
  for (const key of Object.keys(obj).sort()) {
    const val = obj[key]
    sorted[key] =
      val && typeof val === 'object' && !Array.isArray(val) ? sortKeysDeep(val) : val
  }
  return sorted
}

function writeJsonLocale(filePath, data) {
  const ordered = sortKeysDeep(data)
  fs.writeFileSync(filePath, JSON.stringify(ordered, null, 2) + '\n', 'utf8')
}

async function main() {
  console.log('[i18n:glossary] 请求:', API_URL)
  console.log('[i18n:glossary] Body:', BODY)

  let res
  let rawResponse
  try {
    const out = await postForm(API_URL, BODY)
    res = out.parsed
    rawResponse = out.raw
  } catch (err) {
    exitWithLocalFallback('[i18n:glossary] 拉取失败，使用本地语言包: ' + err.message)
  }

  if (res.result !== 1 && res.result !== '1') {
    exitWithLocalFallback(
      '[i18n:glossary] 接口返回失败，使用本地语言包: result=' + JSON.stringify(res.result),
    )
  }

  const fullList = Array.isArray(res.obj) ? res.obj : []
  const list = filterListForProject(fullList)
  console.log('[i18n:glossary] 接口词条总数:', fullList.length, '本项目相关:', list.length)

  if (list.length < MIN_ENTRIES) {
    exitWithLocalFallback(
      `[i18n:glossary] 本项目词条 < ${MIN_ENTRIES}，使用本地语言包，不覆盖`,
    )
  }

  const pendingRequired = new Set(REQUIRED_KEYS)
  for (const item of list) {
    if (item && item.onlyKey) pendingRequired.delete(item.onlyKey)
  }
  const missingKeys = [...pendingRequired]
  if (missingKeys.length) {
    exitWithLocalFallback(
      '[i18n:glossary] 缺少核心词条: ' + missingKeys.join(', ') + '，使用本地语言包',
    )
  }

  writeSnapshot(rawResponse)
  ensureDir(outDir)

  let writtenCount = 0
  for (const { field, element } of LOCALE_CONFIG) {
    const data = buildLocaleObject(list, field)
    if (writtenCount === 0) writtenCount = countLocaleEntries(data)
    const outPath = path.join(outDir, `${element}.json`)
    writeJsonLocale(outPath, data)
    console.log('[i18n:glossary] 已生成:', path.relative(rootDir, outPath))
  }

  console.log('[i18n:glossary] 写入词条数:', writtenCount)
  console.log('[i18n:glossary] 完成')
}

main().catch(err => {
  exitWithLocalFallback('[i18n:glossary] 异常，使用本地语言包: ' + err.message)
})
