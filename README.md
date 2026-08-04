# Chirpy

一个简约、响应式且功能丰富的 EMLOG 主题，用于技术写作。

移植自 Halo 主题 [Chirpy](https://github.com/AirboZH/halo-theme-chirpy) ， Chirpy Halo Theme 又重构于 [Chirpy Jekyll Theme](https://github.com/cotes2020/jekyll-theme-chirpy)

十分感谢他们的贡献，设计并开发了一个简洁又美观的主题。

## 特性

- **设计与用户体验**- 响应式布局、深色/浅色模式、本地化用户界面语言和深色模式图像。
- ~~**内容管理**- 置顶帖子、层级分类、热门标签、自动生成的目录和最后修改日期。~~
- ~~**富文本支持**- 语法高亮、数学表达式、Mermaid 图表和流程图以及嵌入式媒体。~~
- ~~**互动与推广**- 内置搜索、多种评论系统和 Atom 信息流。~~
- ~~**系统与优化**- PWA 支持、集成 Web 分析和高级 SEO 性能。~~

（原 Chirpy Jekyll Theme 文案）

**于原版的相比**：

- **设计与用户体验**- 和原版一致，代码高亮和 Mermaid 图表也会随着深浅色切换而切换。
- **内容管理-** EMLOG的文章没有最后修改时间，所有文章页只展示了发布时间。
- **富文本支持** ：
    - 现在使用 mermaid.min.js + prism.js 实现代码高亮和 Mermaid 图表的渲染。
    - 使用MathJax提供数学表达式的支持（绝大部分都已支持）。
    - 不在使用默认 Parsedown 渲染器，而是替换为： ParsedownExtended 以提供更好的 Markdown 渲染页面。
    - 支持 GitHub Flavored Markdown 扩展的 Alert 提示块。
- **互动与推广**- 使用 EMLOG 支持的评论（实现了UBB短码的功能）和搜索
- **系统与优化**-  Web 分析和高级 SEO 性能有没有我不知道（不太了解），PWA 我实现了。

## 使用

[下载](https://github.com/9jianxian/emtemp-chirpy/releases)整个模板的 zip 压缩包，然后去 EMLOG 后台外观--》模板--》右上角安装模板。

## 说明

模板在激活时，会自动注册两个导航：

- **分类** ：展示你目前的所有分类，和 Chirpy Halo Theme 的[演示站](https://www.airbozh.cn/categories)效果一样

- **归档** ：展示所有文章的归档情况，和 Chirpy Halo Theme 的[演示站](https://www.airbozh.cn/archives)效果一样（有很多文章的没测试过什么效果，不知道不会不会很慢，因为没有分页）

  > 注意：当切换自其他主题时，请把两个导航隐藏或者删除，否则会路由错误

自动注册一个侧边栏：

- **倒计时**：移植自 - [时间倒计时](https://www.emlog.net/plugin/detail/374)插件 ，很喜欢这个插件，感谢作者，本来不想移植的，但是这插件在这模板里实现不了。

## 设置

没啥好说的，安装后都有说明。
