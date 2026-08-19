/** 中国大陆手机号：11 位，1 开头，第二位 3–9 */
export function normalizeChinaPhoneDigits(phone: string): string {
  let digits = phone.replace(/\D/g, '')
  if (digits.startsWith('86') && digits.length > 11) {
    digits = digits.slice(2)
  }
  return digits.slice(0, 11)
}

export function isValidChinaPhone(phone: string): boolean {
  const digits = normalizeChinaPhoneDigits(phone)
  return /^1[3-9]\d{9}$/.test(digits)
}

export function sanitizeChinaPhoneInput(raw: string): string {
  return normalizeChinaPhoneDigits(raw)
}
