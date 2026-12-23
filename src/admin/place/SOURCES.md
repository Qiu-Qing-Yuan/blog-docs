# 城市库的来源

`cities.json` 收录约 6000 座城市，格式是 `{ 国家: [中文名, 英文名, 纬度, 经度][] }`，每个国家内按人口从多到少排列。
它由下面两份数据筛选、合并而成，坐标保留两位小数：

- [@winrisef/world-cities](https://www.npmjs.com/package/@winrisef/world-cities) 0.1.138，[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)，其中包含 Countries States Cities Database、OpenStreetMap 贡献者等来源
- [GeoNames](https://www.geonames.org/)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，经由 all-the-cities 3.1.0，用来补人口和核对坐标

来访统计用的 `src/data/regions.json` 也由它生成：每个国家、中国每个省取一个代表位置，共 292 个，格式是 `{ 代码: [中文名, 英文名, 纬度, 经度] }`。

按 ODbL 的要求，`cities.json` 和 `regions.json` 本身也以 ODbL 1.0 提供。

星表和星官连线在 `src/data/sky.json`，取自 [d3-celestial](https://github.com/ofrohn/d3-celestial) 0.7.35（BSD 3-Clause，© 2015 Olaf Frohn），其中中国传统星官来自 [Stellarium](https://github.com/Stellarium/stellarium)。海岸线来自 [Natural Earth](https://www.naturalearthdata.com/)（公有领域），经由 world-atlas。
