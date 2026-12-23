/** 调色台的滑杆范围、天光的明暗范围和现成的配色；网页、检查对比度的脚本共用 */
export const ranges = {
  hue: { min: 0, max: 360 },
  dye: { min: 0, max: 1.7 },
  gilt: { min: 0, max: 360 },
  shine: { min: 0, max: 1.5 },
  /** 日出日落前后，浅色主题最多暗多少；深色主题深夜最暗、刚天黑时最亮 */
  dim: { light: 0.05, dark: [-0.014, 0.036] }
}

/** 传统的染纸和描线用色。k 是名字，后面四个数对应 --hue --dye --gilt --shine */
export const papers = [
  { zh: '磁青泥金', en: 'Indigo and gold', set: [262, 1, 82, 1] },
  { zh: '石绿描金', en: 'Malachite and gold', set: [172, 0.9, 88, 1] },
  { zh: '洒金朱笺', en: 'Vermilion and gold', set: [22, 1.45, 84, 1.15] },
  { zh: '绛紫藤黄', en: 'Plum and gamboge', set: [326, 1.15, 98, 1.25] },
  { zh: '茶褐铜绿', en: 'Tea and verdigris', set: [58, 0.95, 178, 0.95] },
  { zh: '天水银粉', en: 'Rainwash and silver', set: [226, 1.1, 230, 0.2] },
  { zh: '松墨朱砂', en: 'Pine soot and cinnabar', set: [262, 0.1, 34, 1.5] }
]
export const base = { hue: 262, dye: 1, gilt: 82, shine: 1 }
