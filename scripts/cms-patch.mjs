/**
 * Sveltia CMS 的目录视图只列出当前目录的直接文件，而本站文章都在子目录里，总目录会显示为空，且没有配置项可改。
 * 这里改掉那一处判断，让总目录列出全部文章。升级 CMS 后若找不到这段代码，只给出提醒，不影响博客构建。
 */
const RULE = /(return (\w+)\?(\w+)\?(\w+)===2:\4<=2:)(\4===1)/g

export function listAllAtRoot() {
  let count = 0
  return {
    name: 'cms-list-all-at-root',
    transform(code, id) {
      if (!id.includes('@sveltia/cms/npm/') || !RULE.test(code)) return
      RULE.lastIndex = 0
      return { code: code.replace(RULE, (_all, head, _nested, base, _depth, tail) => { count++; return `${head}!${base}||${tail}` }), map: null }
    },
    buildEnd() {
      if (count !== 1) console.warn(`后台总目录的补丁没有生效（匹配到 ${count} 处），请检查 scripts/cms-patch.mjs`)
    }
  }
}
