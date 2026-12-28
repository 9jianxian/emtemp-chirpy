# 如何复现 Chirpy 双站审计

[差异清单](COMPATIBILITY.md) · [日常维护](MAINTENANCE.md) · [版本记录](../CHANGELOG.md)

## 选择验证方式

按下方说明准备独立环境。[当前报告和历史记录](reports/README.md)按版保存。用 `npm run verify` 单独预演全套验证，[正式发布命令](development/RELEASE.md)已包含这一步。单项排查按表格选择。输出名中的 `<主题版本>` 从 package.json 读取。[对照版本](../tests/audit/baselines.mjs)取 docs/audit 中较早的最近一份正式 TSV，专项基准包单独固定。

| 目的 | 命令 | 得到什么 |
| --- | --- | --- |
| 复查交付包 | `npm run audit:theme` | 核对两个安装包与静态 ZIP，验证 PHP 直访保护、入口、包含路径、资源及摘要，见[模板审查](reports/history/1.19.0/SECURITY-1.19.md) |
| 复查安装和离线功能 | `npm run audit:pwa` | 临时 EMLOG 开发模式、[四个必备挂载点与导航扩展](MAINTENANCE.md#前台插件挂载点)、Chrome 安装清单、离线、更新与停用，见[PWA](PWA.md) |
| 日常检查移植代码 | `npm test` | PHP 页面用例、浏览器交互、共 257 组组件对比（含本地 122 组） |
| 复查移动交互 | `npm run test:engines` | 使用已安装的 Firefox 和 WebKit 检查目录跳转、菜单、边栏、搜索、灯箱和视口切换，见[维护手册](MAINTENANCE.md) |
| 对比两个独立构建 | `npm run audit` | 真实 Jekyll 静态站与真实 EMLOG 动态站的页面、局部截图、交互和结构数据 |
| 重试测量 | `npm run audit:compare` | 重用已编译站点与现有安装包，重新创建临时数据库及浏览器上下文 |
| 单独验证标签 | `npm run audit:compare -- --tags-only` | 使用上次生成的样本和现有 ZIP，只启动临时 EMLOG 与数据库，验证各处标签及真实链接 |
| 缓存和管理权限 | `npm run audit:cache` | 临时缓存及独立站的故障恢复、权限变化、面板操作和离线检查表 |
| 单独验证边栏 | `npm run audit:compare -- --widgets-only` | 单独创建 EMLOG 数据库并启用内置模板设置插件与测试插件，验证默认状态、12 类组件和插件接入 |
| 单独验证评论 | `npm run audit:compare -- --comments-only` | 使用临时 EMLOG 原生表单提交测试回复，核对评论开关、分页、父评论和审核状态 |
| 单独验证浏览与阅读 | `npm run audit:compare -- --browsing-only` | 在临时库开启全文搜索、左侧导航和编辑时间，验证列表与分页、密码、菜单、更新时间与排序，另测文章目录字段、封面切换、阅读和分享设置 |
| 只重建离线 HTML | `node tests/audit/report.mjs` | 读取上次成功审计留下的 JSON 和 PNG。不要在采集中运行 |

日常 GitHub Actions 继续执行组件回归和安装包构建。双站审计单独运行。切换版本、修改样本、配置、模板或构建脚本后，重新运行完整的 `npm run audit`。

## 本机准备

1.10.0 增加[图文阅读原版输入](../tests/audit/gallery-jekyll.md)和[移植版输入](../tests/audit/gallery-emlog.md)。这组使用各端支持的尺寸写法，测试横图、竖图、长图、图注和图后标题。两边独立渲染。保留原有 Typography 原文用例，不移除原版专属属性。`growth` 记录滚动加载前后的文档高度变化。CLS 与 LCP 另用 `npm run test:perf` 测量。

完成一次 `npm run audit` 后可运行 `npm run audit:scale`。需要对照 1.11.0 及验证升级、回滚时，按[专项报告](reports/history/1.12.0/PERFORMANCE.md)准备已核验的旧包，运行 `npm run audit:scale -- --baseline`。两个包在同一临时数据库上交替访问，各有独立的模板目录、PHP 服务进程和站点缓存。

1.12.0 的 `npm run audit:scale -- --baseline --stress` 增加五万、十万篇，另启 31 个 PHP 进程并共用同一站点缓存。逐进程记录请求起止、查询类型和耗时，独立请求采集查询计划。默认与加速模式分别验证正文、推荐、搜索和标签。完整归档与每页 100 篇的加速归档分开核对。运行前确保有足够内存供多进程和 Chrome 加载完整归档，避免同时运行其他性能测试。`npm run audit:scale -- --longforms-only` 可在小型临时库快速复查长文、代码块和附件批量取数。

压力分档为 1、4、8、16 和 32 个并行进程。每档轮换热点、分散文章和四种搜索词。另做 30 秒八进程混合读写，四次更新同一篇合成文章，并在每轮读回核对。完成后运行 `npm run audit:scale:check`，检查分位数、每档分布、浏览器输出和窄屏离线表格。

`npm run audit:cache` 要求已经构建 ZIP 且准备好双站样本。独立站只在该专项启用三种合成用户身份和隔离的面板路由。测试使用 EMLOG 登录、会话和令牌接口，检查拒绝路径、预热命中、自检、导出白名单、清理和权限变化。另用一次性目录验证失效、主进程清理与重建进程竞争、进程中止恢复。保留 `dist/chirpy-cache-<主题版本>.json`、同名 HTML 和 `.work/audit/cache-*.png`。报告不包含凭据。详见[缓存专项](reports/history/1.13.0/CACHE-SECURITY.md)。

另测图文和组件手册的主栏截图、文章标签和许可声明。`end` 记录评论区、页脚与文末容器的实际布局框，一侧缺少的区域保留为空。分别查看主栏与整页的差异，避免将原生评论产生的高度归入正文样式。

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

## 安装包与 PWA

使用 `npm run audit:pwa:engines` 在 Firefox 和 WebKit 验证已登录用户和访客的自动注册、草稿隔离与断网恢复。测试会短暂停止自己创建的 PHP 进程，保留数据库并在同一端口重启。结果见 `.work/audit/pwa-engines.json`。站点检查的身份、令牌、脱敏导出、临时文件变动和浏览器管理操作由 `npm run audit:pwa` 验证。

构建后运行 `npm run audit:theme`。需要 PHP CLI 的 tokenizer 扩展。脚本解压检查全部 PHP 文件并比对完整包、轻量包和静态包的资源，汇总和逐文件摘要写入 `.work/audit/theme.json`。CI 打包任务也运行此项。

按上文完成本机准备后执行 `npm run audit:pwa`。使用临时 EMLOG 开发模式和全新 Chrome 普通配置。核对登录与退出后的清单及安装条件、管理员手动注册、不同角色自动注册、草稿与密码保护。检查登录响应头和缓存文件摘要，模拟安装事件并复测断网、重试和注销。结果见 `.work/audit/pwa.json` 和 `.work/audit/offline-mobile.png`。这项测试不执行操作系统安装。再分别执行 `npm run audit:settings`、`npm run audit:cache` 检查设置和后台权限。

Chrome 专项和 `npm run audit:pwa:engines` 的 Firefox、WebKit 专项都在两个标签页中模拟升级和回滚。只修改临时站点的 Worker 副本并在结束时恢复。测试调用 `registration.update()` 触发浏览器检查，不向 Worker 发送激活消息。检查两个标签页的控制器都切换、旧缓存退出、没有更新弹窗或页面重载、未提交的评论仍在原输入框中。

## 查看器与后台融合

`npm test` 和 `npm run test:engines` 记录三引擎滚轮焦点、图表归位与图片模式。Chromium 另测多点触控、全屏和图表下载。见[查看器专项](reports/history/1.19.0/VIEWER-1.19.md)。交互弹层与后台单独检查，不将其计入同版 257 组组件像素对比。完整安装包内的 GLightbox 继续用于原版模式。性能用例在相同文章下对比增强、原版与关闭模式。

[后台专项](reports/history/1.19.0/ADMIN-1.19.md)使用独立站点和临时身份，保留 EMLOG 原始页头、页脚、侧栏、样式与脚本。测试路由只为受控管理员请求提供必要静态文件，复现原生工作目录。权限和导出边界见[安全与回归](reports/history/1.19.0/SECURITY-1.19.md)。

## 设置与升级审计

使用独立测试库，勿指向现有站点。首次运行先完成上方准备。每一步成功后再执行下一步。

```sh
npm test
npm run test:engines
npm run audit
npm run audit:theme
npm run audit:pwa
npm run audit:pwa:engines
npm run audit:settings
npm run audit:cache
npm run audit:compare -- --browsing-only
npm run audit:compare -- --comments-only
npm run audit:compare -- --widgets-only
npm run audit:cdn
npm run audit:settings:reports
```

[设置专项](../tests/audit/settings.mjs)登录隔离站点的临时管理员，使用原生模板页与 tpl_options 表单。只在临时库启用核心离线模式。除模板入口和指定插件表单外，携带测试标识的管理员可用 GET 巡检 15 个固定页面，覆盖控制台错误、资源状态和主题面板资源隔离。模板页分别测试直接进入、预加载后进入、关闭后重开。测试库提供显式旧设置、可绑定页面和空值。自动保存后重载核对。截图和去除站点信息的检查记录在 `.work/audit/`。本版按 98 项核对，包括 GitHub 风格提示块在旧配置、开启、重载与关闭后的正文样式。

[离线汇总](../tests/audit/settings-reports.mjs)交叉核对安装包、缓存和设置检查的版本与摘要，读取三引擎回退结果和双站记录，生成 `dist/chirpy-theme-audit-<主题版本>.html`、`dist/chirpy-settings-<主题版本>.html` 及同目录 `settings-ui`、`settings-cdn`、`settings-regression` 报告。使用同一次构建的记录。公网抽测可单独省略，此时移走旧的 `.work/cdn-<主题版本>.json`。自定义地址实测见[公共 CDN](reports/history/1.16.0/CDN-SETTINGS.md)。双站像素截图保留在完整报告中。

## 以 1.14.0 为基准的带宽与资源报告

先按本机准备步骤安装依赖和独立站。保留发布时的 1.14.0 安装包为 `.work/stable-1.14.0.zip`，SHA-256 应为 `9215b44ea06e90cf32e9da3bfcd6d6ea2c5469c9b73d24b51143d9cd48afb978`。核对来源与构建环境后使用，不可用当前包代替。按顺序执行以下命令。

```sh
npm test
npm run test:engines
npm run audit
npm run audit:cache
npm run audit:low
npm run audit:low:check
npm run audit:bandwidth
npm run audit:reports
```

- 若要加入真实 jsDelivr 文件比对，在生成报告前单独运行 `npm run audit:cdn`。该命令用 curl 下载清单中的 18 个公开文件并核对内容。离线复现时不要留用上次的 `.work/cdn-<主题版本>.json`。三种浏览器的故障测试全部拦截请求，不需要镜像账号。
- [限速脚本](../tests/audit/bandwidth.mjs)使用独立解压目录，比较同一内容的两个版本。每组三次，第二轮交换顺序。报告中冷访问模拟文本 gzip、每个来源的串行带宽预算和可选的共享下行。访客基线 3 Mbps、100 ms、浏览器 CPU 放慢 4 倍和 PHP 32 MiB，单独改变访客下行、延迟、CPU 或 PHP 限额。另测完整镜像及各方案。PHP 32、64 MiB 为上限，CPU 放慢只作用于浏览器。另用本机 HTTP 服务器测真实缓存，避免路由拦截禁用缓存。
- [报告脚本](../tests/audit/speed-report.mjs)检查安装包与静态包摘要、123 次限速样本、15 次 HTTP 访问、三种引擎及面板测试，核对 36 组相同页面在两种字体模式下的原始尺寸。另验证双站查看器 270 个区域、按实际可比区域核对叠图、差异按钮与内嵌 PNG 总数，输出 `dist/chirpy-reports-<主题版本>.zip`，包含四份 HTML、三份 JSON 和一份 TSV。报告 ZIP 只供阅读。
- [双站审计](reports/history/1.19.0/COMPATIBILITY.md)、[低带宽主机](reports/history/1.15.0/BANDWIDTH.md)、[CDN](reports/history/1.15.0/CDN.md)和[前端资源](reports/history/1.15.0/RESOURCES.md)记录历史结论。修改模板设置或列表时追加 `npm run audit:compare -- --browsing-only`。沿用以下 1.12.0 基线另测 SQL 与搜索，结果单独保留。

## 以 1.12.0 为基准的低带宽与实时搜索

先按上文准备独立 MySQL、EMLOG、Chromium 和双站样本，运行 `npm run build`。保留从 [1.12.0 源码](https://github.com/9jianxian/emtemp-chirpy/tree/2858907d665d8b03ab476c70f04dd5433c090711) 构建的旧安装包，复制到 `.work/stable-1.12.0.zip`。对照包 SHA-256 为 `c2bb313f58e163d033987981fb291042b5bc2b8900e8169c008fb8503770ea1d`。哈希不匹配时先查构建环境和文件差异，测试拒绝加载未知的旧 PHP 代码。

```sh
npm run audit:low
npm run audit:low:check
```

第一条命令在临时站部署两版，使用 1,000 篇合成文章和 32 MiB PHP 限额。分开测量关闭插件、只开启 tpl_options 的公开与空搜索。按版本交替，每组计时九次。随后在浏览器拦截全部流量，首页、普通文章、仅图表的独立页面分别模拟 1、2、3 Mbps 源站。另测 1 Mbps 仅本站、失败回退和延迟加载。模拟 CDN 使用包内锁定文件。详情见[限速方法](reports/history/1.13.0/LOW-BANDWIDTH.md)和[搜索结果](reports/history/1.13.0/SEARCH.md)。

第二条命令对照当前安装包摘要、查询计数、样本数量和流量，输出 `dist/chirpy-low-<主题版本>.html`、`dist/chirpy-search-<主题版本>.html`，并在 320、1440 px 检查离线表格。保存 `dist/chirpy-low-<主题版本>.json` 作为两份报告共同的原始记录。此次不执行扩容和混合压力测试。双站对照在临时路由中锁定本地模式以排除外部网络变量，默认 CDN 的 36 组外观对照随 `npm test` 单独验证。

## 隔离方式

- [构建原版](../tests/audit/prepare.mjs) 从构建缓存按完整提交号检出 Chirpy 和静态子模块。使用原版 PurgeCSS、Rollup、插件、Sass、Liquid、Kramdown 和 Rouge，执行生产模式的 `bundle exec jekyll build`。不读取移植版生成的模板或 CSS。锁定的上游文件保持原样，只添加测试配置和一篇测试文章。
- [启动测试站](../tests/audit/run.mjs) 将固定提交的 EMLOG 解压到 `.work/audit/session-*/emlog/`，直接解压待测 ZIP。脚本以 `--no-defaults` 和临时数据目录初始化独立 MySQL。服务仅绑定回环地址和动态端口，启动时用随机凭据配置测试账户。网站进程不持有初始化账户凭据。
- [生成数据](../tests/audit/seed.php) 仅限 CLI，按固定版本安装脚本的建表定义和默认选项建空库。五篇样本的标题、时间、置顶、分类、标签和摘要来自上游格式的元数据。正文直接取自同一份文件，写入后读取并核对 SHA-256。不同平台的分类、封面和作者字段分别映射。没有把 Kramdown 渲染结果写入 EMLOG。
- 1.3.1 起，双站采集完成后才向临时库追加[标签专项用例](../tests/audit/tags.mjs)。包含 51 个未使用标签、历史热门标签、重复和失效关联、草稿、待审核、定时文章、独立页面及特殊字符。检查右栏、搜索提示、标签索引、详情跳转、文章和搜索 JSON。这些数据不参与双站截图对照。
- 1.4.0 起，[边栏专项用例](../tests/audit/widgets.mjs)单独运行，使用真实 `tpl_options` 插件和临时库中的后台配置。先验证未设置开关时的原始面板，再写入开启值，从前台访问组件、存档与评论。配置由测试脚本写入，未模拟登录后台拖放，也不污染双站样本。完整双站对照保持扩展关闭。
- 1.4.1 起，边栏专项把[示例插件](../tests/sidebar_plugin.php)复制到临时 EMLOG 的 `content/plugins/reader/`，由核心的 `active_plugins` 加载。验证 `diff_side` 直接输出、钩子内定义回调、后台顺序和改名、空内容、缺失和重复编号以及按钮脚本。示例插件不进入安装包或双站截图，也不能代表其他插件的专有交互。
- 评论和浏览系列专项会给测试账户增加临时库插入权限。设置测试还允许在该临时库删除记录，用于原生设置写入与[导航回调验证](../tests/audit/menu.php)。1.5.0 起，[评论专项](../tests/audit/comments.mjs)在测试路由放行 `POST /index.php?action=addcom`。浏览器限于本次临时站点，测试库关闭邮件通知与验证码，启用审核。脚本提交一条虚构访客回复，重访文章确认待审核内容不可见，再由 CLI 核对入库内容、文章、父评论和审核状态。登录限制及验证码刷新另由日常测试模拟。
- 1.6.0 起，[搜索与导航专项](../tests/audit/browsing.mjs)验证 EMLOG 的全文搜索、分类筛选、特殊字符标签、作者、月日归档、导航缓存和密码表单。只在本次临时站提交样本密码，清除 Cookie 后复核保护。测试路由的 `POST /test-edit` 要求本次随机密钥、指定临时库和固定测试文章。它按后台保存顺序调用真实钩子并在库中修改预设标题，再次原样保存。此过程未登录后台，不接收外部文章内容。测试路由不进入 ZIP。
- Jekyll 生成的静态文件和 EMLOG 前台分别由临时 PHP HTTP 进程提供服务。静态站的渲染由 Ruby 完成。动态站经 [前台路由](../tests/audit/router.php) 进入 EMLOG 入口和控制器，使用真实缓存、数据库查询、模板钩子与站内搜索。浏览器只放行各自的站点资源和明确的本地替代资源。
- 正常完成后脚本关闭两个临时 HTTP 进程，向本次 MySQL 发送关闭请求，确认正常退出后清理该次临时数据目录。保留构建快照、日志和截图供排查。异常中断时先核对日志和进程所属的 `session-*` 目录，避免影响其他服务。
- 审计无需个人站点、登录账户、注册信息或真实文章。使用用户另行提供的站点前，须先说明用途并得到明确同意。

## 样本和控制变量

[Chirpy 7.6.0 源文件](https://github.com/cotes2020/jekyll-theme-chirpy/tree/ae1057257b3927d6474deb549bdfafa71244e080/_posts)中的四篇示例分别覆盖排版、写作、入门和站点图标。另加[中文测试文章](../tests/audit/2019-08-10-baseline.md)，覆盖五条任务、JavaScript、表格、重复标题、折叠和全文检索。今后新增用例时保持两端输入一致，避免事先清洗待测语法。

- 站点语言为简体中文，时区为上海，站名、简介、作者名和头像对齐。每页三篇，以五篇文章强制覆盖翻页。两端均保留平台特有的评论、许可、社交账号、关于页和搜索设置。它们会影响像素数据。
- 使用 [Playwright 对照脚本](../tests/audit/compare.mjs) 分别打开两个新浏览器上下文，设备像素比为 1，按视口控制深浅偏好。使用同一台机器上的字体环境，各自加载独立编译的 CSS 和脚本。视口测试使用桌面 Chromium，未模拟实体触控设备。
- 示例站外图片用相同的本地几何占位图替代，封面和正文图保留相应比例。MathJax 所需的外部字体请求映射到安装的同版本 npm 字体。外部视频只检查嵌入结构，播放器不联网。没有验证源图片内容、远端服务或视频播放。
- 1.12.0 的桌面 1440×960 和手机 390×844 各测 17 个浅色页面。除写作、入门和图标三篇上游文章外，其他 14 页加测上述两档深色、820×1180 平板、320×640 窄屏、844×390 横屏深色、1920×1080 宽屏，共 118 组。视口尺寸使用 CSS 像素。270 条记录包含 118 组首屏、8 组整页和 144 条局部记录。
- 首屏截图在交互前采集。等待字体和可见图片，禁用动画，至少间隔 160 毫秒再截一次首屏，用 `repeatPixels` 记录同页变化。这个数不从双站差异中扣除。整页截图前逐张滚动到可见正文图片。额外采集首张卡片、索引、桌面目录、手机目录弹窗、封面、图注、文末、分享和相邻文章等区域。局部图只测桌面和手机浅色。
- 1.5.0 起，样本封面的 `image.alt` 映射到 EMLOG 文章自定义字段 `chirpy_cover_caption`，让两端显示相同的说明。未填写时不生成说明行。正文原文不变。
- [结构和交互检查](../tests/audit/probes.mjs) 记录节点数量、任务文字坐标、目录与标题、代码及复制、图片属性、文章前后导航、搜索命中、错误和页面元数据。常规双站采集不发评论、不分享、不登录。检查长文局部差异时，对照 `article.layout` 中任务、脚注、回链及 Sass 示例的实际尺寸、起点、间距、颜色和字号，区分内容造成的纵向位移和组件本身的布局变化。

1.8.0 增加正文组件独立页面。Jekyll 使用[原生写法](../tests/audit/guide-jekyll.md)，EMLOG 使用[主题支持的 Markdown 和 HTML](../tests/audit/guide-emlog.md)。两边可见文案一致，分别保存原始输入的散列。这个页面用于隔离样式差异，四篇上游文章仍保留原文。桌面和手机浅色各增加一张整页及十二个局部对照，涵盖四种提示、引用、折叠两种状态、键盘标记、定义列表、视频、音频和 iframe。1.8.0 共采集 56 组首屏、6 组整页、66 组局部。

1.9.0 共 74 组首屏、6 组整页和 110 组局部。新增两档浅色视口的全站页脚、文章标题、描述、署名、第二张首页卡片与顶部导航，桌面另测资料区和右栏。页头的 `glyphs` 记录 Chromium 实际字形来源与数量。差异图的 `colorToGray`、`grayToColor` 和 `oneLevel` 是像素特征统计，不会从差异总数扣除，也不能单独确定渲染原因。

整页截图前，用 `getClientRects()` 判断图片是否参与布局，逐张滚到视口并等待解码。尚无宽高的懒加载图片也会进入检查。`imagePass` 给出应加载数、首屏后待加载数和失败数。`settledHeight` 记录滚动后高度，与首屏 `height` 分开读取。

## 读报告

展开测量数据，查看 `components` 的尺寸、纵向位置和计算样式。`review` 按采样属性、起点、像素、内容和配置列出待核项。前一段高度变化可影响后续所有组件的起点，需结合原图检查。内容页的 `resources` 记录同源资源采样。独立测量模板请求和卡片解析使用 `npm run test:perf`，口径见[维护手册](MAINTENANCE.md)。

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
