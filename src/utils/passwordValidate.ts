/** 密码校验结果（按异常场景返回，避免笼统提示） */
export type RegisterPasswordIssue =
  | 'ok'
  | 'length_min'
  | 'invalid_char'
  | 'need_letter_symbol'
  | 'need_digit'

const ALLOWED_PASSWORD_RE = /^[a-zA-Z0-9!@#$%^&*()_+\-={}\[\]]*$/
const SYMBOL_RE = /[!@#$%^&*()_+\-={}\[\]]/
export const PASSWORD_MAX_LENGTH = 20

/** 输入时剔除空格、非法字符，并限制最多 20 位 */
export function sanitizePasswordInput(value: string): string {
  return value
    .replace(/\s/g, '')
    .replace(/[^a-zA-Z0-9!@#$%^&*()_+\-={}\[\]]/g, '')
    .slice(0, PASSWORD_MAX_LENGTH)
}

/**
 * 密码规则：8-20 位；大小写字母、数字、符号 !@#$%^&*()_+-={}[]
 * 须同时包含数字与（字母或符号）
 */
export function validateRegisterPassword(value: string): RegisterPasswordIssue {
  if (value.length < 8) return 'length_min'
  if (!ALLOWED_PASSWORD_RE.test(value)) return 'invalid_char'

  const hasDigit = /\d/.test(value)
  const hasLetter = /[a-zA-Z]/.test(value)
  const hasSymbol = SYMBOL_RE.test(value)
  const hasLetterOrSymbol = hasLetter || hasSymbol

  if (!hasLetterOrSymbol && hasDigit) return 'need_letter_symbol'
  if (!hasDigit) return 'need_digit'

  return 'ok'
}

export function passwordIssueMessageKey(issue: RegisterPasswordIssue): string {
  switch (issue) {
    case 'length_min':
      return 'login.password_err_length_min'
    case 'need_letter_symbol':
      return 'login.password_err_need_letter_symbol'
    case 'need_digit':
      return 'login.password_err_need_digit'
    default:
      return 'login.password_invalid'
  }
}
