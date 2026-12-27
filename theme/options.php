<?php
/*@support tpl_options*/
if (!defined('EMLOG_ROOT')) { exit('error!'); }

$options = [
    'TplOptionsNavi' => ['type'=>'radio', 'name'=>'Chirpy', 'values'=>['profile'=>'站点资料','article'=>'文章','ch-reading'=>'阅读与图片','ch-sharing'=>'文章分享','ch-widgets-tab'=>'边栏','ch-links'=>'社交链接','ch-footer'=>'页脚']],
    'ch_toc_depth' => ['labels'=>'ch-reading','type'=>'radio','name'=>'目录层级','default'=>'4',
        'values'=>['4'=>'Chirpy 默认 H2–H4','2'=>'仅 H2','3'=>'H2–H3','5'=>'H2–H5','6'=>'H2–H6','off'=>'关闭'],
        'description'=>'单篇文章自定义字段 chirpy_toc 可填 2 至 6 或 off。'],
    'ch_progress' => ['labels'=>'ch-reading','type'=>'radio','name'=>'正文阅读进度条','values'=>['0'=>'关闭','1'=>'开启'],'default'=>'0'],
    'ch_image_size' => ['labels'=>'ch-reading','type'=>'radio','name'=>'自动读取本地附件尺寸','values'=>['0'=>'关闭','1'=>'开启'],'default'=>'0',
        'description'=>'为正文中有尺寸记录的本站 Markdown 图片预留空间，保留作者指定的尺寸。'],
    'ch_image_preview' => ['labels'=>'ch-reading','type'=>'radio','name'=>'正文图片低清预览','values'=>['0'=>'关闭','1'=>'开启'],'default'=>'0',
        'description'=>'接近正文图片时，使用 EMLOG 已有缩略图过渡。没有缩略图时沿用原版占位。'],
    'ch_lazy_diagrams' => ['labels'=>'ch-reading','type'=>'radio','name'=>'接近图表时加载 Mermaid','values'=>['0'=>'关闭','1'=>'开启'],'default'=>'0',
        'description'=>'图表接近屏幕时再加载和绘制。适合长文章。'],
    'ch_lazy_math' => ['labels'=>'ch-reading','type'=>'radio','name'=>'接近公式时加载 MathJax','values'=>['0'=>'关闭','1'=>'开启'],'default'=>'0',
        'description'=>'按需排版公式。使用跨段编号、宏或交叉引用的文章建议保持关闭。'],
    'ch_diagram_zoom' => ['labels'=>'ch-reading','type'=>'radio','name'=>'Mermaid 图表放大','values'=>['0'=>'关闭','1'=>'开启'],'default'=>'0',
        'description'=>'在已渲染的图表旁显示放大按钮。可用键盘缩放和关闭，普通文章不加载此功能。'],
    'ch_playback' => ['labels'=>'ch-reading','type'=>'radio','name'=>'音视频倍速选择','values'=>['0'=>'关闭','1'=>'开启'],'default'=>'0',
        'description'=>'在正文及独立页面的原生音视频控件下方提供倍速选择。仅调整当前播放器，不自动播放。'],
    'ch_resume' => ['labels'=>'ch-reading','type'=>'radio','name'=>'记住阅读位置','values'=>['0'=>'关闭','1'=>'开启'],'default'=>'0',
        'description'=>'仅保存在当前浏览器。打开带锚点的链接时优先定位锚点。加密文章不记录。'],
    'ch_first_image' => ['labels'=>'ch-reading','type'=>'radio','name'=>'缺少封面时使用正文首图','values'=>['0'=>'关闭','1'=>'开启'],'default'=>'0',
        'description'=>'仅用于未加密文章。可单独填写 chirpy_cover_dark、chirpy_cover_lqip 和 chirpy_cover_focus（如 30% 50%）。'],
    'ch_navigation' => ['labels'=>'ch-widgets-tab','type'=>'radio','name'=>'左侧导航',
        'values'=>['0'=>'Chirpy 默认','1'=>'EMLOG 导航'],'default'=>'0',
        'description'=>'开启后使用「外观 → 导航」中的菜单、分类子项和自定义子菜单。没有有效菜单时恢复原版导航。'],
    'ch_icons' => ['labels'=>'ch-widgets-tab','type'=>'text','multi'=>true,'name'=>'导航图标','values'=>[''],
        'description'=>'仅用于 EMLOG 导航。每行填写 菜单名|图标，例如 笔记|fas fa-book。留空自动匹配。'],
    'ch_sidebar' => ['labels'=>'ch-widgets-tab', 'type'=>'radio', 'name'=>'右侧边栏',
        'values'=>['0'=>'Chirpy 默认','1'=>'EMLOG 边栏组件'], 'default'=>'0',
        'description'=>'开启后在「外观 → 边栏」中排列内置组件和插件注册的组件。直接输出到边栏的插件请在插件中设置。手机和平板可从顶部打开边栏。'],
    'ch_avatar' => ['labels'=>'profile', 'type'=>'image', 'name'=>'侧栏头像', 'values'=>['']],
    'ch_title' => ['labels'=>'profile','type'=>'text','name'=>'侧栏站点名','values'=>[''],'description'=>'留空使用 EMLOG 站点名称。'],
    'ch_subtitle' => ['labels'=>'profile','type'=>'text','name'=>'侧栏副标题','values'=>[''],'description'=>'留空使用 EMLOG 站点描述。'],
    'ch_about' => ['labels'=>'profile', 'type'=>'page', 'name'=>'关于页面', 'description'=>'留空时显示站点简介。'],
    'ch_intro' => ['labels'=>'profile','type'=>'text','multi'=>true,'name'=>'关于页简介','values'=>[''],'description'=>'未绑定独立页面时显示，支持多行纯文本。'],
    'ch_owner' => ['labels'=>'ch-footer', 'type'=>'text', 'name'=>'页脚署名', 'values'=>['']],
    'ch_since' => ['labels'=>'ch-footer','type'=>'text','name'=>'版权起始年份','values'=>['']],
    'ch_police' => ['labels'=>'ch-footer','type'=>'text','name'=>'公安联网备案号','values'=>[''],'description'=>'填写完整备案号。ICP备案及自定义页脚继续读取站点设置。'],
    'ch_footnote' => ['labels'=>'ch-footer','type'=>'text','multi'=>true,'name'=>'附加页脚文字','values'=>['']],
    'ch_github' => ['labels'=>'ch-links', 'type'=>'text', 'name'=>'GitHub 用户名', 'values'=>['']],
    'ch_twitter' => ['labels'=>'ch-links', 'type'=>'text', 'name'=>'X 用户名', 'values'=>['']],
    'ch_email' => ['labels'=>'ch-links', 'type'=>'text', 'name'=>'公开联系邮箱', 'values'=>['']],
    'ch_rss' => ['labels'=>'ch-links','type'=>'radio','name'=>'RSS 入口','values'=>['1'=>'显示','0'=>'隐藏'],'default'=>'1'],
    'ch_wechat' => ['labels'=>'ch-links','type'=>'image','name'=>'微信二维码','values'=>['']],
    'ch_links' => ['labels'=>'ch-links','type'=>'text','multi'=>true,'name'=>'自定义社交链接','values'=>[''],
        'description'=>'每行填写 名称|完整网址|图标，例如 作品集|https://example.org|fas fa-camera。图标可省略。'],
    'ch_updates' => ['labels'=>'article','type'=>'radio','name'=>'记录文章编辑时间','values'=>['0'=>'关闭','1'=>'开启'],'default'=>'0',
        'description'=>'开启后记录后台修改已发布文章的时间，用于文章页与 Chirpy 最近更新。旧文无记录时使用发布日期。'],
    'ch_views' => ['labels'=>'article', 'type'=>'radio', 'name'=>'显示浏览量', 'values'=>['0'=>'关闭','1'=>'开启'], 'default'=>'0'],
    'ch_cc' => ['labels'=>'article', 'type'=>'radio', 'name'=>'声明文章按 CC BY 4.0 授权', 'values'=>['0'=>'不声明','1'=>'显示授权声明'], 'default'=>'0']
];
foreach (['gitee'=>'Gitee','gitlab'=>'GitLab','bilibili'=>'哔哩哔哩','zhihu'=>'知乎','weibo'=>'微博','telegram'=>'Telegram','discord'=>'Discord'] as $key=>$label) {
    $options['ch_'.$key] = ['labels'=>'ch-links','type'=>'text','name'=>$label.' 完整网址','values'=>['']];
}
foreach (['twitter'=>'X','facebook'=>'Facebook','telegram'=>'Telegram','wechat'=>'微信二维码','weibo'=>'微博',
    'qq'=>'QQ','qzone'=>'QQ 空间','native'=>'系统分享（支持时显示）'] as $key=>$label) {
    $options['ch_share_'.$key] = ['labels'=>'ch-sharing','type'=>'radio','name'=>$label,
        'values'=>['0'=>'隐藏','1'=>'显示'],'default'=>in_array($key, ['twitter','facebook','telegram'], true) ? '1' : '0'];
}
unset($key, $label);
