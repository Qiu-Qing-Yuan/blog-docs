/** 后台界面的用词：CMS 自带的中文是通用说法，这里换成本站的叫法。先整体替换，再逐条改 */
const RULES = [
  [/在线站点/g, '博客'],
  [/个条目/g, '项内容'],
  [/条目内容/g, '内容'],
  [/条目/g, '内容'],
  [/资源/g, '图片'],
  [/集合/g, '栏目'],
  [/别名/g, '网址名'],
  [/父文件夹/g, '所在文件夹'],
  [/您/g, '你']
]

const EXACT = {
  collections: '栏目',
  files: '页面和设置',
  assets: '图片',
  all_assets: '全部图片',
  global_assets: '上传的图片',
  view_on_live_site: '在博客上查看',
  visit_live_site: '打开博客',
  live_site: '打开博客',
  create_entry_or_assets: '新建',
  create_entry_title: '新建{$name}',
  create_new_entry: '写第一条',
  no_entries_created: '这里还是空的。',
  loading_site_data: '正在读取文章和设置……',
  signing_in: '正在登录 GitHub……',
  loading_cms_config: '正在打开后台……',
  search_placeholder_all: '搜索',
  search_placeholder_contents: '搜索文章、日志和设置',
  search_placeholder_assets: '搜索图片',
  add_x: '新建{$name}',
  edit_x: '修改{$name}',
  entry_parent_folder: '文件夹',
  show_preview: '显示成稿预览',
  duplicate: '复制一份',
  entry_validation_errors: '.input {$count :integer} .match $count * {{还有 {$count} 处没填好，改完再保存。}}',
  show_errors: '看看是哪些',
  'saving_entry.error.description': '没有保存成功，原因是：',
  confirm_deleting_this_entry: '删除后博客上也会消失，相关的评论和浏览量不会一起删。确定删除吗？',
  'validation.value_missing': '这一项还没填。',
  'validation.type_mismatch.url': '网址要以 https:// 开头。',
  'entry_sidebar.validation.title': '检查',
  'entry_sidebar.validation.validate': '重新检查',
  'entry_sidebar.validation.placeholder': '点一下按钮，看看有没有漏填的。',
  'entry_sidebar.validation.no_errors_found': '都填好了。',
  'entry_sidebar.history.title': '修改历史',
  'entry_sidebar.slug.title': '网址',
  'entry_sidebar.backlinks.title': '哪些内容用到它',
  'entry_sidebar.backlinks.no_entries': '还没有内容用到它。'
}

export function reword(json) {
  const words = JSON.parse(json)
  const missing = []
  const swap = (value) => {
    if (typeof value === 'string') return RULES.reduce((text, [from, to]) => text.replace(from, to), value)
    return Array.isArray(value) ? value.map(swap) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, v]) => [key, swap(v)])) : value
  }
  const out = swap(words)
  for (const [key, text] of Object.entries(EXACT)) {
    const parts = key.split('.')
    const last = parts.pop()
    const at = parts.reduce((o, part) => o?.[part], out)
    if (typeof at?.[last] === 'string') at[last] = text
    else missing.push(key)
  }
  return { text: JSON.stringify(out), missing }
}
