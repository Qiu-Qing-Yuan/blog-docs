/** 后台的表单定义：字段要与 src/content.config.ts 保持一致 */
import type { CmsConfig, Field } from '@sveltia/cms'
import { scores, site } from '../lib/site-info'

const POSTS = 'docs/posts'
const UPLOADS = 'images/uploads'

const pick = (name: string, label: string, collection: string, hint: string, required: boolean): Field => ({
  name, label, hint, required, collection,
  widget: 'relation',
  multiple: true,
  value_field: 'name',
  search_fields: ['name', 'description'],
  display_fields: ['name']
})

const score = (name: string, label: string, options: string[]): Field => ({
  name, label, required: false,
  widget: 'select',
  options: options.map((text, i) => ({ label: `${i + 1} · ${text}`, value: i + 1 }))
})

const links = (name: string, label: string): Field => ({
  name, label,
  label_singular: '链接',
  widget: 'list',
  summary: '{{fields.name}}',
  fields: [
    { name: 'name', label: '名称' },
    { name: 'link', label: '网址', type: 'url' }
  ]
})

/** 分类和标签的定义文件；名称保存在 name 字段，文章里引用的就是它 */
const taxonomy = (name: string, label: string, folder: string) => ({
  name, label,
  label_singular: label,
  folder: `${POSTS}/${folder}`,
  identifier_field: 'name',
  summary: '{{name}}',
  sortable_fields: { fields: ['name', 'order'], default: { field: 'name' } },
  slug: { template: '{{name}}', editable: false },
  editor: { preview: false },
  fields: [
    { name: 'name', label: '名称', hint: '文章引用的就是这个名称，用过之后不要改名。' },
    { name: 'description', label: '说明', required: false, hint: `显示在${label}页上。` },
    { name: 'order', label: '排序', widget: 'number', value_type: 'int', required: false }
  ]
})

/** 提交说明里的名字：文章取标题，分类和标签取名称，站点信息取文件路径 */
const title = "{{fields.title | default('{{fields.name}}') | default('{{path}}')}}"

export const config = {
  load_config_file: false,
  app_title: '沉潜 · 内容后台',
  site_url: `${site.origin}${site.base}`,
  display_url: `${site.origin}${site.base}/`,
  logo: { src: `${site.base}/images/logo.png` },
  theme: {
    colors: {
      // 与 src/styles/tokens.css 的 --mark、--sea-4 对应，其余颜色在 theme.css 里直接引用变量
      accent: { light: '#7d5a1c', dark: '#d6ba87' },
      neutral: '#4b5a85',
      background: { light: '#121a30', dark: '#0a0f1c' }
    },
    fonts: {
      body: "'Chenqian Text', 'PingFang SC', 'HarmonyOS Sans SC', 'MiSans', 'Microsoft YaHei', 'Noto Sans SC', sans-serif",
      monospace: "'JetBrains Mono', 'Cascadia Code', Consolas, 'PingFang SC', 'Microsoft YaHei', monospace"
    }
  },
  backend: {
    name: 'github',
    repo: new URL(site.repo).pathname.slice(1),
    branch: site.branch,
    base_url: 'https://decap-oauth.qiuqingyuan1127.workers.dev',
    // 仓库是公开的，不需要私有仓库的权限；登录服务目前仍会固定申请全部仓库
    auth_scope: 'public_repo',
    commit_messages: {
      create: `content: 新增{{collection}}「${title}」`,
      update: `content: 更新{{collection}}「${title}」`,
      delete: `content: 删除{{collection}}「${title}」`,
      uploadMedia: 'content: 上传图片 {{path}}',
      updateMedia: 'content: 更新图片 {{path}}',
      deleteMedia: 'content: 删除图片 {{path}}'
    }
  },
  media_folder: `public/${UPLOADS}`,
  public_folder: `${site.base}/${UPLOADS}`,
  media_libraries: {
    all: {
      slugify_filename: true,
      transformations: {
        raster_image: { format: 'webp', quality: 86, width: 2048, height: 2048 },
        svg: { optimize: true }
      }
    }
  },
  output: { omit_empty_optional_fields: true },
  collections: [
    {
      name: 'posts',
      label: '文章',
      label_singular: '文章',
      folder: POSTS,
      nested: { subfolders: false },
      meta: { path: {} },
      filter: { field: 'title', pattern: '.+' },
      summary: "{{draft | ternary('［草稿］', '')}}{{title}}",
      slug: {
        editable: ['create'],
        hint: '网址里的英文名，例如 attention-is-all-you-need。发布后不能再改，否则评论和浏览量会对不上。',
        pattern: ['^[a-z0-9]+(-[a-z0-9]+)*$', '只能用小写字母、数字和连字符']
      },
      preview_path: 'posts/{{slug | post_url}}',
      sortable_fields: { fields: ['date', 'title'], default: { field: 'date', direction: 'descending' } },
      table_columns: [{ field: '_summary', label: '标题' }, 'category', 'date'],
      view_filters: [
        { label: '草稿', field: 'draft', pattern: true },
        { label: '论文笔记', field: 'paper.title', pattern: '.+' },
        { label: '置顶', field: 'sticky', pattern: '\\d' }
      ],
      view_groups: [
        { label: '年份', field: 'date', pattern: '\\d{4}' },
        { label: '分类', field: 'category' }
      ],
      field_groups: [
        {
          name: 'content',
          label: '内容',
          fields: [
            { name: 'title', label: '标题', hint: '还要在“别名”里填网址名；手机上点右上角菜单可以找到。' },
            pick('category', '分类', 'categories', '第一个决定封面的底色。', true),
            pick('tag', '标签', 'tags', '', false),
            { name: 'draft', label: '草稿', widget: 'boolean', required: false, hint: '不会出现在博客上，但在公开的 GitHub 仓库里仍能看到。' },
            {
              name: 'body',
              label: '正文',
              widget: 'richtext',
              modes: ['raw', 'rich_text'],
              hint: '`<!-- more -->` 之前的内容会作为列表摘要；公式写在 `$...$` 或 `$$...$$` 里；图片可以直接粘贴。旧文章请用源码模式编辑，可视化模式会改写代码块和列表的格式。'
            }
          ]
        },
        {
          name: 'settings',
          label: '发布设置',
          fields: [
            { name: 'date', label: '发布时间', widget: 'datetime', format: 'YYYY-MM-DD HH:mm:ss', default: '{{now}}' },
            { name: 'description', label: '摘要', widget: 'text', required: false, hint: '用于搜索引擎和分享。不填就自动取正文开头。' },
            { name: 'sticky', label: '置顶顺序', widget: 'number', value_type: 'int', min: 1, required: false, hint: '填数字会排在首页前面，数字越小越靠前。不置顶就留空。' }
          ]
        },
        {
          name: 'paper-info',
          label: '论文信息',
          fields: [
            {
              name: 'paper',
              label: '论文',
              widget: 'object',
              required: false,
              hint: '添加后，这篇文章会归入“论文笔记”。',
              fields: [
                { name: 'title', label: '论文标题' },
                { name: 'authors', label: '作者', required: false },
                { name: 'venue', label: '会议或期刊', required: false, hint: '例如 NeurIPS、ACL。' },
                { name: 'year', label: '年份', widget: 'number', value_type: 'int', min: 1950, required: false },
                { name: 'pdf', label: '论文链接', type: 'url', required: false },
                { name: 'code', label: '代码链接', type: 'url', required: false }
              ]
            },
            score('difficulty', '难度', scores.difficulty),
            score('rating', '推荐度', scores.rating)
          ]
        }
      ]
    },
    taxonomy('categories', '分类', '_categories'),
    taxonomy('tags', '标签', '_tags')
  ],
  singletons: [
    {
      name: 'profile',
      label: '站点信息',
      file: 'docs/profile.yml',
      editor: { preview: false },
      fields: [
        { name: 'author', label: '名称' },
        { name: 'motto', label: '签名', hint: '显示在页脚。' },
        { name: 'quote', label: '首页引文', required: false, hint: '首页右上角的竖排文字。' },
        links('socialLinks', '页脚链接'),
        links('tools', '学术工具')
      ]
    },
    {
      name: 'about',
      label: '关于页',
      file: 'docs/about.md',
      fields: [
        { name: 'title', label: '标题' },
        { name: 'description', label: '简介', hint: '显示在标题下面，也用于搜索引擎。' },
        { name: 'body', label: '正文', widget: 'richtext', modes: ['raw', 'rich_text'] }
      ]
    }
  ]
} as unknown as CmsConfig
