import { md5 } from 'js-md5'

/** 后端登录接口要求密码为 MD5 十六进制小写 */
export function md5Hex(text: string): string {
  return md5(text)
}
