# 城市库的来源

`cities.json` 收录约 6000 座城市，格式是 `{ 国家: [中文名, 英文名, 纬度, 经度][] }`，每个国家内按人口从多到少排列。
它由下面两份数据筛选、合并而成，坐标保留两位小数：

- [@winrisef/world-cities](https://www.npmjs.com/package/@winrisef/world-cities) 0.1.138，[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)，其中包含 Countries States Cities Database、OpenStreetMap 贡献者等来源
- [GeoNames](https://www.geonames.org/)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，经由 all-the-cities 3.1.0，用来补人口和核对坐标

来访统计用的 `src/data/regions.json` 也由它生成：每个国家、中国每个省取一个代表位置，共 292 个，格式是 `{ 代码: [中文名, 英文名, 纬度, 经度] }`。

按 ODbL 的要求，`cities.json` 和 `regions.json` 本身也以 ODbL 1.0 提供。

星表和星官连线在 `src/data/sky.json`，取自 [d3-celestial](https://github.com/ofrohn/d3-celestial) 0.7.35（BSD 3-Clause，© 2015 Olaf Frohn），其中中国传统星官来自 [Stellarium](https://github.com/Stellarium/stellarium)。

星图页用的数据在 `src/data/stars/`，同样取自 d3-celestial 0.7.35：`stars.bin` 是星等 7.25 以内的 20064 颗恒星（出自依巴谷星表的扩展版 [XHIP](http://cdsarc.u-strasbg.fr/viz-bin/Cat?V/137D)），每颗 6 字节，依次是赤经（0 到 65535 对应一整圈）、赤纬（±32767 对应 ±90 度）、星等（(星等 + 1.5) × 28）和色指数（(B−V + 0.4) × 100）；`figures.json` 是 312 个中国星官的名字、位置和连线，以及最亮的 186 颗星的名字，角度都乘以 10；`milkyway.webp` 是银河的轮廓（Jose R. Vieira 的 [Milky Way Outline Catalog](http://www.skymap.com/milkyway_cat.htm)），等距圆柱投影，左边是赤经 180 度。行星位置用 [JPL 的近似轨道根数](https://ssd.jpl.nasa.gov/planets/approx_pos.html)计算。

海岸线来自 [Natural Earth](https://www.naturalearthdata.com/)（公有领域），经由 world-atlas。
