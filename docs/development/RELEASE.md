# 正式发布与回滚

## 分支

- `main` 是默认分支，承载日常维护和上游适配。普通推送触发构建、安装矩阵与[上游检查](UPSTREAM.md)。上游草稿使用临时分支，合并后按归属清理。
- 版本标签和 [Releases](https://github.com/9jianxian/emtemp-chirpy/releases) 标识正式版本。`main` 可以领先上一次发布。推送提交或合并 PR 不会直接发布。
- `archive` 保留原手动移植版本，原始提交为 `13f17a279ef3640cb149f74cb110ac4fbbe93969`，原有版本标签保持不动。

旧克隆先保存本地工作，执行 `git fetch --prune origin`，用 `git branch -vv` 核对分支。没有本地 `main` 时执行 `git switch --track origin/main`。已有同一历史的 `main` 时执行 `git switch main` 和 `git merge --ff-only origin/main`。若本地 `main` 仍指向早期手工移植版，先为旧分支改一个未占用的本地名称。保留尚未合并的工作，切勿强推。

## 发布步骤

先按[构建指南](BUILD.md)安装依赖、三种浏览器和[独立审计环境](../AUDIT.md)。以下用未来版本 1.21.0 举例，只有计划发布新版本时才执行。

1. 在 `main` 完成改动，执行 `npm run version:set -- 1.21.0`。该命令更新根包、锁文件根记录、主题头及自动维护的文档区块，不会同步上游或创建标签。
2. 在 [CHANGELOG](../../CHANGELOG.md) 首条新增 `## 1.21.0 · YYYY-MM-DD` 和变更条目。记录升级方法、兼容范围和必要的限制。更新截图和[验证记录](../reports/README.md)后审阅 `npm run docs:build` 与 `npm run release:check` 的结果。
3. 运行 `npm test` 和相关专项，检查暂存差异，提交并执行 `git push origin main`。核对 GitHub 常规构建。可用 `npm run verify` 在本机完整预演，或用 `npm run release:prepare` 单独检查已有构建并整理 `dist/release/v<版本>/` 与说明文件。
4. 确认对外发布时，在干净的 `main` 执行 `npm run release -- 1.21.0`。命令在全套验证前后检查仓库、工作区、本地与远端提交及标签是否冲突，只向远端推送新轻量标签 `v1.21.0`。若远端已前移，请重新检出并验证目标提交。发布完成前保持 `main` 指向该提交。
5. 在 [Actions](https://github.com/9jianxian/emtemp-chirpy/actions) 确认标签工作流成功。打开 [Releases](https://github.com/9jianxian/emtemp-chirpy/releases) 核对版本、提交和五个附件。在下载目录执行 `sha256sum -c SHA256SUMS.txt` 或用 PowerShell 的 `Get-FileHash` 对照每一项。

## 验证与失败处理

[构建流程](../../.github/workflows/build.yml)只对来自本仓库的版本标签启用发布任务。构建和发布前分别核对标签与 `main` 指向同一提交。构建和安装验证只读。两个安装 ZIP 在 PHP 7.4、8.2 和 8.3 下解压验证。发布任务只下载已验证产物，核对摘要后使用 GitHub CLI 创建正式 Release，不再编译或覆盖已有版本。上游候选包、浏览器截图和测试日志不随 Release 发布。

构建失败时先检查工作流和上一个正式 Release。网络类失败可在同一提交上重跑失败任务，核对是否已有同名草稿或正式版。代码问题应修正并发布新版本，保留原标签和下载记录。站点回滚见[安装说明](../INSTALL.md)。
