# 验证报告与历史记录

[1.20.0 发布验证](1.20.0/README.md) · [1.19.2 发布验证](1.19.2/README.md) · [原始测量](../audit) · [复现步骤](../AUDIT.md)

按测试时使用的版本保存。旧包体积、设置数量、摘要、基准和测量值仅代表当时的环境。

## 1.21.0

2026-12-28 · [版本记录](../../CHANGELOG.md) · [提示块实测截图](../alerts-dark.png) · [公式样本](../../tests/math.md) · [PWA 更新机制](../PWA.md)

- Chromium 的 257 组组件对照均为零像素差异。另测五种 GitHub 风格提示块的明暗主题、窄屏布局和开关恢复，独立 EMLOG 测试站核对了 12 组 98 个设置字段。
- 验证标题链接、重复标题、手写 ID 和旧锚点跳转。Chromium、Firefox 和 WebKit 验证 20 个标准公式，覆盖行内下划线、分式、矩阵行数、对齐、三种加载方式和窄屏。PHP 7.4 下另用解压后的安装包验证公式与基础功能。
- 三种浏览器引擎在临时站测试 PWA 静默升级和回滚，检查标签页和未提交评论的保留情况。Windows 缓存专项通过 114 项，跳过一项符号链接检查，Linux 构建另行要求该项通过。

## 1.20.2

2026-12-28 · [版本记录](../../CHANGELOG.md) · [挂载点清单](../MAINTENANCE.md#前台插件挂载点) · [安装与离线验证](../PWA.md)

- 在独立 EMLOG 测试站核对四个必备插件挂载点、导航扩展和正文参数。实时搜索 JSON 未混入插件输出。完整包与轻量包的八种布局均指向本仓库，悬浮显示打包版本。
- Chromium 的 257 组组件对照均为零像素差异。桌面悬浮测试覆盖本地、模拟公共 CDN、精简字体和完整静态托管。
- 两种 PWA 启用模式均未拦截浏览器安装事件，页脚无安装按钮或占位。Chrome 可安装性检查通过，Firefox 和 WebKit 在临时站验证了注册、离线提示与恢复。iOS 说明使用模拟设备验证，未测试真机安装。

## 1.19.1

- [后台控制台修复与页面巡检](history/1.19.1/CONSOLE-1.19.1.md)

## 1.19.0

- [EMLOG 原生后台融合与升级兼容](history/1.19.0/ADMIN-1.19.md)
- [Chirpy for EMLOG 双站差异审计](history/1.19.0/COMPATIBILITY.md)
- [双站外观与交互差异审计](history/1.19.0/DIFF-1.19.md)
- [管理权限、安全与自动化回归](history/1.19.0/SECURITY-1.19.md)
- [图片与 Mermaid 查看器交互及性能](history/1.19.0/VIEWER-1.19.md)

## 1.18.0

- [PWA、站点健康与部署验证](history/1.18.0/DEPLOYMENT-1.18.md)
- [双站外观与交互差异审计](history/1.18.0/DIFF-1.18.md)
- [正文图片与长文章阅读稳定性](history/1.18.0/READING-1.18.md)
- [EMLOG 模板规范、安全与隐私审查](history/1.18.0/SECURITY-1.18.md)

## 1.17.0

- [安装包与安全审查](history/1.17.0/THEME-AUDIT.md)

## 1.16.0

- [自定义公共 CDN 与可靠性](history/1.16.0/CDN-SETTINGS.md)
- [升级兼容与双站回归](history/1.16.0/SETTINGS-REGRESSION.md)
- [设置控件、交互与专属页面审计](history/1.16.0/SETTINGS-UI.md)
- [设置项与默认值审计](history/1.16.0/SETTINGS.md)

## 1.15.0

- [源站流量与低带宽体验](history/1.15.0/BANDWIDTH.md)
- [静态托管与 CDN 故障恢复](history/1.15.0/CDN.md)
- [图片、字体与资源包](history/1.15.0/RESOURCES.md)

## 1.13.0

- [缓存安全与可靠性审计](history/1.13.0/CACHE-SECURITY.md)
- [低带宽主机测试](history/1.13.0/LOW-BANDWIDTH.md)
- [实时搜索与模板设置](history/1.13.0/SEARCH.md)

## 1.12.0

- [十万篇文章性能与混合并发专项](history/1.12.0/PERFORMANCE.md)

## 1.11.0

- [大型站点性能与并发专项](history/1.11.0/PERFORMANCE-1.11.0.md)

## 1.10.0

- [大型站点性能专项](history/1.10.0/PERFORMANCE-1.10.0.md)
