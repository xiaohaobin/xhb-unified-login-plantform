/** 与发码、验码接口保持一致：仅数字；去掉国家码 86，保留 11 位大陆手机号 */
export function normalizePhoneContact(v: string): string {
  let digits = v.replace(/\D/g, '')
  if (digits.startsWith('86') && digits.length > 11) {
    digits = digits.slice(2)
  }
  return digits.slice(0, 11)
}

export function normalizeOtpCode(v: string): string {
  return v.replace(/\D/g, '').slice(0, 6)
}
