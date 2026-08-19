export class ApiBusinessError extends Error {
  code: number

  constructor(message: string, code: number) {
    super(message)
    this.name = 'ApiBusinessError'
    this.code = code
  }
}

export function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiBusinessError) return err.message || fallback
  if (err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string') {
    return (err as { message: string }).message
  }
  return fallback
}
