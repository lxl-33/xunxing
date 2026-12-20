# 界面语言

界面翻译随安装包离线提供。Android 使用当前应用的语言偏好列表，浏览器使用 navigator.languages。依次匹配支持的语言，最后回退到英语。Android 13 及以上可在系统的应用语言设置中选择英语或简体中文。

新增语言时，在 src/i18n.ts 中提供完整的 Messages 词典，注册语言标签和天体名称的显示规则。搜索始终保留中英文别名和星表编号。新增可搜索别名时需同步更新 sky.ts 的搜索字段和星表生成脚本。

在 app/src/main/res/xml/locales_config.xml 登记新语言，并添加对应的 Android 应用名资源。原生定位事件传递消息键，界面负责翻译。修改 TypeScript 后，按[测试与验收标准](../TESTING.md)使用与 CI 一致的编译器，更新并核对 web/assets/js 中的生成文件，与源码一并提交。
