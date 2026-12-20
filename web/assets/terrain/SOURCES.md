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

原画和江滩卵石材质由 OpenAI 图像生成工具绘制，位于 artwork/terrain/yangtze。
场景取意三峡，并非实测地形。运行 `node scripts/render-yangtze.cjs` 生成远岸、渡船和近岸材质，
再用 `node scripts/render-terrain-previews.cjs yangtze` 更新预览。远岸水线位于第 528 行。

# 草原木屋

四段草原原画及俯视草地材质由 OpenAI 图像生成工具绘制，位于 artwork/terrain/meadow。
运行 `node scripts/render-meadow.cjs` 拼接山脊，生成全景及无缝草地材质，
再用 `node scripts/render-terrain-previews.cjs cabin` 更新预览。木屋、营火位置和小径与
terrain-light.ts 的 meadow 函数对应，移动原画时需同步调整。
