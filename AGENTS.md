# Chirpy for EMLOG 协作约束

适用于本仓库的开发、评审与自动化维护。先读 [README](README.md) 了解安装和使用方式，再按 [维护手册](docs/MAINTENANCE.md) 复现问题。[版本记录](CHANGELOG.md) 保存已交付行为和兼容性变化。

## 产品边界

- 移植目标是保留锁定版本 Chirpy 的样式和外观。对照相同内容和视口下的布局、字体、间距、配色、图标、组件状态与响应式表现。用[双站审计](docs/COMPATIBILITY.md)定位可见偏差，区分样式、内容和配置造成的差异。
- 保留 EMLOG 的数据来源、权限、搜索、推荐、分页、评论与路由。推荐数量、命中顺序、URL、元数据或内部 DOM 不同，单凭这些差异无需改动实现。已有功能仍须正常可用，继续执行交互、权限和视觉回归测试。
- 新增的 EMLOG 特有功能独立实现、默认关闭，明确启用入口，并验证关闭状态不影响原版布局、资源和交互。
- 保留现有 Parsedown 渲染链。按用户决定，不开发 Kramdown 或 Liquid 的 Markdown 兼容层。原版专属语法在审计中作为内容迁移边界记录，不自动转为修复任务。
- 双站对照只使用上游公开样本、仓库内测试文章和独立的临时数据库。用户提供站点地址仅作环境说明。访问用户的注册版 EMLOG、读取其目录或使用其数据前，先说明用途并取得明确同意。

## 分支与改动范围

- 日常移植工作在 `feat/chirpy-upstream-sync` 进行。`main` 保留旧版。开始时检查 `git status -sb`、当前分支、远端地址和用户已有改动。切勿覆盖无关修改。
- 推送前核对目标仓库 `9jianxian/emtemp-chirpy`、目标分支及暂存文件，只推送任务指定的分支。保留提交历史，不强推。同步上游、推送代码和部署网站是三个独立操作。
- 修改源码和测试。构建会重建 `dist/`，并使用 `.work/` 存放缓存和截图。不要将生成的 PHP 视图、安装 ZIP、依赖目录、站点配置、真实文章或数据库凭据提交到 Git。

## 改动应放在哪里

| 需求 | 首选文件 | 需要保留的行为 |
| --- | --- | --- |
| 上游版本、静态资源、Sass、Rollup | [build.mjs](scripts/build.mjs)、[upstream.lock.json](upstream.lock.json) | 提交固定、构建入口校验、资源本地化、测试通过再打包 |
| Liquid 布局和运行时分支 | [compile.mjs](scripts/compile.mjs)、[bindings.mjs](scripts/bindings.mjs) | 静态结构来自上游。动态值绑定到 PHP。上游结构变化时明确报错 |
| 路由、卡片、摘要、搜索 | [module.php](theme/module.php) | 复用 EMLOG 授权、检索与分页。卡片使用统一的纯文本摘要 |
| 左侧导航、社交和资料 | [设置](theme/options.php)、[导航数据](theme/navigation.php)、[菜单](theme/menu.php)、[样式](theme/assets/css/navigation.css)、[交互](theme/assets/js/navigation.js)、[页脚](theme/footer.php) | 保留默认 Liquid 导航。开关与右侧边栏独立。保持折叠、当前项、键盘和移动端行为 |
| 编辑时间 | [保存钩子](theme/plugins.php)、[记录与排序](theme/updates.php) | 仅开启后记录实际改动，不从发布时间推断编辑历史 |
| 搜索与列表回归 | [浏览器](tests/browsing.mjs)、[临时 EMLOG](tests/audit/browsing.mjs) | 保留搜索范围、分页条件、密码保护及特殊字符。分别测试原版布局和扩展行为 |
| 可选边栏 | [设置](theme/options.php)、[数据](theme/widgets.php)、[模板](theme/side.php)、[样式](theme/assets/css/widgets.css)、[交互](theme/assets/js/widgets.js) | 只在显式开启时读取组件。沿用 EMLOG 的排序、标题和权限，复用 Chirpy 面板样式，移动端共用同一份内容 |
| 正文、任务列表、Markdown 库 | [plugins.php](theme/plugins.php)、[markdown.php](theme/markdown.php)、[markdown.mjs](scripts/markdown.mjs) | 从原文解析、命名空间隔离、保留后续正文过滤器 |
| 搜索、正文增强和图片状态 | [emlog.js](theme/assets/js/emlog.js)、[响应式样式](scripts/responsive.css) | 兼容上游 DOM、深浅主题、移动端和子目录安装 |
| 目录、阅读进度和封面 | [字段与提取](theme/reading.php)、[上游适配](scripts/reader.mjs)、[交互](theme/assets/js/reader.js)、[回归](tests/reading.mjs) | 目录只索引文章正文。检查锚点、重排、焦点、长目录、横竖屏和灯箱切图 |
| 文末分享 | [设置](theme/options.php)、[扩展](theme/sharing.php)、[交互](theme/assets/js/reader.js) | 保留原版图标和复制入口。二维码按需在本机生成并解码验证，禁止自动向平台发送分享内容 |
| 高亮与正文回归 | [语言打包](scripts/prism.mjs)、[正文样本](tests/article.md)、[浏览器检查](tests/article.mjs) | 语言标题跟踪上游，资源路径来自构建清单，未知语言保留可复制原文 |
| 评论 | [视图](theme/comments.php)、[样式](theme/assets/css/article.css)、[专项验证](tests/audit/comments.mjs) | 复用公开评论树、用户缓存和原生表单，不泄露邮箱或向第三方查询头像。只在临时测试库验证提交 |
| 可重复验证 | [fixture.php](tests/fixture.php)、[smoke.mjs](tests/smoke.mjs)、[reference.mjs](tests/reference.mjs)、[browser.mjs](tests/browser.mjs) | 测试用例提供原始输入。参考结果独立生成 |
| 整站差异审计 | [独立构建](tests/audit/prepare.mjs)、[临时站点](tests/audit/run.mjs)、[测量](tests/audit/compare.mjs)、[审计说明](docs/AUDIT.md) | 原版使用 Jekyll 生产构建，移植版运行真实 EMLOG。禁止混用两边生成的 CSS、JS、HTML |

正文组件和资源按需加载的用例见 [复杂正文](tests/complex.mjs)、[性能基线](tests/performance.mjs)与[双站对照](tests/audit/compare.mjs)。新增样本需分别保存两端原始输入，保留可见内容一致的样本和直接迁入上游原文的样本。

## 渲染与数据边界

1. 运行时 PHP 保持 7.4 语法兼容。主题 PHP 文件检查 `EMLOG_ROOT`，包含文件使用 `View::getView()`。请求参数经 `Input` 读取，搜索接口使用 `Output::ok()`。CLI 测试只允许命令行运行。
2. 站点端直接安装 ZIP，保持 CSS、脚本、字体和解析器随包提供。使用 EMLOG 常量和 URL 方法，避免硬编码网站域名、安装目录或数据库前缀。
3. 正文、独立页面和摘要统一使用 `Chirpy\Markdown\Renderer`。禁止引入全局 `Parsedown`、替换 EMLOG 核心类或把旧的 `log_description` 当作摘要兜底。每份原文独立解析，避免脚注和链接定义串到其他文章。
4. 卡片先判断密码，再读取原文。优先手写摘要，只有空白时才用正文。字符串 `0` 是有效摘要。两份原文都缺失时返回空文本。列表禁止逐篇查库或重放正文插件钩子。只显示标题和日期的视图跳过摘要解析。
5. 首页、搜索结果页、实时搜索和相关文章共用 `ch_summary()`。HTML 在模板输出时转义，搜索结果用 `textContent` 插入。禁止把正文 HTML、密码、原始行或插件私有字段直接写入搜索 JSON。
6. 任务状态在 Markdown 列表结构中识别。修改时检查普通列表、嵌套列表、空行、转义、行内代码、链接和代码围栏。保留原版图标类名及文字辅助标签。
7. 标签页、热门标签和手机搜索提示共用已发布文章与标签的双向关联，禁止从最近 50 个标签的缓存推算全站排行。文章和实时搜索只显示各自的有效标签，保留文章顺序，搜索只批量查询本页所需标签。链接使用数据库原名编码一次，展示时区分 HTML 与纯文本。
8. 边栏模式默认关闭。缺少模板设置插件或关闭扩展时保持上游面板，不加载组件资源或执行组件查询。开启时使用 `Option::get()` 的组件组合。管理员自定义区块保留原生 HTML，微语使用独立安全模式，最新评论核对关联文章权限。修改边栏后按维护手册做独立插件回归。
9. 开启边栏后先执行一次 `diff_side`。内置与自定义组件保留优先级。第三方组件只按 `widgets1` 顺序调用已加载的 `widget_组件名` 函数，传入转义后的标题。禁止从请求参数选择回调或按组件名加载插件文件。保留可信插件输出的 HTML 和脚本，样式限定在组件内。测试插件仅用于独立环境，不进入 ZIP。
10. 保持实时搜索与原生结果页使用同一套权限。输入法组词期间不发请求，取消或换词后旧请求不得覆盖新结果。翻页保留关键词、分类和标签原名，适配子目录。错误时允许转到原生结果页。
11. 左侧导航默认不读取 `navi`。启用后只使用后台可见菜单和分类缓存，未配置有效项目时恢复原版。图标限制为 Font Awesome 类，外链新窗口隔离来源。社交地址与二维码按需配置，关闭扩展后不引入导航资源。
12. 编辑记录使用 EMLOG Storage 的 `chirpy_edits`，仅存文章 ID 对应的时间戳。关闭时不增删记录。验证保存前后均已发布，标题、正文、摘要或封面发生变化才更新时间。不得改动文章发布日期或给历史文章批量补时间。
13. 从正文取封面和记住阅读位置默认关闭，禁止对密码文章提取首图或保存进度。列表只用已有原文，不回查单篇。进度仅保存在浏览器本地，锚点和浏览器历史优先。切换深浅主题后，封面、灯箱和失败回退保持一致。
14. 调整上游交互只在构建临时目录做唯一匹配替换。微信、微博、QQ、QQ 空间、系统分享各自独立，默认关闭。测试使用模拟分享接口，不能实际发送。

15. 提示框只在 Parsedown 引用结构内识别首行标记，保留普通引用、嵌套、转义和代码。正文摘要和首图可以复用同一行的解析结果。禁止跨文章共享有状态的解析器、把手写摘要作为封面来源或让 Mermaid 图表源码进入摘要。
16. 图表放大、音视频倍速单独配置，默认关闭。只为对应内容加载资源。保留浏览器原生控件和作者指定的媒体权限。自动化用本地占位内容。变动加载条件时核对空页面、纯文本、仅图表、含图、长目录和混合页面，保留未使用资源的反向断言。

17. 首屏封面优先加载，正文 Markdown 图片在生成 HTML 时设置懒加载。按内容选择依赖，图表与公式延迟加载分别默认关闭。验证关闭、单开、双开、远处内容、锚点直达、主题切换、分批渲染和失败回退。字体使用锁定资源中的同一份 WOFF2，保留原版字重与回退顺序。

## 同步和验证

- 上游预演使用 `npm run candidate:check` 或 `npm run candidate -- <提交号>`。候选包、报告、截图、性能数据和候选锁文件只写入 `.work/candidates/`，不得改根目录锁文件、稳定包或正式截图。候选测试和稳定构建使用相同的入口校验、PHP 及浏览器回归。自动检测不合并、不部署、不改默认分支。

- 复现当前版本用 `npm test`。跟进上游时先用 `npm run check`，需要更新时再运行 `npm run sync`。检查锁文件差异，记录旧提交和新提交。只改本地适配时保留原锁文件。
- 上游入口校验、模板匹配、依赖版本或像素测试失败时，先定位上游变化。禁止通过跳过测试、放宽阈值、让参考页面读取待测结果或只改哈希值来消除失败。
- 修改 PHP、模板、构建或交互时，补覆盖该行为的测试并执行 `npm test`。涉及 Markdown 或数据权限时，还要验证解压后的安装包和 PHP 7.4 兼容性。纯文档修改检查相对链接、命令、版本记录和 `git diff --check`。
- 核对 122 组组件对照及相关交互。改动评论时另行执行 `npm run audit:compare -- --comments-only`，确认原生审核、父评论 ID 与分页。改动搜索、列表、左侧导航、编辑记录或阅读设置时另行执行 `npm run audit:compare -- --browsing-only`。阅读交互用 `npm run test:engines` 补测 Firefox 与 WebKit。只在隔离临时站验证表单和编辑保存，禁止向个人站点或外部服务提交测试内容。
- 保持原主题和第三方许可证。调整 Markdown 依赖时核对版本标签、完整提交号、类引用、PHP 要求和随包许可证。不得在访问网站时联网下载库。
- 整站对照运行 `npm run audit`。将已测事实、归因推断和未测范围分开写。保留原始尺寸，不能用单一的全页相似度替代功能验证。`npm test` 的组件对比与双站报告分别记录。

## 交付和记录

- 行为或安装要求变化时同步更新 [README](README.md)。改变长期约束时更新本文件，改变实施步骤或测试方法时更新 [维护手册](docs/MAINTENANCE.md)。
- 可见变更记入 [CHANGELOG.md](CHANGELOG.md)。记录版本、日期、影响范围、迁移要求和验证范围。版本号在 `theme/header.php`、`package.json` 与 `package-lock.json` 的根包中保持一致。上游版本由锁文件单独管理。
- 提交前查看 `git diff --cached --check` 和暂存差异。交付时列明实测结果、未覆盖范围、安装包位置。若已推送，核实远端提交和 Actions 状态。没有部署到真实站点时要明确区分本地验证与线上结果。
