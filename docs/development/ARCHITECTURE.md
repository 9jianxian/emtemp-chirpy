# 从上游模板到 EMLOG

[锁文件](../../upstream.lock.json)固定 Chirpy 及其静态子模块提交。适配源码在本仓库，生成的 PHP 视图只出现在构建目录和安装包中。

| 层次 | 输入和职责 | 主要文件 |
| --- | --- | --- |
| 上游快照 | 验证入口和依赖，隔离构建，保留原始许可 | [build.mjs](../../scripts/build.mjs) |
| 布局 | 从 Liquid 生成视图，动态值绑定 EMLOG，严格检查结构变更 | [compile.mjs](../../scripts/compile.mjs) · [bindings.mjs](../../scripts/bindings.mjs) |
| 内容 | 原文解析、纯文本摘要、列表和权限 | [markdown.php](../../theme/markdown.php) · [module.php](../../theme/module.php) |
| 数据与交互 | 标签统计、缓存、导航、可选边栏及阅读增强 | [catalog.php](../../theme/catalog.php) · [widgets.php](../../theme/widgets.php) · [reader.js](../../theme/assets/js/reader.js) |
| 管理 | 设置定义和原生后台框架，使用独立开关与令牌 | [options.php](../../theme/options.php) · [admin_frame.php](../../theme/admin_frame.php) |
| 分发 | 两个安装包、静态包和清单，按版本整理 Release | [installer.mjs](../../scripts/installer.mjs) · [hosting.mjs](../../scripts/hosting.mjs) · [release.mjs](../../scripts/release.mjs) |

[维护手册](../MAINTENANCE.md)列出常见故障和各模块的复测步骤。[上游预演](UPSTREAM.md)使用独立候选目录，正式构建和网站部署分开操作。
