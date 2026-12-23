/** 改了网站就会坏的固定信息；后台（src/admin）与博客共用，不依赖 Astro 环境。能随意改的内容在 docs/site.yml */
export const site = {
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
export const scoresEn = {
  difficulty: ['Introductory', 'Basic', 'Intermediate', 'Hard', 'Cutting edge'],
  rating: ['Fair', 'Readable', 'Good', 'Recommended', 'Must read']
}
