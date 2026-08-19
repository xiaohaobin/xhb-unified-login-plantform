export type UsernameIssue =
  | 'username_errors_too_short'
  | 'username_errors_too_long'
  | 'username_errors_grt_prefix'
  | 'username_errors_bad_symbol'
  | 'username_errors_bad_start'
  | 'ok'

const ALLOWED_SYMBOLS = new Set(['_', '@', '.'])
const MIN_LEN = 6
const MAX_LEN = 20
const GRT_PREFIX = /^grt/i

/**
 * 用户名规则：6~20 位；英文字母与数字；符号仅 _ @ .；须字母或数字开头；禁止 Grt 开头
 */
export function sanitizeUsernameInput(raw: string): string {
  let out = ''
  for (const ch of raw) {
    if (/[a-zA-Z0-9]/.test(ch) || ALLOWED_SYMBOLS.has(ch)) {
      out += ch
    }
    if (out.length >= MAX_LEN) break
  }
  return out
}

export function validateUsername(value: string): UsernameIssue {
  const v = value.trim()
  if (!v.length) return 'username_errors_too_short'
  if (!/^[a-zA-Z0-9]/.test(v)) return 'username_errors_bad_start'
  if (GRT_PREFIX.test(v)) return 'username_errors_grt_prefix'
  if (v.length < MIN_LEN) return 'username_errors_too_short'
  if (v.length > MAX_LEN) return 'username_errors_too_long'
  for (const ch of v) {
    if (/[a-zA-Z0-9]/.test(ch) || ALLOWED_SYMBOLS.has(ch)) continue
    return 'username_errors_bad_symbol'
  }
  return 'ok'
}

export function validateUsernameOnBlur(value: string): UsernameIssue {
  return validateUsername(value)
}
