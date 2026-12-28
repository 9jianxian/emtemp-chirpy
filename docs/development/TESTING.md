# 验证层次

| 目标 | 命令与结果 |
| --- | --- |
| 提交前 | `npm run release:check` 核对版本、日志、文档、上一版选择及工作流权限 |
| 上游提醒 | `npm run test:review` 模拟正式版优先、重复检查、失败重试、人工接手、主分支前移和合并后清理，不写 GitHub |
| 发布保护 | `npm run release:check` 离线验证仅从干净且与远端一致的 `main` 推送新标签，覆盖分支前移、验证失败、错误仓库和标签冲突 |
| 模板回调 | `npm run audit:settings` 在临时 EMLOG 验证导航迁移、开关、安装升级与删除 |
| 前台 | `npm test` 从锁文件构建并运行 257 组 Chromium 组件像素对照和交互。`npm run test:engines` 补测 Firefox、WebKit |
| 安装包 | `npm run audit:theme` 审查完整包、轻量包、文件清单及静态资源 |
| 临时站 | 先按[审计手册](../AUDIT.md)准备样本与数据库程序。`npm run verify -- --site` 复查当前 ZIP 的后台、PWA、浏览、评论、边栏和缓存 |
| 完整发布前 | `npm run verify` 串行运行以上步骤、构建独立 Jekyll、对照真实临时 EMLOG、汇总当前版本报告并生成发布候选 |
| GitHub 构建 | 仅在推送到 `main` 时执行 Linux 构建、Chromium、安装包、文件链接隔离和 PHP 安装矩阵 |
| GitHub 发布 | 标签只核对提交、已成功的任务、产物来源和文件摘要。Linux 的 `npm run release:check` 离线模拟上传及异常阻断。Windows 可设置 `CHIRPY_TEST_BASH` 为 Git Bash 可执行文件路径运行同一模拟 |

只排查页脚时，可在构建后运行 `node tests/browser.mjs dist/chirpy-emlog firefox viewport`，引擎名也可换为 `chromium` 或 `webkit`。检查 320、390 和 1440 像素视口、深浅色、备案链接与 HTML 图片、200% 设备像素比下的署名对齐、长内容及输入焦点。`tests/smoke.mjs` 另查两个解压包的无权回调和 PWA 同时开启时的钩子顺序。

请勿并行启动两个写入同一截图或报告目录的任务。任一步骤失败都要保留证据、确认原因后重跑。报告汇总严格核对安装包摘要，不可混用不同批次。

历史性能对照需要额外的旧包。对照版本和摘要见[基准定义](../../tests/audit/baselines.mjs)，执行条件见[审计手册](../AUDIT.md)。外部 CDN 抽测、限速和十万篇压力实验按变更范围单独运行。
