/**
 * 对 Sveltia CMS 的两处小改动，都没有对应的配置项。升级 CMS 后若找不到这段代码，只给出提醒，不影响博客构建。
 */
const PATCHES = [
  {
    // 目录视图只列出当前目录的直接文件，而本站文章都在子目录里，总目录会显示为空；改成让总目录列出全部文章
    name: '总目录列出全部文章',
    rule: /(return (\w+)\?(\w+)\?(\w+)===2:\4<=2:)(\4===1)/g,
    to: (_all, head, _nested, base, _depth, tail) => `${head}!${base}||${tail}`
  },
  {
    // 正文编辑器里看到的就是成稿，预览窗格默认收起，需要时在菜单里打开；换存储名是为了让用过旧版后台的电脑也生效
    name: '默认收起预览',
    rule: /(["'`])entry-view\1(,\w+,\{defaults:\{showSecondPane:!0,showPreview:)!0/g,
    to: (_all, quote, rest) => `${quote}entry-view-2${quote}${rest}!1`
  }
]

export function patchCms() {
  const counts = PATCHES.map(() => 0)
  return {
    name: 'patch-cms',
    transform(code, id) {
      if (!id.includes('@sveltia/cms/npm/')) return
      let out = code
      PATCHES.forEach(({ rule, to }, i) => { out = out.replace(rule, (...args) => { counts[i]++; return to(...args) }) })
      return out === code ? undefined : { code: out, map: null }
    },
    buildEnd() {
      PATCHES.forEach(({ name }, i) => {
        if (counts[i] !== 1) console.warn(`后台补丁“${name}”没有生效（匹配到 ${counts[i]} 处），请检查 scripts/cms-patch.mjs`)
      })
    }
  }
}
