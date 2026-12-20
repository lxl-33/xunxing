# 撒哈拉沙面

以下摄影测量材质由 ambientCG 提供，采用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 授权。使用 1K-JPG 包中的原始文件。

- [Ground090](https://ambientcg.com/a/Ground090) 的 Color 与 NormalGL 用于近景砂砾色差及凹凸细节，对应 sand-color.jpg 和 sand-normal.jpg。

沙丘坡度、曲率、地形高度与观测距离由 `scripts/render-sahara.cjs` 生成。8K 几何贴图按有效地面覆盖率下采样为 4K，保留沙脊轮廓。

# 樱花小镇

五段透明岸景原画由 OpenAI 图像生成工具绘制，位于 artwork/terrain/sakura。运行
`node scripts/render-sakura.cjs` 烘焙全景，再用
`node scripts/render-terrain-previews.cjs sakura` 更新选择器预览。
两档纹理的地平线都在第 512 行，湖面从第 630 行开始。西侧瀑布的水流坐标以
8192 像素版为准，如移动汤屋原画，需同步调整 terrain-light.ts 中的 cascade。

# 长江暮色

四段水墨江岸和小舟原画由 OpenAI 图像生成工具绘制，位于 artwork/terrain/yangtze。
场景取意苏轼笔下的赤壁。运行 `node scripts/render-yangtze.cjs` 拼接远岸并打包扁舟，
再用 `node scripts/render-terrain-previews.cjs yangtze` 更新预览。远岸水线位于第 528 行。
扁舟和远帆的独立透明图层放在第 608 行以下，由 terrain-light.ts 的 riverSurface 处理水面及倒影。
运行 `node scripts/render-current.cjs` 生成无缝水波材质 current.webp，RG 存两轴斜率，B 存波高。
江心视点以下是向东流动的连续水面。月亮由星图根据观测地和时刻绘制。

# 草原木屋

四段草原原画及俯视草地材质由 OpenAI 图像生成工具绘制，位于 artwork/terrain/meadow。
运行 `node scripts/render-meadow.cjs` 拼接山脊，生成全景及无缝草地材质，
再用 `node scripts/render-terrain-previews.cjs cabin` 更新预览。木屋、营火位置和小径与
terrain-light.ts 的 meadow 函数对应，移动原画时需同步调整。
