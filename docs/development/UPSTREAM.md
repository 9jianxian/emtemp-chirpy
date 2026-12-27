# 上游同步

在开发机运行 `npm run candidate:watch -- 10`，或让已有的定时任务在项目根目录运行 `npm run candidate:check`。查看控制台输出的 `.work/candidates/run-…/report.md`，确认改动涉及的模板、样式、资源和交互。候选验证通过后，同目录生成 `chirpy-emlog.zip` 和对应锁文件。确认外观后，运行 `npm run sync -- <审核过的完整提交号>` 更新稳定包。候选命令不改稳定安装包和根目录锁文件，也不推送或部署。

稳定分支上的[自动检查](../../.github/workflows/upstream.yml)每天 UTC 03:17 计划运行，也可手动执行。推送开发分支时另触发一次。它检查开发分支与上游的差异，候选记录留在 Actions 中。

候选目录同时存放 `stable/` 下独立重建的锁定版本和候选版本。打开 `comparison.md` 对照组件截图、请求数量、响应体、页面节点和安装包体积。两版使用同一套本地适配源码，复核上游改动时仍需对照文件清单和独立双站结果。

## 哪些改动会跟随上游

- [构建脚本](../../scripts/build.mjs) 从固定的两个上游仓库取出 Git 快照，在临时目录运行 PurgeCSS 和 Rollup，编译原版 Sass，打包本地字体、图标、目录、灯箱、Mermaid、MathJax 等资源。
- [模板编译](../../scripts/compile.mjs) 用 LiquidJS 处理上游布局、公共片段及简体中文文案。[动态绑定](../../scripts/bindings.mjs) 将列表、条件、分页和 URL 等转换成 PHP。生成的八种布局位于安装包的 `views/`。
- [EMLOG 数据适配](../../theme/module.php) 读取文章、分类、标签、评论和站点配置。[浏览器适配](../../theme/assets/js/emlog.js) 将 EMLOG 的正文调整成 Chirpy 使用的标题锚点、表格、代码、图片和提示块结构。移动目录在无选中项时加了一处空值判断。
- 上游构建程序或正文转换逻辑变化、绑定位置丢失、依赖版本不符或测试失败时，先检查对应的上游差异，再修改适配器。不要只替换校验值。开发时改 `theme/`、`scripts/` 和 `tests/`，不要直接修改 `dist/` 或 `.work/`。

[返回文档中心](../README.md)
