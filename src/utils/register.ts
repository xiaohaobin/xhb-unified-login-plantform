export type RegisterSystemKind = 'commercial' | 'residential'

/** 户用=1，工商业=4；多选时 [1, 4] */
export function buildRegisterSystemTypeList(types: RegisterSystemKind[]): number[] {
  const list: number[] = []
  if (types.includes('residential')) list.push(1)
  if (types.includes('commercial')) list.push(4)
  return list
}
