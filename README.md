# Chirpy for EMLOG

从 [Jekyll Theme Chirpy](https://github.com/cotes2020/jekyll-theme-chirpy) 直接生成 EMLOG 主题。此分支独立于之前的 Halo 移植版。模板目录为 `chirpy-emlog`，可与旧主题并存。

![示例站点的桌面首页](docs/desktop.png)

[深色模式](docs/dark.png) · [手机首页](docs/mobile.png) · [文章页](docs/article.png)

[双站差异清单与历次复测](docs/COMPATIBILITY.md) · [审计复现](docs/AUDIT.md) · [协作约束](AGENTS.md) · [维护手册](docs/MAINTENANCE.md) · [版本记录](CHANGELOG.md)

**主题保留 Chirpy 的页面布局、排版、配色和响应式外观。** 搜索、分页、评论和权限沿用 EMLOG 的机制。例如，相关文章可以只有一篇，卡片的字号、间距和移动端布局仍应符合 Chirpy 的设计。

新增扩展独立实现、默认关闭、按需开启。项目沿用现有 Parsedown 渲染器，不增加 Kramdown 或 Liquid 兼容层。

## 安装到 EMLOG

构建完成后，在 EMLOG 后台「外观 → 模板 → 安装模板」中上传 **`dist/chirpy-emlog.zip`**，启用 Chirpy for EMLOG。GitHub 的 Download ZIP 是源码包，不能直接安装。上传受 PHP 大小限制时，可以将安装包解压到 `content/templates/`，检查 `content/templates/chirpy-emlog/header.php` 是否存在。服务器需要 EMLOG、PHP 7.4+ 和 mbstring、DOM、libxml、JSON 扩展，无需 Composer、Node、Ruby 或 Jekyll。

- 站点名和副标题读取 EMLOG 的站点设置。默认使用站长头像，缺省时显示 Chirpy 图标。
- 启用 EMLOG 的模板设置插件 `tpl_options` 后，可配置头像、署名、GitHub、X、邮箱、关于页面、浏览量和 CC BY 4.0 声明。默认不替文章作者声明授权。
- 分类、标签、归档、关于默认使用 `?chirpy=categories`、`?chirpy=tags`、`?chirpy=archives`、`?chirpy=about`。也可以新建独立页面并选择对应的索引模板。关于页面留空时显示站长简介或站点副标题。
- 兼容旧版的 `?uc=archives` 和 `?uc=categories`。本主题不自动写入导航、文章或数据库表。切换前后原主题设置各自独立。
- 站内搜索沿用 EMLOG 的标题或全文搜索设置。原生评论遵循登录、审核、验证码及文章评论开关。使用二、三级标题生成文章目录，代码块标注语言名即可。Mermaid 使用 `mermaid` 代码块，公式推荐用 `$$...$$`。

从 1.9.x 升级到 1.10.0 时，备份旧包并完整替换模板目录，清理页面和静态资源缓存。无需改表或重新保存文章。现有导航、边栏设置与旧版阅读比例继续有效。

## 搜索与列表

[手机实时搜索](docs/search-live-mobile.png) · [搜索结果页](docs/search-page.png)

输入关键词即可预览首批结果。中文输入法选字时不会提交。按 Enter 或点击「查看全部搜索结果」进入可翻页的结果页。Esc 清空并退出，手机也可以点「取消」。加载较慢时会出现提示，实时请求失败时仍可进入站内搜索。

搜索、作者、月归档和日归档沿用 Chirpy 的文章卡片，标题旁显示匹配总数。分类和标签保留简洁的标题与日期列表。搜索翻页保留分类筛选，带有 `+`、`&`、`#` 的标签可以正常跳转。是否搜索正文由 EMLOG 后台决定。

## 左侧导航与站点资料

[深色导航](docs/menu-dark.png) · [手机导航](docs/menu-mobile.png)

默认保留首页、分类、标签、归档和关于。启用 `tpl_options` 后，在 Chirpy 模板设置中按需调整以下选项。左侧导航和右侧边栏各有独立的开关。

| 设置位置 | 如何使用 |
| --- | --- |
| 边栏 → 左侧导航 | 选「EMLOG 导航」，再到「外观 → 导航」管理显示顺序、分类、页面、子菜单和外链。点击父项进入对应页面，点击箭头展开或收起。父项地址填 `#` 时也可点击名称展开。没有有效菜单时恢复原版导航 |
| 边栏 → 导航图标 | 默认按类型和常用名称匹配。可按行填写 `笔记\|fas fa-book`，竖线左边与菜单显示名一致，右边为随包提供的 Font Awesome 图标类 |
| 站点资料 | 可替换头像、站点名、副标题，或把「关于」绑定到独立页面。未绑定时优先使用多行简介，其次使用站长简介或副标题 |
| 社交链接 | GitHub、X 填用户名，邮箱填公开地址。Gitee、GitLab、哔哩哔哩、知乎、微博、Telegram、Discord 填完整网址。自定义链接每行填写 `作品集\|https://example.org\|fas fa-camera`，可省略图标。上传微信二维码后点击图标查看。RSS 默认显示，可关闭 |
| 页脚 | 可设置署名、版权起始年份、公安联网备案号和多行纯文字。ICP备案和自定义页脚继续读取 EMLOG 站点设置 |
| 文章 → 记录文章编辑时间 | 默认关闭。开启后，在后台修改已发布文章的标题、正文、摘要或封面时记录时间。文章页显示更新时间，Chirpy「最近更新」按新时间排序。右侧 EMLOG 组件「最新文章」仍按发布日期排列 |

编辑记录仅在开启期间写入 EMLOG 的 Storage，保存文章 ID 对应的时间戳。原样保存不会刷新时间。旧文没有记录时按发布日期排序，不补写历史。关闭后保留已有记录，恢复默认排序。直接改库或绕过后台保存钩子的导入不会被记录。

## 边栏与标签

**默认使用 Chirpy 原版布局。** 可按需开启 EMLOG 的 12 类内置组件和第三方边栏插件。左栏的站点资料与导航、顶部实时搜索和文章目录始终保留。

[桌面预览](docs/widgets.png) · [深色文章页](docs/widgets-dark.png) · [手机边栏](docs/widgets-mobile.png)

1. 启用 EMLOG 自带的「模板设置」插件 `tpl_options`，打开 Chirpy 模板设置。
2. 在「边栏 → 右侧边栏」选「EMLOG 边栏组件」并保存。
3. 到「外观 → 边栏」添加组件、拖动排序、修改标题和显示条数，保存组合。没有组件或插件输出时，前台隐藏组件区。
4. 桌面右栏可以独立滚动。屏幕宽度小于 1200 px 时，点顶部搜索旁的列表图标打开边栏。切回「Chirpy 默认」即可恢复原来的最近更新和热门标签，原有组件设置会保留。

| 组件 | 开启后的表现 |
| --- | --- |
| 个人资料、搜索 | 显示当前登录用户的资料，访客看到站长资料。边栏搜索提交到 EMLOG 搜索结果页 |
| 最新文章、热门文章 | 分别按发布时间、后台指定的浏览量或评论数排序，遵循各自显示条数 |
| 标签、分类 | 列出全部有效标签，悬停可看文章数。分类保留父子层级和计数 |
| 日历、存档 | 可以切换年、月，点击有文章的日期或月份打开对应列表 |
| 微语、最新评论 | 仅展示公开微语，最新评论使用后台设置的数量、截断长度和原生评论定位链接，过滤受保护文章的评论 |
| 链接、自定义组件 | 沿用公开链接的图标、说明和顺序。支持多个自定义 HTML 区块，管理员请只粘贴可信内容 |

### 第三方边栏插件

1.4.1 起，启用「EMLOG 边栏组件」后，主题支持两种接入方式。已经在 1.4.0 开启边栏的站点升级后会自动使用原有配置。

| 插件方式 | 如何设置 |
| --- | --- |
| 注册了 `widget_组件名()` 的插件 | 启用插件，按插件说明把组件加入边栏组合。主题按保存的顺序调用，传入后台设置的显示标题。组件是否提供添加入口、是否显示标题由插件决定 |
| 通过 `diff_side` 直接输出的插件 | 内容出现在组合前面。即使组合为空，插件也能显示。要隐藏它，请修改插件设置，或切回「Chirpy 默认」 |

主题会为常见标题、列表、链接、表单和卡片套用 Chirpy 的间距与深浅色配色，保留插件的 HTML 和脚本。请只启用可信插件。插件内部的固定颜色、独立样式、外部嵌入页面和专属脚本依赖可能需要单独适配。排查方法见[维护手册](docs/MAINTENANCE.md#第三方组件排查)。

测试插件示例 · [桌面浅色](docs/widgets-plugins.png) · [桌面深色](docs/widgets-plugins-dark.png) · [手机边栏](docs/widgets-plugins-mobile.png)

### 标签来源

默认右栏和手机搜索提示按有效文章数显示前 10 个热门标签。标签页列出所有已用标签及文章数。主题核对 EMLOG 中的文章和标签关联，只统计已发布、已审核且未隐藏的文章。重复关联只计一次，空标签、已删除文章和单向残留关联不计入。没有有效标签时隐藏热门标签区块。文章底部和实时搜索按文章保存的顺序显示各自的标签。标签详情仍由 EMLOG 负责查询和分页。后台模板预览图使用示例内容，前台读取当前站点的数据。

## Markdown 与任务列表

主题从 1.1.0 起自带 [Parsedown 1.8.0](https://github.com/erusev/parsedown/tree/1.8.0)、[Parsedown Extra 0.9.0](https://github.com/erusev/parsedown-extra/tree/0.9.0) 和 [Parsedown Extended v2.3.0](https://github.com/BenjaminHoegh/ParsedownExtended/tree/v2.3.0)。[打包脚本](scripts/markdown.mjs) 固定各库的提交号，将三者放入独立的 `Chirpy\Markdown` 命名空间。版本清单和许可证随安装包放在 `lib/markdown/`。同步 Chirpy 时保留这组已验证的版本。

[主题钩子](theme/plugins.php) 在其他正文过滤器之前读取文章和独立页面的 Markdown 原文，用[主题解析器](theme/markdown.php) 生成正文和详情页摘要。旧文章保留原文即可生效，无需重新保存。EMLOG 核心文件、数据库内容和后台编辑器预览保持原样。

从 1.2.0 起，首页、搜索结果页、实时搜索和相关文章卡片共用[同一套摘要逻辑](theme/module.php)。主题优先解析手写摘要。摘要留空时解析正文，提取最多 200 个字符的纯文本，保留链接文字、去掉格式标记。加密文章统一显示「此文章受密码保护。」。EMLOG 仍然决定搜索命中和分页，主题不读取它预生成的 `log_description`。

列表不执行正文插件。使用会员、付费或回复可见插件时，请为文章填写可公开的手写摘要，并检查搜索结果。主题识别 EMLOG 的文章密码，无法推断每个插件的可见性规则。

任务标记和文字之间留一个空格。`[x]` 和 `[X]` 表示已完成，`[ ]` 表示未完成。和 Chirpy 一样，图标仅展示状态。支持嵌套、混排、删除线及其他行内格式。

```md
- [x] 已完成任务
- [x] 另一个已完成任务
- [ ] 未完成任务
- [ ] 另一个未完成任务
- [ ] ~~已取消任务~~（带删除线）
```

![深色模式下的任务列表](docs/tasks-dark.png)

## 目录、图片与分享

[桌面长目录](docs/reader-long.png) · [手机目录](docs/reader-toc-mobile.png) · [深色封面](docs/reader-cover-dark.png) · [手机分享](docs/reader-sharing-mobile.png)

默认沿用 Chirpy 的目录、图片灯箱和文末分享。启用 `tpl_options` 后，在「阅读与图片」和「文章分享」中分别配置。下列扩展均可单独开启。

- **目录**　正文有二级或三级标题时显示目录，默认收录到四级。全站可关闭或选择最深层级。文章自定义字段 `chirpy_toc` 填 `off` 或 `2` 至 `6` 可单篇覆盖，留空跟随全站。选择 `2` 时只收录二级标题。在 HTML 标题上写 `data-toc-skip` 可跳过该项。手机可在浮动目录中查看当前位置，选中后返回正文。
- **阅读进度**　进度条和记住位置默认都关闭。开启记忆后，浏览器在离开文章时按站点路径和文章编号保存时间、阅读比例、章节标识、块序号、段落匹配值和位置偏移，不保存段落原文。30 天后忽略。恢复时先找章节和段落，找不到原段落时尝试同序号内容或章节开头，章节不存在时按比例恢复。重复或改写的段落可能影响定位。锚点链接和浏览器历史优先。接近开头或读完后离开会清除记录。密码文章不记录。
- **自动读取本地附件尺寸**　默认关闭。开启后为正文和独立页面中的本站 Markdown 图片批量查询 EMLOG 记录的原图宽高，让浏览器提前留出空间。适用于系统上传目录内按年月存放的图片。手写 HTML 可以直接写 `width` 和 `height`，作者属性保留。
- **正文图片低清预览**　默认关闭。开启后靠近图片时显示已有的 `thum-` 缩略图，原图加载完成后移除。两个图片选项独立生效。对外链、未登记的图片、密码内容或缺失尺寸的附件，不额外取图测量，不生成缩略图。图片较多的文章建议先开启尺寸读取。
- **封面**　优先使用 EMLOG 封面。可选「缺少封面时使用正文首图」，从原文提取，保留正文中的图片。密码文章不提取，HTML 图片可写 `data-no-cover` 排除。使用付费阅读等插件时，建议手动设置公开封面并关闭首图提取，列表不会执行正文插件过滤器。
- **分享**　默认显示 X、Facebook、Telegram 和复制链接。可分别隐藏前三项，也可开启微信扫码、微博、QQ、QQ 空间或系统分享。微信二维码只在点击时由浏览器本地生成。系统分享仅在浏览器提供该功能时显示。无法访问剪贴板时，可在弹窗里手动复制链接。

在文章自定义字段中可选填以下封面属性，均无需修改 Markdown。

| 字段 | 用法 |
| --- | --- |
| `chirpy_cover_caption` | 封面说明和图片替代文字。留空时以文章标题作替代文字 |
| `chirpy_cover_dark` | 深色模式图片地址，灯箱同步切换。加载失败时退回原图 |
| `chirpy_cover_lqip` | 加载期间显示的低分辨率预览图地址 |
| `chirpy_cover_focus` | 卡片裁剪焦点，依次填写水平、垂直百分比，例如 `30% 65%` |

## 提示框、摘要和多媒体

[手机提示框与折叠块](docs/guide-mobile.png) · [深色图表放大](docs/diagram-dark.png)

在 Markdown 引用的开头写 `[!TIP]`、`[!NOTE]`、`[!IMPORTANT]`、`[!WARNING]` 或 `[!CAUTION]`。对应 Chirpy 的提示、信息、信息、警告和危险四种外观。标记可单占一行，也可以接空格和正文。普通引用、转义标记和代码示例保留原样。

```md
> [!TIP]
> 按 `Tab` 切换焦点。
>
> - 第一步
> - 第二步
```

**摘要**　手写摘要仍然优先。正文自动摘要优先展示可读段落，保留行内代码和链接文字，去掉提示框标记、播放器和 Mermaid 源码。没有段落时尝试使用代码、表格、块级公式或图片替代文字。长摘要在 200 字符内留出省略号的位置。需要精确控制卡片文案时，请填写手写摘要。

**多媒体**　使用 `mermaid` 代码围栏、`$$…$$` 公式或带 `controls` 的 HTML 音视频。视频和常见嵌入播放器可用 `width`、`height` 声明宽高比，普通 iframe 只限制最大宽度。媒体地址、沙箱权限和播放行为由作者设置。参见[正文样例](tests/complex.md)和[独立页面样例](tests/audit/guide-emlog.md)。

启用 `tpl_options` 后可在「阅读与图片」中分别开启下列选项。两项默认关闭，只有开启且页面含对应内容时才加载扩展资源。

- **Mermaid 图表放大**　点击已渲染图表旁的放大按钮，使用 `+` 和 `-` 或工具栏在 25% 到 400% 之间缩放。按 Esc 关闭，焦点返回原按钮。
- **音视频倍速选择**　为原生音频和视频控件分别提供 0.5 到 2 倍速选择。切换速度只影响当前播放器，不会启动播放。第三方 iframe 仍使用自身控件。

### 长文加载

1.9.0 默认优先加载首张卡片的封面和文章头图。Markdown 正文图片交给浏览器延迟加载。保留作者写在 HTML 图片上的加载和解码设置。正文和标题各预加载一个本地常规字体文件。编译模板中的静态样式和脚本按内容生成缓存标识，升级后仍需清理旧页面缓存。

在「阅读与图片」中可以分别开启 **接近图表时加载 Mermaid** 和 **接近公式时加载 MathJax**，两项均默认关闭。开启后，距离视口约 650 px 时才加载相应的本地库，并分批渲染。适合开头为纯文字、靠后才有图表或公式的长文章。关闭时保持原版加载时机。跨段公式编号、宏或交叉引用较多时，建议保持公式延迟加载关闭。

## 正文与评论

[代码高亮](docs/highlights-dark.png) · [桌面评论](docs/discussion-dark.png) · [手机评论](docs/discussion-mobile.png) · [正文测试文章](tests/article.md)

- **代码块**　在围栏后写语言名，例如 `js`、`ts`、`php`、`sass`、`scss`、`sh`、`dockerfile`、`nginx`、`ini`、`lua`、`kt`、`dart`、`c++`、`c#` 和 `yml`。支持 JSX、TSX 和 TOML。Vue 示例使用 HTML、JavaScript 和 CSS 高亮。语言资源随安装包提供，按文章加载。未指定语言显示 Plaintext，未知语言保留原文。复制按钮只复制代码。
- **图片**　正文独占一行的 Markdown 图片，紧接下一行的斜体文字可用作图注。填写图片替代文字，方便图片加载失败时阅读。
- **脚注**　用 `[^note]` 引用，在文末写 `[^note]: 脚注内容`。点击编号和返回箭头可双向跳转。原有脚注 ID 保持不变。
- **评论**　沿用 EMLOG 评论开关、登录限制、审核、验证码和分页。点击「回复」时显示回复对象，点「取消回复」或按 Esc 保留已写的文字。博主和文章作者按账号 ID 标记。有站内头像时显示头像，访客使用昵称首字。验证码可点「换一张」刷新。

## 构建与跟踪更新

开发机使用 Git、Node.js 22.14+、npm、PHP CLI（扩展同上）。推荐 Node 24。首次使用执行以下命令。

```sh
git clone --branch feat/chirpy-upstream-sync --single-branch https://github.com/9jianxian/emtemp-chirpy.git
cd emtemp-chirpy
npm ci --ignore-scripts
npx playwright install chromium
npm run sync
```

Windows 默认安装位置的 Chrome 可直接用于测试，也可用环境变量 `CHIRPY_CHROME` 指定浏览器可执行文件。PowerShell 禁用 npm.ps1 时可调用 `npm.cmd` 和 `npx.cmd`。

| 命令 | 用途 |
| --- | --- |
| `npm run check` | 查询上游 master 的提交，打印与锁文件的差异 |
| `npm run sync` | 立即跟进上游 master，编译、测试、打包，成功后更新锁文件 |
| `npm run sync -- v7.6.0` | 切到指定标签，也接受分支名或完整的 40 位提交号 |
| `npm run watch` | 立即检查并每 10 分钟轮询上游，提交变化时重新同步 |
| `npm run watch -- 1` | 每分钟检查，按 Ctrl+C 停止 |
| `npm run candidate:check` | 检查上游 master，有新提交时在独立目录编译、验证并输出候选包 |
| `npm run candidate:watch -- 10` | 立即检查，随后每 10 分钟检查一次。按 Ctrl+C 停止 |
| `npm run candidate -- v7.6.0` | 对指定标签、分支或完整提交强制试构建，包括当前版本 |
| `npm run test:upstream` | 离线验证变更分类、候选缓存、失败隔离和锁文件保护 |
| `npm run build` | 按锁文件重建，执行 PHP 语法与渲染检查 |
| `npm test` | 按锁文件重建并运行 Chromium 交互和截图对比 |
| `npm run test:perf` | 构建后复测卡片解析次数、十二类页面的资源请求和本机冷、热缓存表现，结果写入 `.work/performance.json` 和 `.work/vitals.json` |
| `npm run audit:scale` | 在已准备的审计环境用 100、1000、10000 篇合成文章验证真实 EMLOG 页面，见[性能专项报告](docs/PERFORMANCE.md) |
| `npm run test:engines` | 构建后用 Firefox 和 WebKit 验证阅读交互。首次运行前执行 `npx playwright install firefox webkit` |
| `npm run audit` | 开发者可选。构建原版 Jekyll 和移植版，在临时 EMLOG 上对照并生成离线 HTML 报告 |
| `npm run audit:setup` | 缺少 Ruby 依赖时，首次安装审计依赖并构建 Jekyll 参照站 |
| `npm run audit:compare` | 用上一次生成的参照站和现有安装包重新运行双站对照 |
| `npm run audit:compare -- --widgets-only` | 使用已准备好的审计样本和 ZIP，在隔离的 EMLOG 与模板设置插件上验证 12 类内置组件和第三方边栏调用 |
| `npm run audit:compare -- --comments-only` | 在独立临时 EMLOG 验证评论开关、分页、嵌套回复和审核入库。测试库禁用邮件 |
| `npm run audit:compare -- --browsing-only` | 在独立临时 EMLOG 验证搜索、权限、列表、导航、翻页、编辑时间、阅读与分享选项 |

`watch` 需要在开发机持续运行。它只更新本地锁文件和安装包，不会推送 Git 或部署到网站。锁文件同时记录主题提交和官方静态资源子模块提交。把验证过的 `upstream.lock.json` 提交到新分支，即可与其他人共享同一版本。推送此分支会触发只读的 GitHub Actions 构建，成功后可从运行记录的 Artifacts 下载 `chirpy-emlog`，解开外层压缩包后取出安装 ZIP。

回退时执行 `npm run sync -- <上一次验证过的提交号>`。本次可复现的基线见 [upstream.lock.json](upstream.lock.json)。升级前请保留上一次部署的 ZIP，方便站点回滚。

### 推荐的自动跟进方式

在开发机运行 `npm run candidate:watch -- 10`，或让已有的定时任务在项目根目录运行 `npm run candidate:check`。查看控制台输出的 `.work/candidates/run-…/report.md`，确认改动涉及的模板、样式、资源和交互。候选验证通过后，同目录生成 `chirpy-emlog.zip` 和对应锁文件。确认外观后，运行 `npm run sync -- <审核过的完整提交号>` 更新稳定包。候选命令不改稳定安装包和根目录锁文件，也不推送或部署。

[上游检查工作流](.github/workflows/upstream.yml)在移植分支推送时检查更新。GitHub 的[定时触发规则](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)要求工作流位于默认分支。当前默认分支为保留旧版的 `main`，因此云端每日检查未启用。开发机轮询不受影响。详见[维护手册](docs/MAINTENANCE.md)。

1.10.0 的候选目录同时存放 `stable/` 下独立重建的锁定版本和候选版本。打开 `comparison.md` 对照组件截图、请求数量、响应体、页面节点和安装包体积。两版使用同一套本地适配源码，复核上游改动时仍需对照文件清单和独立双站结果。

## 哪些改动会跟随上游

- [构建脚本](scripts/build.mjs) 从固定的两个上游仓库取出 Git 快照，在临时目录运行 PurgeCSS 和 Rollup，编译原版 Sass，打包本地字体、图标、目录、灯箱、Mermaid、MathJax 等资源。
- [模板编译](scripts/compile.mjs) 用 LiquidJS 处理上游布局、公共片段及简体中文文案。[动态绑定](scripts/bindings.mjs) 将列表、条件、分页和 URL 等转换成 PHP。生成的八种布局位于安装包的 `views/`。
- [EMLOG 数据适配](theme/module.php) 读取文章、分类、标签、评论和站点配置。[浏览器适配](theme/assets/js/emlog.js) 将 EMLOG 的正文调整成 Chirpy 使用的标题锚点、表格、代码、图片和提示块结构。移动目录在无选中项时加了一处空值判断。
- 上游构建程序或正文转换逻辑变化、绑定位置丢失、依赖版本不符或测试失败时，先检查对应的上游差异，再修改适配器。不要只替换校验值。开发时改 `theme/`、`scripts/` 和 `tests/`，不要直接修改 `dist/` 或 `.work/`。

## 验证范围与差异

**整站审计**使用独立编译的 Jekyll 与 EMLOG。1.10.0 复测 118 组页面与视口，覆盖桌面、手机及重点页面的平板、窄屏、横屏、宽屏与深色模式。参见[审计复现](docs/AUDIT.md)、[差异清单](docs/COMPATIBILITY.md)和[262 组截图测量](docs/audit/1.10.0.tsv)。Ruby 和独立 MySQL 仅供开发审计使用，正常打包与网站安装无需新增依赖。

**日常回归**使用 `npm test`，与整站审计分开运行。

浏览器测试在同一 Chromium 和同一套编译样式中做 122 组组件对比。保留首页、任务、代码、脚注、搜索、导航、标签、归档、分页和文章头部的 29 组对照。另在桌面浅色、桌面深色和手机上各测带封面的列表与文章、正文图片和图注、文末、推荐卡片、两种相邻文章状态与目录。1.8.0 新增 33 组，分别对照四种提示、引用、展开与收起、键盘标记、定义列表、视频和音频。1.9.0 新增 36 组，覆盖四种卡片、站点资料、页脚和长标题文章头部，包含平板与手机深色。参照来自上游 Liquid 片段、独立的标题输入与 Kramdown、Rouge 示例。高度、宽度必须一致，像素差异须小于 0.1%。样本截图在 `.work/screenshots/`。交互测试还覆盖深浅主题切换、长目录、阅读进度、慢图、灯箱、分享、代码复制、公式、图表和评论。

这些检查没有覆盖整个 Jekyll 站点。示例图使用测试内容。正文使用主题打包的 Markdown 解析器，语法与 Jekyll 的 Kramdown 存在差异。搜索、分页和评论由 EMLOG 提供，代码使用 Prism 并映射到 Chirpy 的高亮样式。文章页支持已有的 `last_modified_at` 和按需开启的编辑记录。Jekyll 专用 Liquid 短代码、静态搜索索引、PWA 离线缓存、第三方评论与统计服务未移植。旧版额外的倒计时组件和设置不自动迁移。

## 来源

[Chirpy](https://github.com/cotes2020/jekyll-theme-chirpy) 与 [Chirpy Static Assets](https://github.com/cotes2020/chirpy-static-assets) 来自 Cotes Chung。保留 [原主题许可](LICENSE.chirpy) 与 [本项目许可](LICENSE)，第三方资源沿用各自许可。
