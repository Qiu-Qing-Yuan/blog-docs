/** 示例数据：只在本地开发、并且还没有真实内容时显示，不会进入正式构建 */
import type { Spot } from './geo'
import type { Kind, Log } from './voyage'
import { withBase } from './site'

const at = (city: string, country: string, lat: number, lon: number): Spot => ({ city, country, lat, lon })
const hangzhou = at('杭州', '中国', 30.25, 120.21)
const kyoto = at('京都', '日本', 35.01, 135.77)
const place = (spot: Spot, kind: Kind, dates: string[], note = '') => ({ ...spot, kind, dates, note, photos: [] as string[] })

export const samplePlaces = [
  place(at('北京', '中国', 39.91, 116.4), 'lived', ['2018-09'], '在这里读了四年书。'),
  place(hangzhou, 'lived', ['2022-07']),
  place(at('厦门', '中国', 24.48, 118.09), 'visited', ['2019-05']),
  place(at('敦煌', '中国', 40.14, 94.66), 'visited', ['2020-08'], '夜里在沙丘上看了银河。'),
  place(at('大理', '中国', 25.69, 100.13), 'visited', ['2021-10', '2024-02']),
  place(at('香港', '中国', 22.31, 114.18), 'visited', ['2023-03']),
  place(at('清迈', '泰国', 18.79, 98.98), 'visited', ['2023-11']),
  place(at('新加坡', '新加坡', 1.29, 103.85), 'visited', ['2024-06']),
  place(at('巴黎', '法国', 48.86, 2.35), 'visited', ['2025-05']),
  place(at('里斯本', '葡萄牙', 38.73, -9.15), 'visited', ['2025-05-19'], '走到了欧洲大陆最西边。'),
  place(at('雷克雅未克', '冰岛', 64.14, -21.9), 'wish', []),
  place(at('乌斯怀亚', '阿根廷', -54.81, -68.32), 'wish', []),
  place(at('皇后镇', '新西兰', -45.03, 168.66), 'wish', [])
]

const entry = (time: string, sea: number, text: string, spot?: Spot): Log => {
  const id = time.replace('T', '-').replace(':', '')
  const paragraphs = text.split('\n')
  return { id, url: withBase(`/log/#${id}`), date: new Date(`${time}:00Z`), sea, place: spot, draft: false, text: paragraphs.join(' '), html: paragraphs.map((p) => `<p>${p}</p>`).join('') }
}
export const sampleLogs = () => [
  entry('2026-12-20T22:40', 1, '这是一条示例日志。写下一句话，选个城市，再标一下今天的海况，就是一条动态。', hangzhou),
  entry('2026-11-08T17:05', 0, '清水寺的枫叶红透了，下山时天刚好黑。\n住处楼下有家很小的书店，待到打烊才走。', kyoto),
  entry('2026-09-14T01:20', 7, '训练到一半显存炸了，查了一晚上，最后发现是数据里混进一条超长的样本。', hangzhou),
  entry('2026-07-02T08:15', 3, '早起跑了五公里，江边的风很大。', hangzhou),
  entry('2026-03-28T20:30', 5, '论文被拒，三个审稿人里两个没看懂第四节，说明第四节确实没写清楚。重写。'),
  entry('2025-12-31T23:50', 2, '这一年读完四十一篇论文，写了九篇笔记。明年少读一点，多写一点。', hangzhou)
]
