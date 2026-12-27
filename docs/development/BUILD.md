# 构建环境与命令

开发机使用 Git、Node.js 22.14+、npm、PHP CLI（启用 mbstring、DOM、libxml、JSON）。推荐 Node 24。首次使用执行以下命令。

```sh
git clone --branch feat/chirpy-upstream-sync https://github.com/9jianxian/emtemp-chirpy.git
cd emtemp-chirpy
npm ci --ignore-scripts
npx playwright install chromium
npm test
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
| `npm run audit:low` 和 `npm run audit:low:check` | [准备对照包](../AUDIT.md)后验证 1 至 3 Mbps 流量、低内存 PHP 和实时搜索，生成两份离线报告 |
| `npm run audit:cache` | 在独立 EMLOG 中验证缓存文件、进程异常、角色权限和面板交互，生成离线报告 |
| `npm run audit:scale` | 在已准备的临时环境用百篇、千篇、万篇文章验证真实 EMLOG。加 `-- --stress` 扩展到五万、十万篇、浏览器与多进程压测。加 `-- --baseline --stress` 同时对照 1.11.0，见[性能专项报告](../reports/history/1.12.0/PERFORMANCE.md) |
| `npm run test:engines` | 构建后用 Firefox 和 WebKit 验证阅读交互。首次运行前执行 `npx playwright install firefox webkit` |
| `npm run audit` | 开发者可选。构建原版 Jekyll 和移植版，在临时 EMLOG 上对照并生成离线 HTML 报告 |
| `npm run audit:setup` | 缺少 Ruby 依赖时，首次安装审计依赖并构建 Jekyll 参照站 |
| `npm run audit:compare` | 用上一次生成的参照站和现有安装包重新运行双站对照 |
| `npm run audit:settings` | 使用独立 EMLOG、浏览器和真实模板设置插件核对控件、默认值与整表保存 |
| `npm run audit:settings:reports` | 按[审计步骤](../AUDIT.md)完成测试后，汇总安装包、设置、交互、CDN 和双站回归报告 |
| `npm run audit:compare -- --widgets-only` | 使用已准备好的审计样本和 ZIP，在隔离的 EMLOG 与模板设置插件上验证 12 类内置组件和第三方边栏调用 |
| `npm run audit:compare -- --comments-only` | 在独立临时 EMLOG 验证评论开关、分页、嵌套回复和审核入库。测试库禁用邮件 |
| `npm run audit:compare -- --browsing-only` | 在独立临时 EMLOG 验证搜索、权限、列表、导航、翻页、编辑时间、阅读与分享选项 |

`watch` 需要在开发机持续运行。它只更新本地锁文件和安装包，不会推送 Git 或部署到网站。锁文件同时记录主题提交和官方静态资源子模块提交。把验证过的 `upstream.lock.json` 提交到开发分支，即可与其他人共享同一版本。推送此分支会触发只读的 GitHub Actions 构建，成功后可从运行记录的 Artifacts 下载 `chirpy-emlog`，解开外层压缩包后从版本目录取出安装 ZIP。

回退时执行 `npm run sync -- <上一次验证过的提交号>`。本次可复现的基线见 [upstream.lock.json](../../upstream.lock.json)。升级前请保留上一次部署的 ZIP，方便站点回滚。

## 发布准备

运行 `npm run docs:check` 和 `npm run release:check`，按[发布流程](RELEASE.md)验证后再推送标签。

[返回文档中心](../README.md)
