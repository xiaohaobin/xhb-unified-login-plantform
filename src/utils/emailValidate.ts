const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isValidEmail(email: string): boolean {
  const v = email.trim()
  return v.length > 0 && EMAIL_RE.test(v)
}
