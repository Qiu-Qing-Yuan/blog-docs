/**
 * 对 Sveltia CMS 的小改动，都没有对应的配置项。升级 CMS 后若找不到这段代码，只给出提醒，不影响博客构建。
 * 改动里用到的 globalThis.cmsHooks 定义在 src/admin/hooks.ts。
 */
import { reword } from './cms-words.mjs'

const PATCHES = [
  {
    // CMS 只列出直接放在这一层的文件，而本站文章都在子文件夹里，总目录和“运维”点开都会是空的
    name: '文件夹列出里面的全部文章',
    rule: /(return (\w+)\?(\w+)\?(\w+)===2:\4<=2:)\4===1/g,
    to: (_all, head) => `${head}!0`
  },
  {
    // 正文编辑器里看到的就是成稿，预览窗格默认收起，需要时在菜单里打开；换存储名是为了让用过旧版后台的电脑也生效
    name: '默认收起预览',
    rule: /(["'`])entry-view\1(,\w+,\{defaults:\{showSecondPane:!0,showPreview:)!0/g,
    to: (_all, quote, rest) => `${quote}entry-view-2${quote}${rest}!1`
  },
  {
    // “网址”一栏（src/admin/address.ts）要读写正在编辑的草稿
    name: '取得正在编辑的草稿',
    rule: /(let (\w+)=\w+\(\)\.current;)(\2&&\(Object\.values\(\2\.currentValues\)\.forEach)/g,
    to: (_all, head, draft, tail) => `${head}globalThis.cmsHooks?.open(${draft});${tail}`
  },
  {
    // 网址已经在表单里填，不用再自动打开侧栏
    name: '不自动打开网址侧栏',
    rule: /(=(\w+)=>)(!!\2\?\.isNew&&\w+\(\2\)&&Object\.values\(\2\.slugEditor\))/g,
    to: (_all, head, _draft, tail) => `${head}!1&&${tail}`
  },
  {
    // 概览页的“接着写”要列出还没上线的草稿，构建时生成的清单里没有它们
    name: '取得全部内容',
    rule: /===([`'"])relation\1\)\{let\{current:\w+\}=([\w$]+),/g,
    to: (all) => all,
    append: (_all, _quote, store) => `\n;(globalThis.cmsHooks??={}).entries=()=>${store}.current;`
  },
  {
    // 分类和标签的文件放在文章目录的子文件夹里，CMS 查重时会把它们当成文章：网址叫 docker 就存不了，或者被悄悄改成 docker-1
    name: '查重不算分类和标签',
    rule: /(\.folderMap,(\w+),\(\)=>\{let [^;]{0,60};return )(\w+\?\[\.\.\.\w+,\.\.\.\w+\(\w+,\w+\)\]:\w+)/g,
    to: (_all, head, collection, list) => `${head}(${list}).filter(x=>!globalThis.cmsHooks?.outside(${collection},x))`
  },
  {
    name: '文件夹显示中文名',
    rule: /(\(\{collection:\w+,path:(\w+),indexEntry:\w+,summaryTemplate:\w+,locale:\w+\}\)=>\{let \w+=)([\w$]+\(\2\))/g,
    to: (_all, head, path, name) => `${head}globalThis.cmsHooks?.folder(${path})??${name}`
  },
  {
    name: '手机底栏也有概览',
    rule: /[\w$]+\.isSmallScreen\?\[\]:([\w$]+\.current\),[\w$]+=[\w$]+\(\(\)=>[\w$]+\([\w$]+\)\.filter\(\(\{newTab)/g,
    to: (_all, rest) => rest
  },
  {
    name: '概览排在最前',
    rule: /\.push\((\{key:`pages\/\$\{)/g,
    to: (_all, rest) => `.unshift(${rest}`
  },
  {
    // 表格里的日期用模板去掉了时分秒，点表头仍要能排序
    name: '带格式的列可以排序',
    rule: /(=\/\^\\\{\\\{\\s\*\(\?:fields\\\.\)\?\(\[\^\\s\|\{\}\]\+\)\\s\*)(\\\}\\\}\$\/)/g,
    to: (_all, head, tail) => `${head}(?:\\|[^{}]*)?${tail}`
  },
  {
    // 草稿不会出现在博客上，“在博客上查看”点过去是 404
    name: '草稿没有博客网址',
    rule: /(=\(\{pathTemplate:\w+,dateFieldName:\w+,fields:\w+,collection:\w+,collectionFile:\w+,locale:\w+,slug:\w+,entryFilePath:\w+,content:(\w+),isIndexFile:\w+=!1\}\)=>\{)/g,
    to: (_all, head, content) => `${head}if(${content}?.draft===!0)return;`
  },
  {
    // 不然提交说明会写成“更新Files「docs/site.yml」”
    name: '设置文件的提交说明',
    rule: /(=(\w+)\?)([\w$]+\(\2,\{useSingular:!0\}\):(["'`])\4,\w+=\w+\(\),\w+=\w+\(\{commitType:)/g,
    to: (_all, head, collection, rest) => `${head}${collection}._type==="singleton"?"设置":${rest}`
  }
]

export function patchCms() {
  const counts = PATCHES.map(() => 0)
  let words = 0
  return {
    name: 'patch-cms',
    enforce: 'pre',
    transform(code, id) {
      const file = id.replaceAll('\\', '/')
      if (file.includes('@sveltia/cms/locales/zh-CN.json')) {
        const { text, missing } = reword(code)
        words++
        if (missing.length) console.warn(`后台用词里有 ${missing.length} 个键已经不存在：${missing.join('、')}，请检查 scripts/cms-words.mjs`)
        return { code: text, map: null }
      }
      if (!file.includes('@sveltia/cms/npm/')) return
      let out = code
      let tail = ''
      PATCHES.forEach(({ rule, to, append }, i) => {
        out = out.replace(rule, (...args) => {
          counts[i]++
          if (append) tail += append(...args)
          return to(...args)
        })
      })
      return out === code && !tail ? undefined : { code: out + tail, map: null }
    },
    buildEnd() {
      PATCHES.forEach(({ name }, i) => {
        if (counts[i] !== 1) console.warn(`后台补丁“${name}”没有生效（匹配到 ${counts[i]} 处），请检查 scripts/cms-patch.mjs`)
      })
      if (words !== 1) console.warn('后台用词没有替换，请检查 scripts/cms-patch.mjs 里的语言文件路径')
    }
  }
}
