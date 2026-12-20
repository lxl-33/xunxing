# 银河背景

`milky-way.webp` 取自 NASA 科学可视化工作室（NASA Scientific Visualization Studio）的
[Deep Star Maps 2020，编号 4851](https://science.nasa.gov/svs/deep-star-maps-2020/)。
可视化作者为 Ernie Wright（USRA），星表数据为 ESA / Gaia / DPAC 的 Gaia DR2。
使用原作中剔除 Hipparcos 和 Tycho 亮星的银河背景，亮星由寻星单独绘制。

[NASA SVS 使用说明](https://science.nasa.gov/svs/svs-faq/)将未另作标注的作品列为公有领域，允许使用和再分发。
另见 [NASA 图像与媒体使用指南](https://www.nasa.gov/nasa-brand-center/images-and-media/)。
本项目独立完成纹理转换和显示，不代表 NASA 或 ESA 对本项目的认可。

保留原图的 4096 × 2048 等距圆柱投影。银心在中央，银经向左增加，银北极在上。
寻星在线性光强数据中平滑微弱点源，调整白平衡并压缩亮度范围以保留暗带，
从银纬绝对值 11° 起逐渐淡出，到 28° 完全透明（加色混合时为黑色）。
这张背景仅用于显示，亮度不可用于测光。

星图可增强底图中[银河暗带](https://science.nasa.gov/solar-system/skywatching/night-sky-network/augusts-night-sky-notes-the-great-rift/)与邻近星野的反差。另以太阳方向和黄道面模拟[黄道光](https://science.nasa.gov/universe/glossary/)，随晨昏、离日角、黄纬和月光衰减。亮度和宽度为显示近似，不预测观测地的实际能见度。

在仓库根目录用 Node.js 和支持 OpenEXR、libwebp 的 FFmpeg 重新生成并检查纹理。

```sh
mkdir -p build
curl -fL https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004800/a004851/milkyway_2020_4k_gal.exr -o build/milkyway_2020_4k_gal.exr
node scripts/milky-way.mjs build/milkyway_2020_4k_gal.exr
node scripts/test-milky-way.mjs
```

## 放大时显示的暗星

`faint.bin` 来自 [Stellarium 的 hip_gaia3 星表](https://github.com/Stellarium/stellarium/tree/master/stars/hip_gaia3)（ESA Hipparcos、ESA/Gaia、DPAC）。使用 stars_1_0v0_16.cat 和 stars_2_0v0_17.cat，和原有亮星表采用相同坐标约定。仅收录 6 等以暗、9 等及以上亮度的有效位置，不作为测光或精密天体测量数据。

运行 `python3 scripts/zoom-stars.py /path/to/stellarium/stars/hip_gaia3` 重建。脚本核对两份原表的校验值。FSZ3 后按赤纬、赤经排列 648 个 10° 分区，每区先写小端 uint16 星数，再按星等从亮到暗写两项 uint16 区内坐标、一项 uint8 星等偏移、一项 uint8 色指数和一项小端 uint64 Gaia DR3 编号。坐标单位为 10° / 65535，星等单位为 3 / 255。色码 0–254 线性对应 B−V 的 −0.5 到 3.5，255 表示未知或超出显示区间。旧版 FSZ1 不含色码，按白色绘制。FSZ1 和 FSZ2 使用本地 FS 行号代替缺失的 Gaia 编号。

亮星使用同一套 [Star1 记录格式](https://github.com/Stellarium/stellarium/blob/master/src/core/modules/Star.hpp) 的 stars_0_0v0_21.cat。运行 `python3 scripts/catalog.py /path/to/stellarium` 时，第七列保留 B−V（单位为星等），超出上述区间记作 null。色彩是屏幕近似值，缩放和亮度会影响饱和度。

## 传统星名

`chinese.json` 改编自 [Stellarium 中国星官](https://github.com/Stellarium/stellarium/tree/master/skycultures/chinese) 的 common_names，原作者 Karrie Berglund、孙树伟（Sun Shuwei）等，主要据伊世同《中西对照恒星图表》。原数据和本派生文件均按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 授权。仅选取本星表覆盖的中文名，按 HIP 最亮分量或明确指定的 Gaia DR3 编号匹配，去重并附暗星定位信息。应用优先保留原有惯用名。

运行 `python3 scripts/star-names.py /path/to/stellarium/stars/hip_gaia3 /path/to/stellarium/skycultures/chinese/index.json` 重建。暗星行末尾的序号由与 faint.bin 相同的分区和排序生成。

## 光谱、有效温度与距离

`physics.bin` 取自上述三份恒星表、`stars_hip_sp_0v0_6.cat` 和 [ESA Gaia DR3](https://gea.esac.esa.int/archive/) 的 [gaia_source](https://gea.esac.esa.int/archive/documentation/GDR3/Gaia_archive/chap_datamodel/sec_dm_main_source_catalogue/ssec_dm_gaia_source.html)。数据由 ESA 的 Gaia 任务提供，由 Gaia Data Processing and Analysis Consortium (DPAC) 处理，资助来自参与 Gaia 多边协议的各国机构。参见 [Gaia DR3 数据说明](https://www.cosmos.esa.int/web/gaia/dr3) 和 [GSP-Phot 的验证及局限](https://gea.esac.esa.int/archive/documentation/GDR3/Data_analysis/chap_cu8par/sec_cu8par_apsis/ssec_cu8par_apsis_gspphot.html)。

在 Gaia Archive 执行以下 ADQL，输出上限设为 500000，导出 165322 行 CSV。保留 source_id 原始十进制整数，勿经浮点数或表格软件转换。

```sql
SELECT source_id,teff_gspphot,teff_gspphot_lower,teff_gspphot_upper,
       distance_gspphot,distance_gspphot_lower,distance_gspphot_upper
FROM gaiadr3.gaia_source
WHERE phot_g_mean_mag < 9.5 AND teff_gspphot IS NOT NULL
```

运行 `python3 scripts/star-physics.py /path/to/stellarium/stars/hip_gaia3 gaia.csv`。按 DR3 编号匹配，不用坐标近邻。GSP-Phot 假定单星，区间不能反映全部系统误差。以下为应用展示时采用的筛选规则。

- 有效温度取模型中值，要求 16% 至 84% 分位区间宽度不超过中值的 10%。不根据星色推断缺失温度。
- 距离要求正视差、正误差且信噪比大于 10。信噪比大于 20、模型距离区间宽度不超过 20%、与视差倒数相差小于 10% 时使用模型距离。其余通过筛选的用视差倒数近似。人工百科保留专门核对的距离。
- FSP1 后为字典字节数和记录数（小端 uint32），再接 UTF-8 光谱字典和按编号升序的 16 字节记录。每条为 uint64 编号与四个 uint16，依次存光谱索引、温度 K、视差（0.02 mas）、模型距离（0.1 pc）。零表示缺测。编号与星图一致，HIP 小于一百万，Gaia 保持 64 位，打包时检查唯一性。

# 月球

月面来自 NASA 科学可视化工作室 [CGI Moon Kit，编号 4720](https://science.nasa.gov/svs/cgi-moon-kit/)，由 NASA、GSFC、Arizona State University、MIT 与 LRO 团队提供数据。
使用 [LROC WAC 颜色图](https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/lroc_color_2k.jpg) 及 [LOLA 激光测高数据](https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/ldem_16_uint.tif)。
下载高程文件后用 `python3 scripts/lunar-relief.py ldem_16_uint.tif` 生成正面半球高度网格，需 NumPy 与 Pillow。
月面以月北朝上展示，未模拟天平动。局部坡度作了视觉增强，不能用于测量。

# 行星

七颗行星与土星环采用 [Solar System Scope 的 2K 行星贴图](https://www.solarsystemscope.com/textures/)，作者 Solar System Scope，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。原文件保存在 planets 目录，显示时缩放、投影至椭球并重新照明。金星展示云层。贴图用于示意，不代表当日气象。

自转轴与角速度采用 [JPL NAIF PCK 00011](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc) 的主要常数项。显示经度为示意，未校正光行时和经度零点。
