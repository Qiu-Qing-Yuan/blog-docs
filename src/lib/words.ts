/** 中英两份的文字；内容文件（docs/*.yml）、组件和后台共用，不依赖 Astro 环境 */
export interface Words { zh: string; en: string }
/** 内容文件里可以只写一种 */
export type Draft = Partial<Record<'zh' | 'en', string | number | null>> | string | number | null | undefined

/** 补齐：英文没写就用中文 */
export function words(draft: Draft): Words {
  if (draft == null || typeof draft !== 'object') return { zh: String(draft ?? ''), en: String(draft ?? '') }
  const zh = String(draft.zh ?? draft.en ?? '').trim()
  return { zh, en: String(draft.en ?? '').trim() || zh }
}

/** 把 {count} 这样的占位换成数字；只有一个时英文去掉复数 */
export function fill({ zh, en }: Words, values: Record<string, number>): Words {
  const put = (text: string) => text.replace(/\{(\w+)\}/g, (all, key: string) => (key in values ? values[key].toLocaleString('en-US') : all))
  return { zh: put(zh), en: put(en).replace(/\b1 (post|entr|categor|tag|cit|countr)(ies|s)\b/g, (_, stem: string, end: string) => `1 ${stem}${end === 'ies' ? 'y' : ''}`) }
}
