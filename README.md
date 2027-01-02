# Chirpy for EMLOG

[![Release](https://img.shields.io/github/v/release/9jianxian/emtemp-chirpy)](https://github.com/9jianxian/emtemp-chirpy/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/9jianxian/emtemp-chirpy/total)](https://github.com/9jianxian/emtemp-chirpy/releases)
[![Build](https://github.com/9jianxian/emtemp-chirpy/actions/workflows/build.yml/badge.svg)](https://github.com/9jianxian/emtemp-chirpy/actions/workflows/build.yml)
![PHP](https://img.shields.io/badge/PHP-7.4%2B-526889)
![EMLOG](https://img.shields.io/badge/EMLOG_Pro-tested_2.6.41-147654)
[![License](https://img.shields.io/badge/license-MIT-126558)](LICENSE)

把 Chirpy 的双栏阅读布局、排版和明暗配色带到 EMLOG。文章、评论、标签、搜索和访问权限沿用站点数据。安装包自带模板、字体、脚本和 Markdown 解析器。

<!-- release -->
**Chirpy for EMLOG 源码版本 1.21.0** · [Chirpy 7.6.0](https://github.com/cotes2020/jekyll-theme-chirpy/commit/cfbe9fb39b92d81f20d22f89192bc7458451f097) · 98 个设置字段

[下载正式版](https://github.com/9jianxian/emtemp-chirpy/releases/latest/download/chirpy-emlog.zip) · [轻量版](https://github.com/9jianxian/emtemp-chirpy/releases/latest/download/chirpy-emlog-lite.zip) · [静态资源包与校验文件](https://github.com/9jianxian/emtemp-chirpy/releases/latest)
<!-- /release -->

**第一次安装请选择完整版。** GitHub 的 Code → Download ZIP 和 Release 中的 Source code 都是项目源码。静态资源包只供自有 CDN 使用。

![桌面首页](docs/desktop.png)

[深色模式](docs/dark.png) · [手机首页](docs/mobile.png) · [文章页](docs/article.png) · [图表缩放](docs/viewer.png) · [后台设置](docs/settings-desktop.png)

## 安装与快速配置

1. 准备 EMLOG、PHP 7.4+ 及 mbstring、DOM、libxml、JSON 扩展。兼容验证环境为 EMLOG Pro 2.6.41 与 tpl_options 4.2.13。服务器无需 Node.js、Ruby 或 Composer。
2. 打开后台「外观 → 模板 → 安装模板」，上传 `chirpy-emlog.zip` 并启用。上传受限时参考[手动安装和回滚](docs/INSTALL.md)。
3. 如需个性化配置，启用模板设置插件 `tpl_options`。先核对「基础设置」中的头像、简介和关于页，再选择是否启用 EMLOG 导航、边栏或其他扩展。
4. 匿名公开页面默认使用 jsDelivr，并提供本站回退。内网站点或希望避免公共库请求的站点，请选择「CDN 与资源 → 公共资源 → 仅本站」。详见[资源加载说明](docs/CDN.md)。

从旧版升级请先备份，完整替换模板目录并刷新缓存。开启独立托管时同步部署同版资源。安装目录为 `chirpy-emlog`，与早期独立移植版分开，旧版专属配置不会自动迁移。

从 1.20.0 起，启用或升级模板时会在「外观 → 导航」补齐分类、标签和归档。手工覆盖旧版后，请以管理员身份打开一次模板或导航管理页。前台默认使用 Chirpy 原版导航。切换到「EMLOG 导航」后可拖动排序。详见[导航清理说明](docs/INSTALL.md)。

「设置 → 基础信息 → 首页底部信息」中的 HTML 显示在署名下方，原有插件钩子位置不变。[查看页脚示例](docs/FEATURES.md)

前台保留 EMLOG 的页头、页脚、文章列表和正文插件挂载点。默认导航和 EMLOG 导航都支持 `index_navi_ext`。侧栏插件随 EMLOG 边栏启用。[挂载位置与验证](docs/MAINTENANCE.md#前台插件挂载点)

在「PWA 应用」启用安装后，访客和已登录用户均可打开公开首页，通过浏览器地址栏或菜单安装。「安装与离线提示」会自动注册并在后台更新离线服务，只缓存指定的主题样式和脚本。更新时不弹窗，也不强制刷新当前页面。管理员也可在「数据 → Chirpy 站点检查 → 本机 PWA」手动注册。[安装与代理排查](docs/PWA.md)

## 阅读与管理

正文标题锚点按 GitHub 风格生成，移除标点，每个空格转为一个连字符。标题旁的链接和目录指向同一位置。已有自定义 ID 保持不变。

数学公式使用 MathJax。行内写 `$...$`，独立公式使用 `$$` 包围。命令前写一个反斜杠，矩阵换行写两个。[查看 20 个可复制的公式](tests/math.md)

喜欢 GitHub 提示块的配色，可以在「阅读体验」开启「GitHub 风格提示块」。已有文章和独立页面沿用原来的 Markdown 标记，关闭后恢复 Chirpy 样式。[查看五种提示的写法](docs/FEATURES.md#提示框摘要和多媒体)

| 场景 | 可用功能 |
| --- | --- |
| 日常写作 | Markdown、任务列表、提示框、代码高亮、脚注、公式、Mermaid |
| 阅读 | 响应式目录、图片查看器与滚轮缩放，可选记住阅读位置和图表放大 |
| 内容发现 | 实时搜索、分类、标签、时间线、相关文章和原生评论 |
| 站点配置 | 可选 EMLOG 导航、内置与第三方边栏、版权声明、分享和 PWA |
| 运行维护 | 独立开启缓存、性能优化和站点检查后，管理员可从后台「数据」进入 |

## 使用与维护

- [文档中心](docs/README.md) · [功能与写作示例](docs/FEATURES.md) · [全部设置及默认值](docs/CONFIGURATION.md) · [常见问题](docs/FAQ.md)
- [性能方案](docs/PERFORMANCE.md) · [静态托管](docs/CDN.md) · [PWA](docs/PWA.md) · [安全与隐私](docs/SECURITY.md)
- [兼容范围与已知限制](docs/COMPATIBILITY.md) · [验证报告](docs/reports/README.md) · [版本记录](CHANGELOG.md)
- [构建](docs/development/BUILD.md) · [上游同步](docs/development/UPSTREAM.md) · [测试](docs/AUDIT.md) · [正式发布](docs/development/RELEASE.md) · [维护](docs/MAINTENANCE.md)

`main` 是唯一日常维护分支，可能包含尚未发布的改动。GitHub 在推送到 `main` 时构建并测试安装包，人工确认发布后，标签工作流核对并直接发布同一提交已通过测试的文件。正式版本以 [Releases](https://github.com/9jianxian/emtemp-chirpy/releases) 和版本标签为准。早期手动移植版保存在 [archive 分支](https://github.com/9jianxian/emtemp-chirpy/tree/archive)。

[上游检查](https://github.com/9jianxian/emtemp-chirpy/actions/workflows/upstream.yml)每天对照 `main` 的锁文件。正式版与普通提交在 [Issues](https://github.com/9jianxian/emtemp-chirpy/issues) 分开提示。预演通过后生成指向 `main` 的草稿 PR，合并和发布分别由维护者确认。详见[订阅与审核方法](docs/development/UPSTREAM.md)。

## 致谢与许可

[Chirpy](https://github.com/cotes2020/jekyll-theme-chirpy) 与 [Chirpy Static Assets](https://github.com/cotes2020/chirpy-static-assets) 来自 Cotes Chung。保留[上游主题许可](LICENSE.chirpy)和[本项目许可](LICENSE)，第三方资源采用各自随包提供的许可。
