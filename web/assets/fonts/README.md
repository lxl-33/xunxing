# 界面字体

- Noto Sans SC 用于界面、时钟和星图标签。来源是 [Google Fonts](https://github.com/google/fonts/tree/main/ofl/notosanssc)，许可见 [noto-sans-ofl.txt](noto-sans-ofl.txt)。
- Noto Serif SC 用于标题和诗文。来源是 [Google Fonts](https://github.com/google/fonts/tree/main/ofl/notoserifsc)，许可见 [noto-serif-ofl.txt](noto-serif-ofl.txt)。
- 霞鹜文楷 Regular 用于星语、AI 对话标题与引用。来源是 [霞鹜文楷](https://github.com/lxgw/LxgwWenKai)，许可见 [wenkai-ofl.txt](wenkai-ofl.txt)。仅作为网页字体，保留 GB 2312 常用汉字、星语句库和界面用字，按需回退到思源宋体。
- Xunxing Symbols 从 DejaVu Sans 截取星标、回转箭头、勾选框、上标零、上标八和上标负号，许可见 [symbols-license.txt](symbols-license.txt)。
- Xunxing CJK 为 [Noto Sans CJK SC Regular 2.004](https://github.com/notofonts/noto-cjk) 的 49 字子集，许可见 [noto-sans-ofl.txt](noto-sans-ofl.txt)。三种阅读字体共用这一补充字库，保留“庱亭”“薑斋”“欷歔”“张鷟”等书中字形。

三套正文字体保留原字集并补入项目内的星名、年表、百科、诗文和界面用字。两款 Noto 保留可变字重。更新字库或文案后，在仓库根目录运行 `python3 scripts/check-reading-fonts.py` 核对字符覆盖，依赖 fonttools 和 brotli。离线字库之外的动态输入由系统字体补充。
