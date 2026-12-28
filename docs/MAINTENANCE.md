# 移植维护与排查手册

[返回项目首页](../README.md) · [协作约束](../AGENTS.md) · [版本记录](../CHANGELOG.md)

日常维护只使用 `main`，正式版本见 [Releases](https://github.com/9jianxian/emtemp-chirpy/releases)，旧移植版保存在 `archive`。开发、审核和发布分别参见[项目架构](development/ARCHITECTURE.md)、[测试层次](development/TESTING.md)和[发布步骤](development/RELEASE.md)。

## 图片、图表与管理页

- 以 [查看器测试](../tests/viewer.mjs) 复测三种图片模式。完成构建后可用 `node tests/browser.mjs dist/chirpy-emlog chromium viewer` 单测。输出为 `.work/viewer-chromium.json` 与 `.work/screenshots/viewer-*.png`。候选版遵循 CHIRPY_RESULTS。三引擎用例运行真实滚轮、鼠标和键盘输入，只有 Chromium 使用 CDP 模拟两个独立触点。
- 图表只移动已生成的 SVG 和紧挨的隐藏源节点，关闭后按原顺序还原。校验工具按钮、触点取消、切图、原图重试、作者链接、暗色封面及受限页面。查重复请求时先核对 [编译开关](../scripts/compile.mjs)、[灯箱初始化](../scripts/reader.mjs) 与 [性能用例](../tests/performance.mjs)。正文准备和图片状态在两个构建入口，通过同意事件衔接。
- [管理入口](../theme/plugins.php) 在初始化时执行。先验证角色、开关、唯一目标和请求令牌，操作或导出完成后才为需要展示的响应加载 [后台框架](../theme/admin_frame.php)。核对原生头尾的语言、令牌、菜单与快捷操作，前台和后台的样式不得串用。核心升级后检查浏览器 CSP 提示，逐项核对允许的初始化脚本。
- 在临时站执行 `npm run audit:settings`、`npm run audit:cache`、`npm run audit:pwa` 和 `npm run audit:theme`。检查菜单展开和往返、禁用入口、权限降级、确认取消、令牌不匹配及脱敏导出。完整步骤见[审计手册](AUDIT.md)。

## 后台控制台排查

- 在没有用户脚本的浏览器中打开模板列表，等预加载完成后再点「外观」中的设置入口。另测直接访问 `template.php?setting=1` 和关闭后重开。tpl_options 4.2.13 只在新请求前初始化编辑器表，缓存命中后仍会在 100 毫秒的回调中读取。主题只为当前表单补齐缺失的表。检查 `npm run audit:settings` 是否保留已有对象。
- 缓存、性能、站点检查共用 [admin_frame.php](../theme/admin_frame.php)。EMLOG Pro 2.6.41 的 layer.js 与 message.min.js 在页头创建样式块。运行 `npm run audit:cache` 和 `npm run audit:pwa`，核对控制台及样式表中的遮罩和消息规则。另在隔离页用同一响应策略验证未授权的样式块和脚本仍被拦截。
- 核心更新后若出现 CSP 错误，先检查资源路径和版本，核实可信源码再对照实际插入的 CSS 文本。按 [MDN 的样式哈希说明](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/style-src)保留空白，不含 style 标签。仅更新已审核的原生样式哈希。用户脚本报错可在该站点停用对应脚本后复查，无需放宽后台策略。

## 复现一次构建

在仓库根目录执行。需要 Git、Node.js 22.14+、npm、PHP CLI 7.4+，并启用 mbstring、DOM、libxml、JSON。Windows PowerShell 如禁止执行 npm.ps1，请用 `npm.cmd` 和 `npx.cmd`。

```sh
git status -sb
git remote -v
node --version
php -v
php -m
npm ci --ignore-scripts
npx playwright install chromium
npm test
```

`npm test` 使用仓库锁定的版本。首次构建需要联网获取 Git 快照及依赖，后续可复用 `.work/` 下的 Git 缓存。测试通过后，部署对象是 `dist/chirpy-emlog.zip`。出现错误时，已有 ZIP 可能仍是上次成功构建的版本。

| 需要核对的对象 | 仓库中的依据 | 安装包内的依据 |
| --- | --- | --- |
| EMLOG 主题版本 | [header.php](../theme/header.php)、[package.json](../package.json) | `header.php` 的 `Version` |
| Chirpy 和静态资源提交 | [upstream.lock.json](../upstream.lock.json) | `upstream.json` |
| 解析器版本和来源 | [markdown.mjs](../scripts/markdown.mjs) | `lib/markdown/versions.json` 和各库许可证 |
| 构建工具版本 | [package-lock.json](../package-lock.json) | 构建工具只在开发机与 CI 使用 |

Windows 上如果资源管理器占用 `dist/chirpy-emlog` 导致重命名返回 `EPERM`，构建会逐个比对现有文件、旧 ZIP 与新清单。只有所有现有文件与旧包相同且仍属于新清单时才允许原地写入。遇到修改、链接、废弃文件或锁定文件，关闭占用程序，备份本地改动后再重新构建。以成功退出的安装包为准。

## 应用安装与交付检查

完整包和轻量包使用[同一打包器](../scripts/installer.mjs)。`views/integrity.json` 列出公共文件的 SHA-256，排除清单自身和可选语音词典。[站点检查](../theme/health_admin.php)仅手动读取，不自动修复。遇到不一致时先对照可信发布包和预期改动。检查代理后的响应头和 Cookie 需要在实际站点上单独进行。

涉及正文尺寸或媒体加载时检查 [PHP 适配](../theme/content.php)和[慢图测试](../tests/stability.mjs)。运行 `npm test`、`npm run test:engines`，逐引擎核对 `.work/late-*.json` 与 `.work/stability-*.json`。手动滚动优先，统一占位不能覆盖作者尺寸。

运行 `npm test` 后使用 `npm run audit:theme` 审查本次交付包。不要直接修改生成的视图。清单和 Worker 请求经 [plugins.php](../theme/plugins.php) 分派到 [pwa.php](../theme/pwa.php)。编译时移除上游更新提示，Worker 安装时检查归属并调用 `skipWaiting()`。前台不监听控制器变化来刷新页面。两种启用模式均不拦截 `beforeinstallprompt`，普通页面页脚无安装按钮或占位。[构建脚本](../scripts/build.mjs)用内含断网页和白名单摘要的 Worker 源码计算缓存版本。修改 [Worker](../scripts/worker.js) 时同时检查停用脚本，保持注册地址稳定，避免遗留旧注册。

[专项复测](AUDIT.md)使用 `npm run audit:pwa`，出现更新问题时先比对浏览器控制器地址和作用域，确认服务器响应 MIME、禁止缓存头和真实构建版本。移除或回滚前按[停用流程](PWA.md)处理。不要注销其他应用的 Worker 或执行全域清理。

## 设置和版权声明

- 先检查 [options.php](../theme/options.php) 的默认值，再核对插件实际生成的控件。插件默认页选项会选第一项，主题使用编号 0 明确表示不绑定。图片控件可能补全站点前缀。开关关闭须存 0。自定义声明应验证文末、页脚、空值、换行、转义和旧 CC 状态。
- 只在模板管理页加载 [设置脚本](../theme/assets/js/settings.js)。插件异步插入表单并自动提交，切换分组、隐藏字段和关闭弹层都需保留配置。新字段运行 `npm run docs:build` 更新[清单](CONFIGURATION.md)和[表单用例](../tests/audit/settings.mjs)。通过 `npm run audit:settings` 验证整表保存、重开及恢复。面板和跨浏览器专项按[复测步骤](AUDIT.md)执行。
- 公开地址模板只替换路径中的一个资源提交，设置预览和运行时读取同一静态资源锁。修改地址或优先级需检查旧版 `cdn`、显式公共、完整镜像、仅本站及错误地址。不要让设置页自动联网。单独联机抽测用 `npm run audit:cdn`。

## 静态资源与限速复现

1. 先查看「CDN 与资源 → 公共资源」和 `CHIRPY_LOCAL_ASSETS`。强制本站优先。匿名窗口核对生成的 `theme-cdn.min.js` 和按页选择的脚本。仅本站模式使用原版字体时，才预加载本站常规字体。
2. [构建清单](../scripts/delivery.mjs)将锁定的资源子模块提交号、文件路径、SHA-384 和本地缓存键编入[浏览器加载器](../scripts/delivery-loader.js)。同步上游后核对文件名和插件依赖顺序，检查 CDN 返回的文件与安装包相同，响应支持匿名跨域。不允许使用浮动版本和外部输入的脚本路径。
3. 运行 `npm test`。检查在线模拟、全部阻断、内容校验失败、超时、仅本站五种情况。测试夹具默认固定本站模式，带 `delivery` 的用例走生产默认值，网络拦截只提供当前包的不可变副本。生产模式参数不读取该测试标记。
4. 按[专项步骤](AUDIT.md)复现低带宽与搜索。容量和流量分开核对，区分源站字节、CDN 字节、PHP 时间和浏览器模拟时间。切换后清理整页缓存，确认外部 CSP 或反向代理没有破坏回退。

## 跟进上游

1. 记录当前分支、提交及锁文件。用 `npm run check` 查询 Chirpy 的 `master`。仅修复本地适配时用 `npm test`，保持已验证的上游基线。
2. 执行 `npm run sync` 跟踪最新提交，或用 `npm run sync -- <标签或完整提交号>` 指定目标。脚本从该提交读取 `assets/lib` 的子模块提交。两者一起构建，验证通过后更新锁文件。
3. 用 `git diff -- upstream.lock.json` 查看变更。核对布局、资源版本、许可证和屏幕截图。将必须的适配变更与锁文件一起提交，避免协作者只能在已有缓存上构建。
4. 持续跟踪可用 `npm run watch -- 10`。它每十分钟检查一次。上游未变化且已有 ZIP 时会跳过构建，本地代码修改后需另行运行测试。避免多个进程同时更新同一份安装包。

### 先检查候选版本

1. 运行 `npm run candidate:check`。它比较上游 master 与稳定提交。已验证的相同候选仅在适配源码、测试、清单和锁文件一致，且 ZIP 校验通过时复用。没有新提交时可用 `npm run candidate -- <完整提交号>` 指定版本演练。
2. 在 [候选报告](../scripts/upstream.mjs) 输出的独立目录中核对 `report.json` 和 `report.md`。文件分类来自两个 Git 树的实际路径差异，删除与新增均计入。静态资源子模块记录新旧提交。分类仅提示优先检查的位置，不能证明运行时兼容性。
3. 验证失败时查看报告中的阶段与命令行日志。失败目录不作为已验证缓存，`latest.json` 仅索引上次通过的候选。成功时核对 ZIP 的 SHA-256、候选锁文件、`screenshots/` 和 `performance.json`。需要应用时固定到报告中的完整提交，运行 `npm run sync -- <提交号>` 后再进行双站审计。
4. 开发机轮询用 `npm run candidate:watch -- 10`。定时环境可直接调用 `npm run candidate:check`，工作目录设为仓库根目录，避免定时任务重叠。与原 `watch` 命令分开使用。推送 `main`、每日 UTC 03:17 和手动操作均可触发[自动检查](../.github/workflows/upstream.yml)。预演固定 `main` 的触发提交，有更新时在 GitHub Actions 的 `upstream-review` 中查看结果。

5. 使用 `npm run test:review` 离线核对 [Issue 与草稿 PR](../scripts/upstream-review.mjs)。排查权限时先看 discover、preview、notify 各任务结果。禁止给预演任务增加写权限。重复任务只更新变动的记录，人工开始评审或推送过的分支留给维护者处理。详见[审核流程](development/UPSTREAM.md)。

在候选目录下查看 `comparison.md` 与 `comparison.json`。`stable/` 保存本次从根锁文件重建的稳定版，候选目录根部保存目标版本。两个构建都使用当前适配代码。先查看有变化的条目，再点开四幅原图核对。两侧都变时还要看版内偏差和上游文件范围。主题发布版本之间的比较另用解压包和专项测试。稳定构建或候选验证失败时先看 `report.json` 的阶段，截图数与最后一张图也会在构建工作流的失败通知中显示。

### 同步失败时

| 报错或症状 | 排查位置 | 处理方法 |
| --- | --- | --- |
| `Review upstream changes` | [build.mjs](../scripts/build.mjs) 中的入口校验 | 比较新旧 `purgecss.js`、`rollup.config.js` 或 `_includes/refactor-content.html`。确认构建行为与正文结构，完成适配后再更新对应校验值 |
| `Expected one match`、`Unmatched Liquid block` | [bindings.mjs](../scripts/bindings.mjs)、[compile.mjs](../scripts/compile.mjs) | 对照新布局修正匹配条件和动态绑定。保留缺失及重复匹配检测 |
| `Update locked dependency`、MathJax 字体验证失败 | 上游依赖范围、静态资源及本地 npm 锁文件 | 对齐依赖版本，重新执行干净安装和全量测试 |
| 视觉差异超限 | `.work/screenshots/` 的同名 `-emlog.png` 和 `-reference.png` | 先对齐字体、浏览器和视口，再比较 DOM 层级、类名、样式与动态字段 |
| 页面仍有旧效果 | 安装目录和缓存 | 核实启用的是 `chirpy-emlog`，确认包内版本和解析器清单，检查页面缓存、CDN 和 PHP OPcache |

已缓存两个提交时，可在本地查看上游原始差异。

```sh
git -C .work/upstream diff <旧提交> <新提交> -- _layouts _includes _sass _javascript rollup.config.js purgecss.js
```

## 原文到页面的路径

当前字段对照基于 EMLOG Pro 2.6.41。升级 EMLOG 时重新检查 `include/model/log_model.php`、`include/controller/log_controller.php`、`include/controller/search_controller.php` 与 `init.php`。

| 入口 | 数据流 | 结果 |
| --- | --- | --- |
| 文章、独立页面 | `getOneLogForHome()` → `article_content_echo` → [plugins.php](../theme/plugins.php) | 读取 `content_raw`、`excerpt_raw`。正文交给后续插件继续过滤，详情页摘要提取最多 300 字符 |
| 首页、普通搜索、作者及月份列表 | `getLogsForHome()` → `ch_cards()` → `ch_summary()` | 摘要经 HTML 转义进入卡片 |
| 实时搜索 | 同一组卡片 → `ch_search()` → `Output::ok()` | JSON 的 `content` 是摘要。前端用 `textContent` 显示 |
| 相关文章 | `ch_related()` → `ch_cards()` | 使用相同摘要规则 |
| 分类和标签详情 | `ch_cards(..., false)` | 上游只展示标题和日期，跳过原文解析 |

列表记录通常直接包含原始 `excerpt` 和 `content`。同时提供 `excerpt_raw` 或 `content_raw` 时优先使用对应的原文字段。旧控制器缺少详情正文原文时，仅详情钩子可按文章 ID 用 `getDetail()` 补取。列表缺少两份原文时显示空摘要。

### 统计缓存和归档

- [缓存实现](../theme/catalog.php)使用 `content/cache/chirpy12-站点标识/`。仅在已启用的请求中初始化。独立目录建议预先建在站点根目录外，在 EMLOG 配置定义 `CHIRPY_CACHE_DIR` 为规范绝对路径。PHP 进程须能创建文件、加锁、重命名和清理。父目录不能允许所有人写入，站点子目录权限为 0700，数据文件为 0600。Windows 上另核对 ACL。
- 原生设置插件内先启用「显示缓存管理入口」，再从后台「数据」进入 [Chirpy 缓存](../theme/cache_admin.php)。面板不执行任意路径或回调。只允许管理员带当前会话的 POST 令牌执行预热、清理、读写自检与状态导出。自检会建私有目录并写入、核对、删除一份随机试写文件。导出仅列白名单字段。锁忙时稍后重试，出现待刷新提示时执行预热，并检查目录私有权限和文件锁。预热推荐只算最近三篇无密码公开文章的候选编号。空推荐最多缓存 60 秒。按类清理会轮换该类版本，清理无效项保留尚有效的文件。
- 目录不可用、密钥太短、锁超时、记录签名或结构错误时按实时路径处理。检查磁盘配额、PHP 日志、站点密钥、路径规范化和 Web 访问限制。1.11 的 `chirpy11-*.php` 留给旧版本，回滚前刷新旧版缓存版本号。关闭期间修改文章后，重新启用前也要更新「手动刷新缓存」。
- 执行 `npm run audit:cache` 核对文件身份、并发失效、临时库角色和管理操作。检查 `dist/chirpy-cache-<主题版本>.html` 的未测项目及包摘要。具体边界见[缓存审计](reports/history/1.13.0/CACHE-SECURITY.md)。
- [编辑钩子](../theme/plugins.php)监听保存、删除、审核及后台批量处理。缓存键还包含站点、表前缀、人工版本号和核心缓存文件状态。外部导入程序在成功提交且主题已加载的情况下可调用 `chirpy_expire_catalog()`。未触发钩子的直接写库不能保证立即生效。多节点部署须共享可锁定的缓存目录，或关闭缓存。只缓存公开标签统计和推荐编号。
- [归档](../theme/timeline.php)按 PHP 当前时区计算起止时间，排序先日期后文章编号。`ch_year` 和 `ch_part` 仅在按年模式生效。空年份返回相邻年份和空状态。完整模式仍由上游时间线布局渲染。筛选脚本只出现在启用筛选的非空标签索引。
- 执行 `npm test`，核对缓存过期、损坏、并发写入期间失效、目录不可用、保护文章、关闭功能时的资源及链接。再执行 `npm run audit:compare -- --browsing-only` 和 `npm run audit:compare -- --comments-only` 核对真实后台选项、翻页、原生审核、锚点和回复。压测入口与临时库说明见[审计手册](AUDIT.md)。

### 登录用户安装 PWA 与缓存隔离

在独立站执行 `npm run audit:pwa`。用全新的普通 Chrome 配置核对已登录、退出后的安装清单和可安装性错误，分别验证前台自动注册与后台手动注册。用管理员打开未带预览参数的草稿、待审、定时文章和已解锁的密码文章，核对安装入口、响应头和退出后的授权。逐项核对 Cache Storage 的地址、请求头及内容摘要。另测令牌、过期页面、重复注册、其他应用占用和代理响应。`npm run audit:pwa:engines` 复测跨浏览器注册和离线恢复。[排查说明](PWA.md)

### 导航生命周期与页脚

- [回调](../theme/callback.php)仅由管理员执行。启用或升级时按本站路径逐项去重，通过 `Navi_Model` 追加并刷新导航缓存。`chirpy_menu.entries` 记录本模板创建的编号。手工升级的首次检查由 [adm_head](../theme/plugins.php) 触发。排查时先核对站点路径、导航隐藏状态和存储记录，不要按名称批量删除。
- 执行 `npm run audit:settings`。除了实际后台的保存回显，还会在同一临时库执行[模板回调](../tests/audit/menu.php)，覆盖子目录、重复启用、旧版入口、拖动、改址和删除。另跑浏览专项检查默认与自定义菜单。
- [编译器](../scripts/compile.mjs)将[底部信息](../theme/site_notes.php)放在上游结束标签前。EMLOG 站长 HTML 保留原值，主题附加文字仍转义。`index_footer` 保持原挂载点。`npm test` 验证桌面与窄屏布局，`npm run audit:theme` 核对打包后八种布局的顺序和挂载次数。

### 前台插件挂载点

[EMLOG 模板开发指南](https://www.emlog.net/docs/dev/template/)要求保留下表前四项。EMLOG 先载入模板入口，Chirpy 在编译布局到达对应位置时才执行插件。不要在入口加载时提前输出，也不要在生成视图里重复调用。

| 挂载点 | 调用文件 | 执行位置 |
| --- | --- | --- |
| `index_head` | [header.php](../theme/header.php) | 全部前台 HTML 的 `<head>` 内。启用静态镜像后仍在资源模板外 |
| `index_footer` | [footer.php](../theme/footer.php) | 站长底部信息之后，`</body>` 之前 |
| `index_loglist_top` | [log_list.php](../theme/log_list.php) | 首页、分类、标签、作者、日期和搜索结果的文章列表之前，含空列表 |
| `log_related` | [echo_log.php](../theme/echo_log.php)、[page.php](../theme/page.php) | 文章或普通独立页正文之后、评论之前。沿用控制器的 `$logData`，关闭评论仍执行 |
| `index_navi_ext` | [header.php](../theme/header.php) | 左侧导航列表之后、`</nav>` 之前，两种导航均执行 |
| `diff_side` | [widgets.php](../theme/widgets.php) | 开启 EMLOG 边栏后，在组件循环前执行一次 |

分类、标签和归档总览、密码输入页与 404 不触发列表或正文挂载点。实时搜索只返回 JSON。登录与注册沿用 EMLOG 原生页面，`login_ext`、`signup_ext` 由对应表单执行。

运行 `npm run audit:theme` 检查安装包入口和八种布局，再运行 `npm run audit:pwa`，用[临时插件](../tests/audit/probe.php)核对执行次数、位置和文章编号。插件只装入独立测试站。

### 搜索、翻页和左侧导航

1. 搜索数量不符时，先确认 EMLOG 是否开启全文搜索。检查 `?keyword=关键词` 与同条件的 `&chirpy_results=1`，实时结果只返回本页允许展示的卡片。接口异常时前端保留普通搜索链接。不要把站内全文预先发送给浏览器。
2. 核对 `Search_Controller` 提供的关键词、`sid`、总数和页数。控制器的 `pageurl` 未保留分类筛选，主题还原转义后的关键词再编码。标签使用原名编码一次交给 `Url::tag()`。用 `C++ & C#` 检查第二页和回到第一页的链接。
3. 检查 `tpl_options` 里的 `ch_navigation` 和 EMLOG 的 `navi` 缓存。仅启用时读菜单，按顺序处理顶层、`children` 中的分类及 `childnavi` 中的自定义子项。子项不再单独展示。核对当前页、分页、父级展开、隐藏项和新窗口。无有效项目时应恢复原版菜单。切换右侧边栏不应改变左侧导航。
4. 图标为空时检查 `ch_icons` 和 `ch_links` 的分隔符、名称和随包提供的图标。未配置社交链接时保留默认 RSS。只有二维码或有效的 EMLOG 菜单需要加载导航脚本。长站点名和副标题允许换行，额外页脚文字按纯文本输出。

[浏览器测试](../tests/browsing.mjs)使用子目录地址，模拟中文输入法、慢请求、清空、切换关键词、HTTP 503 和取消。日志中两次模拟的 503 分别对应桌面和手机，均须出现进入普通搜索的链接。测试还检查默认导航、菜单键盘操作、二维码焦点、28 页分页和 320 至 1920 px 布局。首次按[审计步骤](AUDIT.md)准备样本，运行 `npm run audit:compare -- --browsing-only` 验证原生检索、密码表单和导航缓存。

### 旧文章没有出现在最近更新

默认面板使用 `newlog`。开启 `ch_updates` 后，[编辑钩子](../theme/plugins.php)在 `pre_save_log` 按 `as_logid` 取已发布文章快照，在 `save_log` 用实际文章 ID 复查。标题、摘要、正文或封面改变后才把时间写入 `chirpy_edits` 的 `edit_文章ID`。快照只在当前请求中使用。

确认编辑发生在开关开启之后，保存前后文章均公开且已到发布时间。[排序查询](../theme/updates.php)使用有效编辑时间，缺失时按发布日期，取前五篇。检查当前右栏是否为 Chirpy 默认面板。独立专项会修改一篇旧文并原样再保存，验证排序和时间。它不模拟后台账号登录，也无法覆盖绕过保存钩子的插件。

### 标签缺失、数量不符或点开后没有文章

1. 先区分右栏和手机提示的热门前 10、`?chirpy=tags` 的全部已用标签、文章底部和搜索结果的单篇标签。EMLOG Pro 2.6.41 的 `Cache::mc_tags()` 只取最新 50 个标签，按逗号估算次数，可包含未使用的标签。1.3.1 起这几个入口均不依赖该缓存。
2. 核对 `blog.tags` 中的标签 ID 与 `tag.gid` 中的文章 ID。前者是文章保存顺序，后者供 EMLOG 的 `Tag_Controller` 查询详情。主题只计双方均有记录的关联。若数据导入后只保留了一侧，主题不会猜测或回写缺失的关联。核心详情页仍可能列出仅在 `tag.gid` 里残留的文章。
3. [ch_tag_catalog()](../theme/module.php) 在普通页面最多用两次批量查询读取有效文章的 ID、标签 ID 和标签表的 ID、名称、关联。默认公开范围与 `getLogsForHome()` 相同，包含可列出标题的加密文章，未读取正文或密码。打开 `ch_private_tags` 后，主题统计、搜索标签和推荐额外排除密码文章。文章数相同时按标签名自然排序。控制器授权的草稿预览仅在当前文章下显示草稿标签。实时搜索只查当前结果包含的标签 ID。
4. 检查 `Url::tag()` 得到的链接。中文、空格、`C++`、`#` 和 `&` 应一次解码还原数据库原名。区分数据中原本的 `&amp;` 字符串与 HTML 转义的 `&`。搜索 JSON 返回纯文本。
5. 日常使用 `npm test`。按[审计复现](AUDIT.md)准备好环境后，执行 `npm run audit:compare -- --tags-only` 在临时 EMLOG 上验证已打包的 ZIP。完整审计还会在截图完成后自动执行同一测试。

### 边栏设置和回归

1. 核对[模板选项](../theme/options.php)的 `ch_sidebar`。只有值为 `1` 时加载[组件数据](../theme/widgets.php)和[视图](../theme/side.php)。没有插件或未开启时，继续用上游 `update-list` 和 `trending-tags`。开启后即使后台组合为空也尊重空配置。
2. 后台 `admin/widgets.php` 保存 `widgets1`、`widget_title`、`custom_widget`。使用 `Option::get()` 读取数组，支持「原名 (新名)」、空标题和多个 `custom_wg_N`。过期编号和重复项忽略。自定义内容按 EMLOG 原生 HTML 输出，只交给可信管理员维护。
3. 最新文章和链接读取 EMLOG 缓存。热门文章使用 `getHotLog()` 读取 `index_hotlog_sort`，支持 `views` 和 `comments`。微语按 `index_newtwnum` 读取公开原文。最新评论使用核心缓存中的页码、显示条数和截断长度，批量检查评论和文章状态，过滤后可能少于设置条数。日历和存档只查询一次已发布的文章日期，按站点时区分组，并用 `Url::record()` 跳转。
4. [编译器](../scripts/compile.mjs)保持原始面板和目录的绑定。仅有组件输出时才引入[独立样式](../theme/assets/css/widgets.css)、[交互](../theme/assets/js/widgets.js)和移动端入口。若上游修改 `xl` 断点，核对 CSS、弹层关闭逻辑与 `_sass/abstracts/_breakpoints.scss`。切换桌面和小屏时只移动同一份组件节点。
5. `npm test` 执行[边栏浏览器测试](../tests/widgets.mjs)，核对默认资源、标题和标签样式、年月切换、滚动、平板宽度切换、手机搜索与弹层。截图位于 `.work/screenshots/widgets*.png`。按[审计说明](AUDIT.md)准备环境后另行运行 `npm run audit:compare -- --widgets-only`，在独立 EMLOG 中核对真实插件和数据库。两次测试均不使用个人站点。

### 第三方组件排查

1. 确认 EMLOG 已启用插件。只开启模板设置不会自动注册第三方组件。核心通过 `init.php` 加载已启用插件。先检查插件使用的是直接输出还是按组合调用。参考[测试插件](../tests/sidebar_plugin.php)，两种方式可以同时存在。
2. `diff_side` 在遍历组合前执行一次。直接输出位于 `[data-hook="diff_side"]`，顺序由插件挂载决定。该钩子也可以只定义函数。如果插件用此方式提供组件，检查 `widgets1` 中是否有对应编号。例如 `reader_books` 对应 `widget_reader_books($title)`。后台注册和保存编号由插件负责。
3. 主题只调用已加载的全局 `widget_*` 函数，编号按 PHP 函数名后缀校验。保留内置编号和 `custom_wg_` 前缀。函数最多有一个必填参数。传入的标题已经 HTML 转义，空标题保留为空字符串。与 EMLOG 默认模板一样，函数直接输出内容，单独的返回值不显示。插件负责自己的可见性校验和动态字段转义。回调抛出异常时，检查 PHP 错误日志中的 `Chirpy sidebar` 和组件名。
4. 在 `.ch-widgets > .ch-plugin[data-widget="reader_books"]` 内检查插件的原有节点。样式适配常用的 `.widget-title`、`.widget-list`、`.panel-heading`、`.card-header`、普通标题和简单表单。特殊布局按组件编号限定选择器。不要全局替换类名、重复插入标题或复制脚本。手机弹层复用已有节点。支持 `moveBefore` 的浏览器还可保留嵌入页状态，旧浏览器移动时可能重新加载 iframe。
5. `npm test` 覆盖标题转义、未启用或缺失的回调、异常、空内容、嵌套输出缓冲、计算样式、表单和移动端开合。执行 `npm run audit:compare -- --widgets-only` 验证真实的插件加载与后台配置读取逻辑。测试插件只复制到本次临时站点。

### 摘要处理顺序

1. 先检查文章密码。只要设置了密码就显示统一提示，即使当前访客已在详情页解锁也如此。EMLOG 可能只遮盖了摘要字段，列表行仍包含正文。
2. 选择非空白的手写摘要，否则选择正文。使用独立的 [Renderer](../theme/markdown.php) 实例解析完整 Markdown，再截取文本，避免截断链接和格式标记。
3. `ch_preview_text()` 优先提取段落，去掉嵌入媒体、脚本和 Mermaid 源码，过滤常见短代码标签并保留行内示例。没有段落时取首份可用的代码、表格、块级公式或图片替代文字。解码实体，合并空白。卡片超过 200 字符时预留 `...` 并尽量避免截断英文单词。
4. 分别在 HTML 和浏览器文本节点输出。EMLOG 内部可能仍会构造旧版 HTML，主题列表完全忽略 `log_description`。搜索范围及命中顺序由 EMLOG 决定。

**插件可见性。** 清理短代码标签只能改善展示，无法判断标签内的访问权限。列表不会重放正文插件。启用受限内容插件时，使用可公开的手写摘要，并用未登录访客检查首页、搜索 JSON 和相关文章。需要适配具体插件时，先查明它的可见性接口，在读取原文前判断权限，并补充受限内容的回归测试。

### 正文与性能回归

公式检查用 `node tests/browser.mjs dist/chirpy-emlog chromium math`。对照[标准 TeX 输入](../tests/math.md)，检查 [MathJax 收到的原文](../tests/math.mjs)、分数、矩阵行数、错误节点和窄屏横向滚动。仅检查容器数量会漏掉命令被排成字母的错误。执行 `npm run audit:compare -- --browsing-only` 验证临时数据库的实际渲染。

行内公式由 [Renderer](../theme/markdown.php) 在 Markdown 强调解析之前识别。保留原文中的 TeX 命令、换行、代码示例和转义的任务、提示标记。[PHP 回归](../tests/smoke.mjs)另用重复转义样本检查反斜杠是否原样输出，不要求错误写法排版成功。
提示框由 `Renderer::blockQuote()` 识别首行标记。默认保留 Chirpy 的 `blockquote.prompt-*`。在「阅读体验」开启 `ch_github_alerts` 后，正文解析器区分五种标记，输出 `div.markdown-alert`。标题和图标来自固定映射，正文仍由 Parsedown 解析。只有包含此类提示块的文章和独立页面加载[独立样式](../theme/assets/css/alerts.css)。摘要使用默认解析器，阅读字数排除新增标题。

运行 `npm test` 和 `npm run audit:settings`，核对[五种提示样例](../tests/alerts.md)与[混排样例](../tests/complex.md)。对已构建安装目录，可执行 `node tests/browser.mjs dist/chirpy-emlog chromium alerts` 单独复查。检查普通引用、代码围栏、窄屏表格、主题切换、后端开关保存与还原。使用[浏览器检查](../tests/complex.mjs)复现键盘、原生播放器控件和图表对话框。双站正文页的两份输入见[审计指南](AUDIT.md)。

构建后运行 `npm run test:perf`。也可直接运行 `php tests/fixture.php dist/chirpy-emlog "benchmark=1&reader=1"`。基准使用 20 张无手写摘要、无自定义封面的测试卡片，预热后取七轮中位数。标题列表、普通摘要、摘要加首图三种路径的渲染器加载次数应为 0、20、20。多于预期时先检查 `ch_cards()` 传给 `ch_cover()` 的正文解析结果。手写摘要与首图取自两份不同原文时需各自解析。

[性能脚本](../tests/performance.mjs) 逐页启动新浏览器上下文，把模板资源的请求数、响应体字节数、加载时间和主栏元素数写入 `.work/performance.json`。范围限本机测试页面，排除外站媒体。断言解析次数和必需或不应出现的资源，耗时只用于观察。缺少目录、灯箱或复制功能时，依次核对 `ch_render()` 中的内容判断、[视图编译](../scripts/compile.mjs) 和浏览器实际请求。测试真实模板选项、搜索和媒体开关用 `npm run audit:compare -- --browsing-only`。

延迟渲染的开关和资源路径由模板编译与 `ch_render()` 共同决定。[加载器](../theme/assets/js/deferred.js) 按正文块观察距离。Mermaid 沿用上游的源码备份与主题重绘，MathJax 遇到标记、宏及跨块定界符时尽量按文档顺序排版。首次加载失败时保留原文并标记 `data-ch-render-error`。检查网络面板应只有本地资源。若正在排查首屏渲染，先关闭两个选项，再单独开启各项。

性能样本增加长标题卡片、标签、空搜索、密码页和同一长文的立即与延迟两种模式，共 12 类。核对两种普通字体各请求一次、图表和公式库首次滚动前零请求、滚过两段后各加载一次。PHP 用例分别传入 20 和 200 条列表记录，统计卡片和实时检索标签路径的查询次数。该计数不含 EMLOG 控制器与第三方插件。

`npm run test:perf` 另开仅服务测试页面和静态资源的临时回环端口。相同浏览器上下文先冷后热，页面不缓存，静态文件缓存一小时。记录 `.work/vitals.json` 中的模板传输量、缓存复用、最大内容绘制时间和累积布局偏移。该组使用 390×844、慢图延迟 500 ms，与截获本地资源的十二类页面测量分开。正文高度变化保存在 `.work/stability-浏览器名.json`。比较时固定浏览器、字体和量测方法。

### 代码高亮和正文组件

1. [语言打包脚本](../scripts/prism.mjs)从 Prism 的 `components.json` 读取别名和必需依赖，通过锁定的 `_includes/language-alias.html` 生成标题。扩展包分为 `web`、`shell`、`data` 和 `languages`。新增语言时确保依赖在基础包或同包前面，不能假设另一扩展包一定加载。
2. `ch_prism_packs()` 只对含 `<pre>` 的文章和页面读取 `views/prism.json`。排查缺色时检查围栏的语言名、清单、脚本加载顺序和 `applyHighlight()` 转换的 Rouge 类名。高亮前后的文本必须相同，未知语言或着色失败时保留原文。代码块标题、复制按钮、行号和长行滚动均需复测。
3. 扩充[正文样本](../tests/article.md)与[浏览器用例](../tests/article.mjs)。保留 320 px 窄屏、深浅色、1 至 3 张推荐卡片、图注和脚注双向跳转。封面说明来自 `fields['chirpy_cover_caption']`，空值不生成说明行。脚注只移除解析器生成的额外分隔线，保留目标 ID。
4. [参照片段](../tests/reference.mjs)使用独立的 Kramdown 和 Rouge 样本。更新时先核对 Jekyll 生产输出，尤其是任务图标后的空白。长文中同一组件截图高度相差 1 px 时，检查报告里的 `article.layout` 起点和实际高度，同时保留原图。
5. 如果 JavaScript 示例只有个别字符边缘出现差异，核对标识符与空格的分词。浏览器对每段文字分别取整，字符串起点差 1/64 px 也可能只在某个平台上改变像素。日常测试同时比较字符串起点与整块截图，保留原始浮点值。

### 评论区排查

- 先核对全站评论开关、文章设置、登录限制和审核开关。[评论模板](../theme/comments.php)使用控制器提供的公开评论树、分页与验证码，沿用核心的 `gid`、`pid` 和 `index.php?action=addcom`。头像取自站内缓存，不向第三方传递邮箱。停用评论后有公开历史记录的文章仍可阅读旧评论。
- 日常测试覆盖登录态、表单校验、验证码刷新、回复对象、取消回复后保留草稿和手机遮挡。首次按[双站审计步骤](AUDIT.md)准备样本和 ZIP，再运行 `npm run audit:compare -- --comments-only`。该命令在独立临时库提交一条测试回复，核对父评论、审核状态、前台可见性和分页。不要改为向已有站点提交。

### 升级解析器

三套库的版本在 [markdown.mjs](../scripts/markdown.mjs) 单独固定。确认目标标签对应的完整 Git 提交、PHP 最低版本、许可证路径和依赖约束。Extended 的 v2.3.0 标签内仍声明 `VERSION = '2.2.1'`，以构建清单中的实际提交为准。检查命名空间改写、父类、版本检查与 DOM 类引用，确保全局旧类已加载时也能运行。

## 阅读交互与图片排查

标题 ID 由[正文适配脚本](../theme/assets/js/emlog.js)在目录初始化前按可见文本生成。新旧规则分别计算重复序号，旧 ID 仅在可用时放到标题内已有的 `span` 上。[阅读脚本](../theme/assets/js/reader.js)把旧链接和旧阅读记录定位到同一个标题。构建后可用 `node tests/browser.mjs dist/chirpy-emlog chromium anchors` 单测中英文标点、连续空格、重名、指定 ID、目录跳转和独立页面。

先用[阅读样本](../tests/reading.md)和[浏览器用例](../tests/reading.mjs)复现。执行 `npm test`，查看 `.work/screenshots/reader-*`。跨引擎检查在构建完成后单独运行。

```sh
npx playwright install firefox webkit
npm run test:engines
npm run audit:compare -- --browsing-only
```

如使用自定义 Playwright 缓存，在安装和运行时指定同一个 `PLAYWRIGHT_BROWSERS_PATH`。最后一项要先按[审计说明](AUDIT.md)准备独立站点。

构建后可用 `node tests/browser.mjs dist/chirpy-emlog chromium reading` 单测阅读组件。目录截图先准备独立的参考标题，限制在正文以外且不扩展页面滚动范围。两侧桌面目录从页顶滚动 530 像素，等待吸顶、字体和动画稳定，然后重建目录布局并恢复原始样式。核对重排前后的滚动位置、目录、各链接、文字区域和当前项，再对照两侧几何数据和原始像素。若 CI 失败，查看截图产物中对应的 `reader-toc-*` 或 `reader-popup-*` 原图，先排查滚动、字体加载与选中项，再检查样式。

| 现象 | 检查方法 |
| --- | --- |
| 目录没有出现或多出条目 | 核对文章字段、全站层级、二三级标题、跳过标记和正文选择器。检查[构建适配](../scripts/reader.mjs)的唯一匹配是否仍适用于上游。保留已有 HTML 锚点 |
| 长文定位偏移 | 测试中文和重复标题、慢图和字体重排。打开长目录时当前项须在可视区内。检查减少动画时的关闭、焦点、搜索返回位置和旋转后页面滚动 |
| 记忆未生效 | 在无片段地址重新打开文章，检查站点路径、文章编号、时间和比例，再看章节标识与段落偏移。退出页面才保存。用例覆盖插入前文、章节内插段、旋转、失效标题、旧版进度、锚点和密码页 |
| 本地图片未预留高度 | 确认模板设置、附件表路径和有效原图宽高。`content/uploadfile/YYYYMM/` 之外的链接、已有 HTML 属性和摘要不自动处理。检查缩略图记录的 `thum-` 前缀，核对原图载入后预览样式是否移除 |
| 封面与灯箱不同 | 切换主题后检查图片、外链和灯箱缓存，实际前后翻图。阻塞原图核对低清预览和高度，模拟失败核对替代文字。核对密码文章没有首图和记忆标记 |
| 分享异常 | 关闭扩展时检查网络请求，点微信后用 jsQR 解码核对完整站内 URL。系统分享使用模拟接口。拒绝剪贴板权限时须能手动复制。更新二维码库时同步核对[许可证](../scripts/qr.LICENSE)和包内文件 |

## 验收与回滚

- 原版整站对照按 [审计复现](AUDIT.md) 运行 `npm run audit`。将复测结果按版本写入[报告目录](reports/README.md)。普通构建和推送工作流只执行组件回归，未运行双站审计时不要将两者混为一项。
- `npm run build` 运行 PHP 语法检查和页面用例。`npm test` 还会在 Chromium 检查交互及 257 组截图（122 组本地、36 组模拟 CDN、45 组智能精简、54 组完整静态镜像）。参考片段与待测页面使用相同浏览器和样式，尺寸必须一致，差异比例小于 0.1%。这项结果只覆盖被比较的区域。
- 运行 `php tests/fixture.php dist/chirpy-emlog "keyword=summaries&chirpy_results=1"` 查看搜索 JSON。应依次得到手写摘要、正文回退、密码提示、字符串 `0` 和带省略号的长摘要。检查结果中没有 `legacy-summary`、私有正文或 HTML 标签。
- 将安装包解压到空的测试目录，运行 `node tests/smoke.mjs <解压目录>/chirpy-emlog`。可切换 PATH 中的 PHP 版本后重复测试。确认 `header.php`、`plugins.php`、`views/`、`assets/` 和 `lib/markdown/` 同处于主题目录。
- 在测试站点验证普通访客和登录用户、带密码文章、插件以及子目录路径。自动化页面用例使用模拟控制器，无法覆盖每个真实站点的配置。
- 推送后检查 [Actions](https://github.com/9jianxian/emtemp-chirpy/actions) 中对应提交的 `package` 作业和两个产物 `chirpy-emlog`（发布候选、静态资源、说明及摘要）、`screenshots`。随后核对 [安装包工作流](../.github/workflows/build.yml) 的 `installer` 作业。PHP 7.4、8.2、8.3 各自下载并核对同一批完整包和轻量包，解压后逐文件检查语法并运行 `tests/smoke.mjs`。发布前保留上个可用 ZIP。需要回滚时恢复旧安装包并清理站点缓存。只回退上游提交不会回退本地 PHP 适配与解析器版本。
- 按[发布手册](development/RELEASE.md)确认发布。[标签工作流](../.github/workflows/release.yml)的 `source` 作业应指向该次 `main` 构建，`publish` 按编号下载并核验压缩包和四个文件。产物失效时重新运行同一提交的完整主分支构建。禁止在标签任务临时编译替代包。

## 性能优化与恢复

- 先在「模板设置 → 性能优化」核对选项，再用管理员打开「数据 → Chirpy 性能优化」。该菜单要求 tpl_options 和单独的入口开关。提交前检查预览，保存后用匿名新窗口复测。切换到其他模式后再恢复，确认该项的手动修改还在。插件重置会清除设置和原配置备份。拒绝过期预览或错误令牌时刷新页面。
- 在控制台读取 `window.chirpyDelivery?.status`，查看 `mode`、`fallback` 和 `fontTimeout`。仅本站时加载器不存在。自有镜像必须发布相同目录和文件，并允许跨域，不要复写、合并或自动改压缩脚本内容。检查站点 CSP 对外部脚本、字体和动态样式的限制。页面缓存不得跨登录状态复用。
- 复查字体清单 `assets/lib/compact/manifest.json`。构建遇到新字体、字重或图标选择器时先更新映射与测试。检查精简模式不误载整套字体，用户新增图标可以回退。保留子集命名和字体许可。通过 `npm run test:engines` 在 Firefox、WebKit 检查同样的回退、图片与延迟高亮。
- 缩略图未选中时检查站点上传目录、附件表、物理文件、比例与设备像素密度。浏览器可在高分屏选择原图，用 `currentSrc` 和网络请求核实。检查坏图的恢复状态，避免把经过密度换算的 `naturalWidth` 当作源文件像素数。详见[性能复测](AUDIT.md)。
- [方案表](../theme/presets.php)与导入共享八项白名单。验证六种方案应用、1.14 旧备份、后续手改、非法字段、错误令牌、过期预览及重复提交。单独切换公共资源设置。预估流量按锁定样本四舍五入，变更静态清单后需核对限速报告。
- [静态打包](../scripts/hosting.mjs)生成版本目录清单、哈希及本地加载器。保留含许可的所有文件，镜像不要自动改写 JS 或 CSS。按 [部署说明](CDN.md)测试匿名、受限、仅本站、错版、损坏和超时。跟进上游时检查头部边界、图标映射与正文入口，不能把插件输出移到加速器中。
- 首屏预算用 [浏览器检查](../tests/speed.mjs)和[限速检查](../tests/audit/speed-report.mjs)交叉验证。首页和普通文章默认源站上限分别为 100 和 120 KB，精简模式为 200 和 240 KB。ZIP 上限 5 MiB。测量只适用于仓库样本。
