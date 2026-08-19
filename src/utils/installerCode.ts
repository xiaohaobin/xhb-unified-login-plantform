/** 恰好 5 或 6 位字母/数字（不含 1~4 位） */
const INSTALLER_CODE_RE = /^[a-zA-Z0-9]{5,6}$/

export function sanitizeInstallerCodeInput(value: string): string {
  return value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6)
}

export type InstallerCodeIssue = 'required' | 'format'

/**
 * @param required 安装商必填；安装工选填（空为 ok，有值须 5~6 位）
 */
export function validateInstallerCode(
  value: string,
  required: boolean,
): InstallerCodeIssue | 'ok' {
  const v = value.trim()
  if (!v) return required ? 'required' : 'ok'
  if (!INSTALLER_CODE_RE.test(v)) return 'format'
  return 'ok'
}
