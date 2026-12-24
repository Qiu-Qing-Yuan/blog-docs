/** 后台的表单定义：字段要与 src/content.config.ts 保持一致 */
import type { CmsConfig, Field } from '@sveltia/cms'
import { scores, site } from '../lib/site-info'
import type { Column } from './forms'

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

/** 中英并排的一段文字；short 是名字这样的短文字，long 可以分段 */
const words = (name: string, label: string, options: { hint?: string; required?: boolean; short?: boolean; long?: boolean } = {}) =>
  ({ name, label, widget: 'words', required: false, ...options }) as unknown as Field
/** 一组格子，控件在 forms.ts */
const panel = (name: string, label: string, columns: Column[], hint?: string) => ({ name, label, hint, columns, widget: 'panel', required: false }) as unknown as Field
/** 可以增删和排序的列表；tight 是一行排完的短项目 */
const rows = (name: string, label: string, unit: string, columns: Column[], options: { hint?: string; tight?: boolean } = {}) =>
  ({ name, label, unit, columns, widget: 'rows', required: false, ...options }) as unknown as Field

const link = (span: number): Column => ({ key: 'link', label: '网址', span, placeholder: 'https:// 或站内的 /about/' })
const pageLinks = (name: string, label: string, hint: string) => rows(name, label, '链接', [
  { key: 'name.zh', label: '名称', span: 4 }, { key: 'name.en', label: '英文名称', span: 3 }, link(5)
], { tight: true, hint })

/** 分类和标签的定义文件；名称保存在 name 字段，文章里引用的就是它 */
const taxonomy = (name: string, label: string, icon: string, folder: string) => ({
  name, label, icon,
  label_singular: label,
  folder: `${POSTS}/${folder}`,
  identifier_field: 'name',
  summary: '{{name}}',
  sortable_fields: { fields: ['name', 'order'], default: { field: 'name' } },
  table_columns: [{ field: '_summary', label: '名称' }, 'nameEn', 'description', 'order'],
  slug: { template: '{{name}}', editable: false },
  editor: { preview: false },
  fields: [
    { name: 'name', label: '名称', hint: '文章引用的就是这个名称，用过之后不要改名。' },
    { name: 'description', label: '说明', required: false, hint: `显示在${label}页上。` },
    { name: 'nameEn', label: '英文名称', required: false, hint: '读者把界面切成英文时显示。不填就显示原名。' },
    { name: 'descriptionEn', label: '英文说明', required: false },
    { name: 'order', label: '排序', widget: 'number', value_type: 'int', required: false }
  ]
})

/** 文章文件夹在后台里显示的名字；没写的显示原名。文件夹名是网址的一部分，不能改 */
export const folders = {
  ai: 'AI', 'ai/nlp': 'NLP', 'design-pattern': '设计模式', devops: '运维', 'devops/docker': 'Docker', 'devops/gitlab': 'GitLab',
  'devops/nginx': 'Nginx', 'devops/redis': 'Redis', linux: 'Linux', mysql: 'MySQL', node: 'Node.js', nuxt: 'Nuxt', other: '其他'
}

/** 提交说明里的名字：文章取标题，分类和标签取名称，站点信息取文件路径 */
const title = "{{fields.title | default('{{fields.name}}') | default('{{path}}')}}"

export const config = {
  load_config_file: false,
  app_title: '沉潜 · 内容后台',
  site_url: `${site.origin}${site.base}`,
  display_url: `${site.origin}${site.base}/`,
  logo: { src: `${site.base}/icons/avatar-192.png` },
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
  editor: { assistant: false },
  collections: [
    {
      name: 'posts',
      label: '文章',
      label_singular: '文章',
      icon: 'edit_note',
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
      table_columns: [
        { field: '_summary', label: '标题' },
        { field: "{{sticky | ternary('置顶 ', '')}}{{paper.title | ternary('论文', '')}}", label: '标记' },
        'category', 'tag',
        { field: "{{date | date('YYYY-MM-DD')}}", label: '发布时间' }
      ],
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
            { name: 'title', label: '标题' },
            { name: 'address', label: '网址', widget: 'address', required: false } as unknown as Field,
            pick('category', '分类', 'categories', '第一个决定封面的底色。', true),
            pick('tag', '标签', 'tags', '', false),
            { name: 'draft', label: '草稿', widget: 'boolean', required: false, hint: '不会出现在博客上，但在公开的 GitHub 仓库里仍能看到。' },
            {
              name: 'body',
              label: '正文',
              widget: 'document',
              hint: '在空行按“/”插入图片、表格、代码等内容，截图可以直接粘贴。“摘要分隔”以上的内容会显示在文章列表里。'
            }
          ]
        },
        {
          name: 'settings',
          label: '发布设置',
          fields: [
            { name: 'date', label: '发布时间', widget: 'datetime', format: 'YYYY-MM-DD HH:mm:ss', default: '{{now}}' },
            { name: 'description', label: '摘要', widget: 'text', required: false, hint: '用于搜索引擎和分享。不填就自动取正文开头。' },
            { name: 'titleEn', label: '英文标题', required: false, hint: '读者把界面切成英文时显示。不填就显示中文标题。' },
            { name: 'descriptionEn', label: '英文摘要', widget: 'text', required: false },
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
    {
      name: 'log',
      label: '日志',
      label_singular: '日志',
      icon: 'menu_book',
      folder: 'docs/log',
      identifier_field: 'date',
      summary: "{{draft | ternary('［草稿］', '')}}{{date | date('YYYY-MM-DD HH:mm')}}　{{body | truncate(40)}}",
      slug: { template: "{{date | date('YYYY-MM-DD-HHmm')}}", editable: false },
      preview_path: 'log/#{{slug}}',
      sortable_fields: { fields: ['date'], default: { field: 'date', direction: 'descending' } },
      view_filters: [{ label: '草稿', field: 'draft', pattern: true }],
      view_groups: [{ label: '年份', field: 'date', pattern: '\\d{4}' }],
      editor: { preview: false },
      fields: [
        { name: 'body', label: '正文', widget: 'document', plain: true, brief: true, hint: '写几句话，照片可以直接粘贴；连着放几张会排成一行。' },
        { name: 'place', label: '在哪里', widget: 'place', required: false, hint: '填了城市，海图上会自动点亮它。只公开到城市，不会记录具体位置。' },
        { name: 'sea', label: '今天的海况', widget: 'sea', required: false, hint: '借航海的说法记心情：风平浪静，还是惊涛骇浪。' },
        { name: 'date', label: '时间', widget: 'datetime', format: 'YYYY-MM-DD HH:mm:ss', default: '{{now}}' },
        { name: 'draft', label: '草稿', widget: 'boolean', required: false, hint: '不会出现在博客上，但在公开的 GitHub 仓库里仍能看到。' }
      ]
    },
    taxonomy('categories', '分类', 'category', '_categories'),
    taxonomy('tags', '标签', 'sell', '_tags')
  ],
  singletons: [
    {
      name: 'site',
      label: '站点设置',
      icon: 'tune',
      file: 'docs/site.yml',
      editor: { preview: false },
      field_groups: [
        {
          name: 'basic',
          label: '站点',
          fields: [
            words('title', '站名', { required: true, short: true, hint: '首页的大字、浏览器标签和分享图都用它。两个字的效果最好。' }),
            { name: 'tagline', label: '首页海里的英文', required: false, hint: '沿着波浪写的那行字。' },
            words('description', '一句话介绍', { required: true, hint: '显示在首页，也用于搜索引擎。' }),
            words('motto', '签名', { hint: '显示在页脚。' }),
            words('quote', '首页引文', { hint: '右上角的竖排文字，在逗号处换行。' })
          ]
        },
        {
          name: 'links',
          label: '导航和页脚',
          fields: [
            rows('nav', '导航', '页面', [
              { key: 'page', label: '页面', kind: 'select', span: 4, options: [['article', '文章'], ['isles', '群岛'], ['stars', '星图'], ['log', '日志'], ['atlas', '海图'], ['visits', '来访'], ['me', '个人简介'], ['about', '关于'], ['category', '分类'], ['tag', '标签'], ['timeline', '时间轴']] },
              { key: 'name.zh', label: '显示的名称', span: 4 }, { key: 'name.en', label: '英文名称', span: 4 }
            ], { tight: true, hint: '从左到右的顺序。没有日志时，“日志”会自动隐藏。' }),
            pageLinks('links', '页脚链接', ''),
            pageLinks('tools', '学术工具', '显示在页脚。')
          ]
        },
        {
          name: 'look',
          label: '外观和功能',
          fields: [
            panel('look', '访客第一次打开时的样子', [
              { key: 'paper', label: '配色', kind: 'paper' },
              { key: 'light', label: '明暗', kind: 'select', span: 6, options: [['auto', '跟随访客当地的太阳'], ['off', '跟随访客的系统设置']] },
              { key: 'weather', label: '首页的天气', kind: 'select', span: 6, options: [['auto', '跟随访客当地的天气'], ['off', '不显示']] }
            ], '访客自己调过以后，以访客的选择为准。'),
            panel('features', '功能', [
              { key: 'ship', label: '海面上的船', kind: 'switch', hint: '首页和个人简介都有。' },
              { key: 'visits', label: '来访统计', kind: 'switch', hint: '关掉后不再计数，来访页和入口也会隐藏。已有的数字会保留。' },
              { key: 'comments', label: '评论', kind: 'switch', hint: '关掉后所有页面都不显示评论区。已有的评论会保留。' }
            ])
          ]
        },
        {
          name: 'texts',
          label: '页面文字',
          fields: [
            {
              name: 'pages', label: '各个页面的标题和说明', widget: 'texts', required: false,
              note: '大括号里的 {count} 会换成数量，请原样保留。',
              groups: [
                ['papers', '首页：论文笔记'], ['notes', '首页：工程笔记'], ['article', '文章'], ['category', '分类'], ['tag', '标签'], ['timeline', '时间轴'],
                ['log', '日志'], ['isles', '群岛'], ['stars', '星图'], ['atlas', '海图'], ['visits', '来访'], ['lost', '网址不存在时']
              ],
              columns: [
                { key: 'title.zh', label: '标题', span: 6 }, { key: 'title.en', label: '英文标题', span: 6 },
                { key: 'intro.zh', label: '说明', kind: 'long', span: 6 }, { key: 'intro.en', label: '英文说明', kind: 'long', span: 6 }
              ]
            }
          ]
        }
      ]
    },
    {
      name: 'profile',
      label: '个人简介',
      icon: 'sailing',
      file: 'docs/profile.yml',
      preview_path: 'me/',
      editor: { preview: false },
      field_groups: [
        {
          name: 'self',
          label: '自我介绍',
          fields: [
            words('name', '名字', { required: true, short: true }),
            { name: 'avatar', label: '头像', widget: 'picture', required: false, hint: '也显示在页头。' } as unknown as Field,
            words('line', '名字下面的一句话'),
            words('intro', '自我介绍', { long: true, hint: '可以分几段，段落之间空一行。' }),
            rows('interests', '关注的方向', '方向', [{ key: 'zh', label: '方向', span: 6 }, { key: 'en', label: '英文', span: 6 }], { tight: true }),
            words('ending', '海底的一句话', { hint: '潜到页面最深处看到的话。' })
          ]
        },
        {
          name: 'works',
          label: '作品',
          fields: [
            rows('projects', '造过的东西', '作品', [
              { key: 'name', label: '名称', span: 8 }, { key: 'year', label: '年份', span: 4 },
              { key: 'text.zh', label: '介绍', kind: 'long', span: 6 }, { key: 'text.en', label: '英文介绍', kind: 'long', span: 6 },
              { key: 'link', label: '网址', span: 6 }, { key: 'code', label: '代码', span: 6 },
              { key: 'tools', label: '用到的技术', span: 12 },
              { key: 'image', label: '图片', kind: 'image', hint: '不选就按名称生成一张等深线图。' }
            ])
          ]
        },
        {
          name: 'path',
          label: '经历和联系方式',
          fields: [
            rows('milestones', '经历', '经历', [
              { key: 'date', label: '时间，如 2024-05', span: 3 }, { key: 'text.zh', label: '做了什么', span: 5 }, { key: 'text.en', label: '英文', span: 4 }
            ], { tight: true, hint: '求学、工作、发表都可以写，会按时间从新到旧排。时间写到年、月或日都行。' }),
            rows('contacts', '联系方式', '联系方式', [
              { key: 'name', label: '名称，如 GitHub', span: 5 }, { key: 'link', label: '网址，或 mailto: 加邮箱', span: 7 }
            ], { tight: true, hint: '写在这里的内容所有人都能看到。' })
          ]
        }
      ]
    },
    {
      name: 'voyage',
      label: '足迹',
      icon: 'explore',
      file: 'docs/voyage.yml',
      editor: { preview: false },
      fields: [
        { name: 'places', label: '城市', widget: 'voyage', required: false, hint: '改完记得点保存。日志里填过的城市会自动出现在海图上，不用在这里重复添加。' }
      ]
    },
    {
      name: 'about',
      label: '关于页',
      icon: 'article',
      file: 'docs/about.md',
      fields: [
        { name: 'title', label: '标题' },
        { name: 'description', label: '简介', hint: '显示在标题下面，也用于搜索引擎。' },
        { name: 'body', label: '正文', widget: 'document', plain: true }
      ]
    },
    {
      name: 'about-en',
      label: '关于页（英文）',
      icon: 'article',
      file: 'docs/about.en.md',
      fields: [
        { name: 'title', label: '标题' },
        { name: 'description', label: '简介', hint: '读者把界面切成英文时，显示在标题下面。' },
        { name: 'body', label: '正文', widget: 'document', plain: true }
      ]
    },
    {
      name: 'english',
      label: '英文翻译',
      icon: 'translate',
      file: 'docs/en.yml',
      editor: { preview: false },
      fields: [
        { name: 'posts', label: '老文章的英文标题和摘要', widget: 'translations', required: false, hint: '新文章的英文写在文章自己的“发布设置”里。老文章写在这里，是为了不改动它们的“最后更新”日期。' }
      ]
    }
  ]
} as unknown as CmsConfig
