/** 站点的固定信息；后台（src/admin）与博客共用，不依赖 Astro 环境 */
export const site = {
  title: '沉潜',
  tagline: 'Deep Dive into AI',
  description: '沉心潜研，探索人工智能前沿，记录学术思考与工程实践',
  origin: 'https://qiu-qing-yuan.github.io',
  base: '/blog-docs',
  repo: 'https://github.com/Qiu-Qing-Yuan/blog-docs',
  branch: 'main',
  walineServer: 'https://blog-storage-six.vercel.app/'
}

/** 论文笔记的两个评分，1 到 5 对应的说法 */
export const scores = {
  difficulty: ['入门', '基础', '进阶', '困难', '前沿'],
  rating: ['一般', '可读', '不错', '推荐', '必读']
}
