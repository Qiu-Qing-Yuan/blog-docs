/** 示例数据：只在本地开发、并且还没有真实来访时显示，不会进入正式构建 */
const text = 'CN-ZJ 86 CN-BJ 64 CN-GD 58 CN-SH 51 CN-JS 37 CN-SC 29 CN-HB 24 CN-SN 17 CN-HK 15 CN-FJ 13 CN-SD 12 CN-HN 10 CN-LN 7 CN-YN 6 CN-TW 6 CN-XJ 3 US 41 JP 27 SG 19 DE 14 GB 12 CA 9 FR 8 KR 8 AU 7 NL 5 IN 5 SE 3 BR 3 CH 3 NZ 2 ZA 1 IS 1 CL 1 ZZ 21'.split(' ')
const regions: Record<string, number> = {}
for (let i = 0; i < text.length; i += 2) regions[text[i]] = Number(text[i + 1])
export default {
  regions,
  days: [6, 9, 12, 8, 5, 7, 14, 18, 16, 21, 17, 11, 9, 15, 22, 28, 31, 26, 19, 14, 18, 24, 33, 38, 29, 23, 20, 27, 35, 19],
  hours: [14, 8, 5, 3, 2, 3, 6, 12, 24, 38, 46, 41, 29, 33, 44, 48, 42, 35, 28, 31, 43, 52, 45, 27]
}
