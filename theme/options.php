<?php
/*@support tpl_options*/
if (!defined('EMLOG_ROOT')) { exit('error!'); }

$options = [
    'TplOptionsNavi' => ['type'=>'radio', 'name'=>'Chirpy', 'values'=>['profile'=>'站点资料','article'=>'文章','ch-widgets-tab'=>'边栏','ch-links'=>'社交链接','ch-footer'=>'页脚']],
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
unset($key, $label);
