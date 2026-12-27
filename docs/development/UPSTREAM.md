# 上游同步

## 如何知道有更新

在 [GitHub 仓库](https://github.com/9jianxian/emtemp-chirpy) 的 Watch → Custom 中订阅 Issues 和 Pull requests。只关心可以安装的主题包时订阅 Releases。定时检查计划在北京时间每天 11:17 运行，GitHub 可能延迟执行。想立即检查可打开 [Check Chirpy upstream](https://github.com/9jianxian/emtemp-chirpy/actions/workflows/upstream.yml)，选择 `main` 后点击 Run workflow。

| 检查结果 | 维护者看到的内容 |
| --- | --- |
| 与 `main` 锁文件相同 | 无新提醒。已同步的机器人跟踪 Issue 会关闭 |
| 上游发布新正式版 | 对比最新非草稿、非预发布标签和锁定提交。优先预演较新的正式版，每个标签独立通知。正式版同步或手动关闭对应 Issue 后，继续检查更新的 master |
| 上游只有新提交 | 使用一个滚动的普通提交 Issue。若该提交随后成为正式版且尚未同步，会有独立的正式版提醒 |
| 预演失败 | Issue 指向失败日志。不会把失败的候选写入草稿，已有草稿仍对应较早的成功版本 |
| 预演成功 | 在 `automation/chirpy-…` 临时分支生成或更新指向 `main` 的草稿 PR。只修改 `upstream.lock.json` 与 README 中的上游链接 |
| 上游历史回退或分叉 | 不自动回退。检查失败时查看 Actions 日志，人工核对历史 |

同一上游提交、同一 `main` 基准和相同的验证结果不会重复触发通知。关闭对应 Issue 可以停止该候选的提醒，手工关闭的 PR 不会为同一提交重建。若要重新处理，先在 GitHub 重新打开对应条目。准备开始审核时把草稿标为 Ready for review，或推送自己的修订，自动化将停止更新该 PR。修改机器人标记会影响自动识别。

## 收到提醒后怎么做

1. 打开 Issue 内的上游差异和 Actions 链接。下载 `upstream-review`，查看 `report.md`、`comparison.md`、截图及请求数据。附件仅供审核。
2. 确认目标为 `main`，核对锁文件、子模块和 README。要本地复现，可在未合并候选的 `main` 运行 `npm run candidate -- <Issue 中的完整提交号>`。先检查上游构建代码，使用不含站点配置和凭据的环境。
3. 接受候选时，检出草稿分支并运行 `npm run verify`。确认后人工合并到 `main`。走 PR 路径时锁文件已在分支中，无需再同步一次。若自行维护适配补丁，可按下节用命令同步并运行 `npm run docs:build`，手工同步后关闭不再使用的草稿。
4. 更新 EMLOG 移植版版本号和变更记录，单独按[正式发布流程](RELEASE.md)确认发版。机器人不批准、不合并、不创建发布标签、不部署网站。

## 工作流权限与排查

[工作流](../../.github/workflows/upstream.yml)串行运行。发现任务固定触发时的 `main` 提交，只读预演在另一台运行器上构建两个版本。仅通知任务获得 contents、issues 和 pull-requests 写权限，从同一受信提交运行[通知脚本](../../scripts/upstream-review.mjs)。它从 GitHub 的包元数据与 Git 树重建锁文件，不读取候选附件。若 `main` 已经前移，旧任务跳过写入。

[合并后清理](../../.github/workflows/cleanup.yml)单独运行，只处理本仓库机器人创建并已合并到 `main` 的草稿来源分支。核对分支名称、提交标记和其他未合并 PR 后，使用 GitHub 的[条件引用更新](https://docs.github.com/en/graphql/reference/git#updaterefs)删除仍指向原提交的分支。仅关闭、来自其他仓库、人工追加提交或仍在使用的分支保留。

仓库需启用 Issues 和 Actions。Settings → Actions → General 中保留默认只读，允许 GitHub Actions 创建和批准 PR 的组合开关需开启。若策略禁止创建 PR，先在 Issue 查看结果，再排查 notify 任务权限。权限恢复后重跑，脚本会核对已创建的分支，拒绝覆盖陌生内容。用 `npm run test:review` 离线复测通知流程。

## 本地预演与手动同步

在开发机运行 `npm run candidate:watch -- 10`，或让已有的定时任务在项目根目录运行 `npm run candidate:check`。查看控制台输出的 `.work/candidates/run-…/report.md`，确认改动涉及的模板、样式、资源和交互。候选验证通过后，同目录生成 `chirpy-emlog.zip` 和对应锁文件。确认外观后，运行 `npm run sync -- <审核过的完整提交号>` 更新稳定包。候选命令不改稳定安装包和根目录锁文件，也不推送或部署。

推送 `main` 也会触发[自动检查](../../.github/workflows/upstream.yml)。预演使用该提交的锁文件，候选记录留在 Actions 中。

候选目录同时存放 `stable/` 下独立重建的锁定版本和候选版本。打开 `comparison.md` 对照组件截图、请求数量、响应体、页面节点和安装包体积。两版使用同一套本地适配源码，复核上游改动时仍需对照文件清单和独立双站结果。

## 哪些改动会跟随上游

- [构建脚本](../../scripts/build.mjs) 从固定的两个上游仓库取出 Git 快照，在临时目录运行 PurgeCSS 和 Rollup，编译原版 Sass，打包本地字体、图标、目录、灯箱、Mermaid、MathJax 等资源。
- [模板编译](../../scripts/compile.mjs) 用 LiquidJS 处理上游布局、公共片段及简体中文文案。[动态绑定](../../scripts/bindings.mjs) 将列表、条件、分页和 URL 等转换成 PHP。生成的八种布局位于安装包的 `views/`。
- [EMLOG 数据适配](../../theme/module.php) 读取文章、分类、标签、评论和站点配置。[浏览器适配](../../theme/assets/js/emlog.js) 将 EMLOG 的正文调整成 Chirpy 使用的标题锚点、表格、代码、图片和提示块结构。移动目录在无选中项时加了一处空值判断。
- 上游构建程序或正文转换逻辑变化、绑定位置丢失、依赖版本不符或测试失败时，先检查对应的上游差异，再修改适配器。不要只替换校验值。开发时改 `theme/`、`scripts/` 和 `tests/`，不要直接修改 `dist/` 或 `.work/`。

[返回文档中心](../README.md)
