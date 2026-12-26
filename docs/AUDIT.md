# 如何复现 Chirpy 双站审计

[差异清单](COMPATIBILITY.md) · [日常维护](MAINTENANCE.md) · [版本记录](../CHANGELOG.md)

## 选择验证方式

| 目的 | 命令 | 得到什么 |
| --- | --- | --- |
| 日常检查移植代码 | `npm test` | PHP 页面用例、浏览器交互、共享样式的 29 组组件对比 |
| 对比两个独立构建 | `npm run audit` | 真实 Jekyll 静态站与真实 EMLOG 动态站的页面、局部截图、交互和结构数据 |
| 重试测量 | `npm run audit:compare` | 重用已编译站点与现有安装包，重新创建临时数据库及浏览器上下文 |
| 单独验证标签 | `npm run audit:compare -- --tags-only` | 使用上次生成的样本和现有 ZIP，只启动临时 EMLOG 与数据库，验证各处标签及真实链接 |
| 单独验证边栏 | `npm run audit:compare -- --widgets-only` | 单独创建 EMLOG 数据库并启用内置模板设置插件与测试插件，验证默认状态、12 类组件和插件接入 |
| 单独验证评论 | `npm run audit:compare -- --comments-only` | 使用临时 EMLOG 原生表单提交测试回复，核对评论开关、分页、父评论和审核状态 |
| 单独验证搜索与导航 | `npm run audit:compare -- --browsing-only` | 在临时库开启全文搜索、左侧导航和编辑时间，验证列表与分页、密码、菜单、更新时间与排序 |
| 只重建离线 HTML | `node tests/audit/report.mjs` | 读取上次成功审计留下的 JSON 和 PNG。不要在采集中运行 |

日常 GitHub Actions 继续执行组件回归和安装包构建。双站审计单独运行。切换版本、修改样本、配置、模板或构建脚本后，重新运行完整的 `npm run audit`。

## 本机准备

已验证 Windows x64、Node 24、Git、PHP 8.1 CLI、MySQL Community Server 8.0.31、Ruby 3.4.10、Bundler 2.6.9 和 Chrome。PHP 除[网站所需扩展](../README.md)外还需要 mysqli。Ruby 和 MySQL 服务端程序只用于开发审计。

1. 在仓库根目录安装 npm 锁定依赖。默认优先使用 Windows 常规安装位置的 Chrome，其他位置可通过 `CHIRPY_CHROME` 指定，也可使用 Playwright Chromium。
2. 确认 PATH 中有 `ruby`、`git`、`php` 和 `mysqld`。MySQL 可执行文件也可通过 `CHIRPY_MYSQLD` 指定。脚本使用独立数据目录，已有服务无需停机，无需提供数据库密码。
3. Ruby 依赖已安装时直接执行下面的命令。PowerShell 可将 `npm` 换成 `npm.cmd`，将 `npx` 换成 `npx.cmd`。

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run audit
```

缺少 Ruby 依赖时，在安装 npm 依赖后执行 `npm run audit:setup`，Bundler 会在 `.work/audit/gems/` 安装审计用依赖并编译参照站。随后执行 `npm run audit:compare`。[Gemfile.lock](../tests/audit/Gemfile.lock) 基于上游 Gemfile 和 gemspec 在 Windows x64 上生成，其他平台需要重新核对 Bundler 解析的原生依赖。首次使用需要获取上游 Git 对象、EMLOG 和缺少的工具依赖。已装好 Ruby 依赖的环境无需执行安装步骤。

## 隔离方式

- [构建原版](../tests/audit/prepare.mjs) 从构建缓存按完整提交号检出 Chirpy 和静态子模块。使用原版 PurgeCSS、Rollup、插件、Sass、Liquid、Kramdown 和 Rouge，执行生产模式的 `bundle exec jekyll build`。不读取移植版生成的模板或 CSS。锁定的上游文件保持原样，只添加测试配置和一篇测试文章。
- [启动测试站](../tests/audit/run.mjs) 将固定提交的 EMLOG 解压到 `.work/audit/session-*/emlog/`，直接解压待测 ZIP。脚本以 `--no-defaults` 和临时数据目录初始化独立 MySQL。服务仅绑定回环地址和动态端口，启动时用随机凭据配置测试账户。网站进程不持有初始化账户凭据。
- [生成数据](../tests/audit/seed.php) 仅限 CLI，按固定版本安装脚本的建表定义和默认选项建空库。五篇样本的标题、时间、置顶、分类、标签和摘要来自上游格式的元数据。正文直接取自同一份文件，写入后读取并核对 SHA-256。不同平台的分类、封面和作者字段分别映射。没有把 Kramdown 渲染结果写入 EMLOG。
- 1.3.1 起，双站采集完成后才向临时库追加[标签专项用例](../tests/audit/tags.mjs)。包含 51 个未使用标签、历史热门标签、重复和失效关联、草稿、待审核、定时文章、独立页面及特殊字符。检查右栏、搜索提示、标签索引、详情跳转、文章和搜索 JSON。这些数据不参与双站截图对照。
- 1.4.0 起，[边栏专项用例](../tests/audit/widgets.mjs)单独运行，使用真实 `tpl_options` 插件和临时库中的后台配置。先验证未设置开关时的原始面板，再写入开启值，从前台访问组件、存档与评论。配置由测试脚本写入，未模拟登录后台拖放，也不污染双站样本。完整双站对照保持扩展关闭。
- 1.4.1 起，边栏专项把[示例插件](../tests/sidebar_plugin.php)复制到临时 EMLOG 的 `content/plugins/reader/`，由核心的 `active_plugins` 加载。验证 `diff_side` 直接输出、钩子内定义回调、后台顺序和改名、空内容、缺失和重复编号以及按钮脚本。示例插件不进入安装包或双站截图，也不能代表其他插件的专有交互。
- 仅评论和搜索导航两个专项给前台账户增加临时测试库的插入权限。1.5.0 起，[评论专项](../tests/audit/comments.mjs)在测试路由放行 `POST /index.php?action=addcom`。浏览器限于本次临时站点，测试库关闭邮件通知与验证码，启用审核。脚本提交一条虚构访客回复，重访文章确认待审核内容不可见，再由 CLI 核对入库内容、文章、父评论和审核状态。登录限制及验证码刷新另由日常测试模拟。
- 1.6.0 起，[搜索与导航专项](../tests/audit/browsing.mjs)验证 EMLOG 的全文搜索、分类筛选、特殊字符标签、作者、月日归档、导航缓存和密码表单。只在本次临时站提交样本密码，清除 Cookie 后复核保护。测试路由的 `POST /test-edit` 要求本次随机密钥、指定临时库和固定测试文章。它按后台保存顺序调用真实钩子并在库中修改预设标题，再次原样保存。此过程未登录后台，不接收外部文章内容。测试路由不进入 ZIP。
- Jekyll 生成的静态文件和 EMLOG 前台分别由临时 PHP HTTP 进程提供服务。静态站的渲染由 Ruby 完成。动态站经 [前台路由](../tests/audit/router.php) 进入 EMLOG 入口和控制器，使用真实缓存、数据库查询、模板钩子与站内搜索。浏览器只放行各自的站点资源和明确的本地替代资源。
- 正常完成后脚本关闭两个临时 HTTP 进程，向本次 MySQL 发送关闭请求，确认正常退出后清理该次临时数据目录。保留构建快照、日志和截图供排查。异常中断时先核对日志和进程所属的 `session-*` 目录，避免影响其他服务。
- 审计无需个人站点、登录账户、注册信息或真实文章。使用用户另行提供的站点前，须先说明用途并得到明确同意。

## 样本和控制变量

[Chirpy 7.6.0 源文件](https://github.com/cotes2020/jekyll-theme-chirpy/tree/ae1057257b3927d6474deb549bdfafa71244e080/_posts)中的四篇示例分别覆盖排版、写作、入门和站点图标。另加[中文测试文章](../tests/audit/2019-08-10-baseline.md)，覆盖五条任务、JavaScript、表格、重复标题、折叠和全文检索。今后新增用例时保持两端输入一致，避免事先清洗待测语法。

- 站点语言为简体中文，时区为上海，站名、简介、作者名和头像对齐。每页三篇，以五篇文章强制覆盖翻页。两端均保留平台特有的评论、许可、社交账号、关于页和搜索设置。它们会影响像素数据。
- 使用 [Playwright 对照脚本](../tests/audit/compare.mjs) 分别打开两个新浏览器上下文，设备像素比为 1，按视口控制深浅偏好。使用同一台机器上的字体环境，各自加载独立编译的 CSS 和脚本。视口测试使用桌面 Chromium，未模拟实体触控设备。
- 示例站外图片用相同的本地几何占位图替代，封面和正文图保留相应比例。MathJax 所需的外部字体请求映射到安装的同版本 npm 字体。外部视频只检查嵌入结构，播放器不联网。没有验证源图片内容、远端服务或视频播放。
- 首屏截图在交互前采集。中文文章与 Typography 另截完整页面，并单独测量正文区域。截图时禁用动画，整页只等待可见图片。字体加载、目录动画、字体栅格化和内容变化都可能影响复跑数值。
- 1.5.0 起，样本封面的 `image.alt` 映射到 EMLOG 文章自定义字段 `chirpy_cover_caption`，让两端显示相同的说明。未填写时不生成说明行。正文原文不变。
- [结构和交互检查](../tests/audit/probes.mjs) 记录节点数量、任务文字坐标、目录与标题、代码及复制、图片属性、文章前后导航、搜索命中、错误和页面元数据。常规双站采集不发评论、不分享、不登录。检查长文局部差异时，对照 `article.layout` 中任务、脚注、回链及 Sass 示例的实际尺寸、起点、间距、颜色和字号，区分内容造成的纵向位移和组件本身的布局变化。

## 读报告

| 产物 | 内容 |
| --- | --- |
| `dist/chirpy-audit-<主题版本>.html` | 单文件离线查看器。可选择页面、视口、区域，切换并排、滑动及差异图，下方展开原始测量数据 |
| `.work/audit/report/results.json` | 浏览器版本、提交号、正文校验值、路由、页面结构、交互和异常 |
| `.work/audit/report/measurements.tsv` | 各区域两边的原始尺寸、不同像素数、差异百分比 |
| `.work/audit/report/*.png` | 以视口、页面、区域和引擎命名的原图与差异图 |
| `dist/chirpy-emlog.zip` | EMLOG 可安装主题，不包含审计程序、数据库或报告 |

像素差异按对应坐标的 RGBA 四个通道逐一比较。任一通道不同即计一个像素，百分比以该图像的总像素数为分母，显示四位小数。宽高不同保留原图和尺寸，表中用 `-` 标记，禁止拉伸或记成 0。截图对应的页面、区域和配置需要一起解读。

审计命令成功代表完成采集。判定时还需检查 `errors`、`interactions` 中的 `failure`、`missingImages` 和 `overflow`，再检查图像与页面结构。双站测量没有套用日常组件测试的 0.1% 阈值。后续逐项回归时，用稳定的功能断言和局部截图验证目标变化，更新差异编号及验证结果。

**如何判断是否需要改样式**　先确认两侧的内容、视口、主题模式和组件状态可比。推荐数量或搜索命中不同时，分别检查单张卡片的宽度、文字排版、间距和换行。每项外观符合设计且功能正常时，列表总高度或内容顺序不同可以接受。出现遮挡、溢出或操作失效时，单独记录可复现的问题。
