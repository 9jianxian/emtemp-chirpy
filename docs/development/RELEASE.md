# 正式发布与回滚

## 分支

- `main` 是 GitHub 默认分支，指向通过验证的正式版本提交。
- `feat/chirpy-upstream-sync` 承载日常维护和上游适配。普通推送触发只读构建与[上游检查](UPSTREAM.md)。通知任务可维护 Issue 和草稿 PR，正式发布仍需单独操作。
- `archive` 保留原手动移植版本，原始提交为 `13f17a279ef3640cb149f74cb110ac4fbbe93969`，原有版本标签保持不动。

旧克隆中的本地 main 仍是原来的历史。先保存本地工作，执行 `git fetch origin` 后核对 `git branch -vv`。如本地 main 仍指向旧项目且尚无同名分支，可以先将本地 main 改名为 archive 并设置跟踪 origin/archive，再从 origin/main 创建新的本地 main。勿将两套历史直接合并或强推。

## 发布步骤

先按[构建指南](BUILD.md)安装依赖、三种浏览器和[独立审计环境](../AUDIT.md)。以下用未来版本 1.21.0 举例，只有计划发布新版本时才执行。

1. 在开发分支完成改动，执行 `npm run version:set -- 1.21.0`。该命令更新根包、锁文件根记录、主题头及自动维护的文档区块，不会同步上游或创建标签。
2. 在 [CHANGELOG](../../CHANGELOG.md) 首条新增 `## 1.21.0 · YYYY-MM-DD` 和变更条目。记录升级方法、兼容范围和必要的限制。更新截图和[验证记录](../reports/README.md)后审阅 `npm run docs:build` 与 `npm run release:check` 的结果。
3. 检查暂存差异，提交并推送开发分支。核对 GitHub 的常规构建。可用 `npm run verify` 在本机完整预演，或用 `npm run release:prepare` 单独检查已有构建并整理 `dist/release/v<版本>/` 与说明文件。
4. 在干净的开发分支执行 `npm run release -- 1.21.0`。命令检查远端、标签和快进条件，执行全套本地验证后原子推送 main 和 v1.21.0 标签。会触发对外发布。若本地缺少远端 main 的历史，先执行 `git fetch origin`。不要在其他仓库运行发布命令。
5. 在 [Actions](https://github.com/9jianxian/emtemp-chirpy/actions) 确认标签工作流成功。打开 [Releases](https://github.com/9jianxian/emtemp-chirpy/releases) 核对版本、提交和五个附件。在下载目录执行 `sha256sum -c SHA256SUMS.txt` 或用 PowerShell 的 `Get-FileHash` 对照每一项。

## 验证与失败处理

[构建流程](../../.github/workflows/build.yml)只对来自本仓库的版本标签启用发布任务。标签必须指向 main 头部且属于开发分支历史。构建和安装验证只读。两个安装 ZIP 依次在 PHP 7.4、8.2 和 8.3 下解压验证。发布任务只下载已验证产物，校验版本目标和摘要后使用 GitHub CLI 创建正式 Release，不再编译或覆盖已有版本。上游候选包、浏览器截图和测试日志不随 Release 发布。

构建失败时先检查工作流和上一个正式 Release。网络类失败可在同一提交上重跑失败任务，核对是否已有同名草稿或正式版。代码问题应修正并发布新版本，保留原标签和下载记录。站点回滚见[安装说明](../INSTALL.md)。
