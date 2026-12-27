# 兼容范围与已知限制

| 项目 | 当前基线 |
| --- | --- |
| 原版外观 | [锁定的 Chirpy 和静态资源](../upstream.lock.json)，从上游模板和样式构建 |
| EMLOG | 隔离测试使用 EMLOG Pro 2.6.41、tpl_options 4.2.13。无设置插件时使用主题默认值 |
| PHP | 7.4 及以上语法。需要 mbstring、DOM、libxml、JSON。后台自检还会检查 hash |
| 浏览器 | Chromium 组件对照，Firefox 和 WebKit 补测交互、查看器及离线流程 |
| 平台数据 | EMLOG 原生路由、分页、权限、标签、评论及搜索。独立页面可以绑定现有内容 |

## 使用边界

- 默认布局以 Chirpy 为基准。简介、日期、评论、推荐条数与文章来源不同都会影响整页比较。原版示例中的 Liquid、Kramdown 特有语法不自动转换。
- 图片查看器默认增强，可切回原版或关闭。Mermaid 放大单独开启。触点模拟未覆盖所有实体设备。外部图没有宽高信息时仍可能发生布局变化。
- 首页底部信息保留图片高度属性。在自定义边栏、第三方组件和正文的独立 HTML 样本中，全局图片样式仍可能覆盖高度。对小图标可显式使用 `style="height:16px;width:auto"`，并在窄屏复查。
- 不同核心版本、第三方后台皮肤、浏览器扩展或插件注入的脚本可能影响后台显示。遇到异常参见[常见问题](FAQ.md)。
- 早期手动移植版保存在 [archive](https://github.com/9jianxian/emtemp-chirpy/tree/archive)。此分支的主题目录和设置相互独立，切换时需核对资料、导航和插件配置。

[当前及历史验证](reports/README.md) · [初版差异编号及演进](reports/history/1.19.0/COMPATIBILITY.md) · [安装升级](INSTALL.md)
