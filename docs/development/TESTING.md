# 验证层次

| 目标 | 命令与结果 |
| --- | --- |
| 提交前 | `npm run release:check` 核对版本、日志、文档、上一版选择及工作流权限 |
| 前台 | `npm test` 从锁文件构建并运行 257 组 Chromium 组件像素对照和交互。`npm run test:engines` 补测 Firefox、WebKit |
| 安装包 | `npm run audit:theme` 审查完整包、轻量包、文件清单及静态资源 |
| 临时站 | 先按[审计手册](../AUDIT.md)准备样本与数据库程序。`npm run verify -- --site` 复查当前 ZIP 的后台、PWA、浏览、评论、边栏和缓存 |
| 完整发布前 | `npm run verify` 串行运行以上步骤、构建独立 Jekyll、对照真实临时 EMLOG、汇总当前版本报告并生成发布候选 |
| GitHub 构建 | Linux 上构建、Chromium、安装包、文件链接隔离和 PHP 安装矩阵。标签事件额外核对分支后发布 |

请勿并行启动两个写入同一截图或报告目录的任务。任一步骤失败都要保留证据、确认原因后重跑。报告汇总严格核对安装包摘要，不可混用不同批次。

历史性能对照需要额外的旧包。对照版本和摘要见[基准定义](../../tests/audit/baselines.mjs)，执行条件见[审计手册](../AUDIT.md)。外部 CDN 抽测、限速和十万篇压力实验按变更范围单独运行。
