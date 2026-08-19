import type { Language } from 'element-plus/es/locale'
import cs from 'element-plus/es/locale/lang/cs'
import da from 'element-plus/es/locale/lang/da'
import de from 'element-plus/es/locale/lang/de'
import el from 'element-plus/es/locale/lang/el'
import en from 'element-plus/es/locale/lang/en'
import es from 'element-plus/es/locale/lang/es'
import fi from 'element-plus/es/locale/lang/fi'
import fr from 'element-plus/es/locale/lang/fr'
import hu from 'element-plus/es/locale/lang/hu'
import it from 'element-plus/es/locale/lang/it'
import ja from 'element-plus/es/locale/lang/ja'
import ko from 'element-plus/es/locale/lang/ko'
import nl from 'element-plus/es/locale/lang/nl'
import no from 'element-plus/es/locale/lang/no'
import pl from 'element-plus/es/locale/lang/pl'
import ptBr from 'element-plus/es/locale/lang/pt-br'
import pt from 'element-plus/es/locale/lang/pt'
import ro from 'element-plus/es/locale/lang/ro'
import sv from 'element-plus/es/locale/lang/sv'
import th from 'element-plus/es/locale/lang/th'
import tr from 'element-plus/es/locale/lang/tr'
import uk from 'element-plus/es/locale/lang/uk'
import vi from 'element-plus/es/locale/lang/vi'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import zhTw from 'element-plus/es/locale/lang/zh-tw'
import type { AppLocale } from './locale-options'
import { localeOptionByValue } from './locale-options'

const byElementPlusName: Record<string, Language> = {
  'zh-cn': zhCn,
  'zh-tw': zhTw,
  en,
  it,
  pl,
  pt,
  de,
  cs,
  fr,
  ja,
  nl,
  tr,
  el,
  es,
  vi,
  ko,
  th,
  ro,
  hu,
  sv,
  no,
  fi,
  uk,
  'pt-br': ptBr,
  da,
}

export function resolveElementPlusLocale(lang: AppLocale): Language {
  const name = localeOptionByValue(lang)?.elementPlus ?? 'en'
  return byElementPlusName[name] ?? en
}
