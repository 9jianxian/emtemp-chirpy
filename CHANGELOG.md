# 版本记录

这里记录 `feat/chirpy-upstream-sync` 分支的 EMLOG 主题版本。上游主题及静态资源的精确版本见 [锁文件](upstream.lock.json)。日常维护与回滚见 [维护手册](docs/MAINTENANCE.md)。

## 1.3.0 · 2026-12-27

### 独立双站审计

- 新增 `npm run audit`，分别构建原版 Jekyll 站与临时 EMLOG 站。生成可离线查看的对照报告、JSON、原图、差异图及原始尺寸表。
- 发布[差异清单](docs/COMPATIBILITY.md)和[复现手册](docs/AUDIT.md)。明确以原版样式与外观为移植目标，保留 EMLOG 的运行机制。新增扩展独立实现、按需开启。保留已有 Markdown 解析链，原版专属语法只记录为迁移边界。
- 本次检查 15 个页面、39 组视口与模式、63 组截图。日常八组组件对比和交互测试另行通过。完整范围及限制见差异清单。

**升级说明**　前台逻辑和默认设置与 1.2.0 相同。无需迁移数据。新增 Ruby 和独立 MySQL 环境仅用于开发审计。

## [1.2.0](https://github.com/9jianxian/emtemp-chirpy/commit/4fef62d0412d469ed4490527b182e099a58b7205) · 2026-12-26

### 统一卡片摘要

- 首页、搜索结果页、实时搜索和相关文章统一从原始 Markdown 生成摘要，使用与文章正文相同的 Parsedown、Extra 和 Extended。移除对 EMLOG 预渲染字段 `log_description` 的依赖。
- 优先使用手写摘要，留空时提取正文。保留字符串 `0`、链接文字和代码中的方括号。去掉常见短代码标签、脚本和样式内容。修复中文粗体、链接前后多出空格的问题。
- 加密文章先返回保护提示。所有卡片使用最多 200 个字符的纯文本。分类和标签详情跳过无用的摘要解析。
- 增加 [协作约束](AGENTS.md)、维护手册和版本记录，补充多入口摘要一致性、转义、缺失原文、中文截断和密码保护测试。

**升级说明**　更新主题文件并清理页面缓存即可，保留原文的文章无需重新保存。依赖会员或付费插件隐藏正文的站点，请检查公开摘要与未登录搜索结果。未修改 EMLOG 核心、搜索索引或数据库。

**验证范围**　锁定 Chirpy 7.6.0，八组 Chromium 截图及页面交互通过。解压后的安装包在 PHP 7.4、8.1、8.2 下通过页面测试，并使用 EMLOG Pro 2.6.41 的正文钩子与列表模型配合模拟数据验证。

## [1.1.0](https://github.com/9jianxian/emtemp-chirpy/commit/9093a6f1c5b6a561c91bdff81b173e95c2c9592a) · 2026-12-26

- 随包提供独立命名空间下的 Parsedown 1.8.0、Parsedown Extra 0.9.0 和 Parsedown Extended v2.3.0。文章、独立页面及详情页摘要使用新解析器，保留后续插件处理。
- 修复任务标记原样输出、HTML 块空行处理和单行块级公式影响后续内容的问题。加入桌面深色、浅色和手机任务列表截图对比。
- 站点需要 PHP 7.4+ 及 mbstring、DOM、libxml、JSON 扩展。无需在站点上安装 Composer。

## [1.0.0](https://github.com/9jianxian/emtemp-chirpy/commit/85a388683799e8a18cd06bfee744271790609a20) · 2026-12-26

- 新建移植分支，基于 Chirpy 上游 Liquid 模板、样式与脚本生成 EMLOG 主题。旧版保留在 `main`。
- 提供上游检查、定时轮询、锁定版本构建、PHP 用例、浏览器对照和 GitHub Actions 打包。主题安装目录为 `chirpy-emlog`。
