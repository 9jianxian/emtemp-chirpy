<?php
/*@support tpl_options*/
if (!defined('EMLOG_ROOT')) { exit('error!'); }

$options = [
    'TplOptionsNavi' => ['type'=>'radio', 'name'=>'Chirpy', 'values'=>['profile'=>'站点资料','article'=>'文章','ch-widgets-tab'=>'边栏']],
    'ch_sidebar' => ['labels'=>'ch-widgets-tab', 'type'=>'radio', 'name'=>'右侧边栏',
        'values'=>['0'=>'Chirpy 默认','1'=>'EMLOG 边栏组件'], 'default'=>'0',
        'description'=>'开启后在「外观 → 边栏」中排列内置组件和插件注册的组件。直接输出到边栏的插件请在插件中设置。手机和平板可从顶部打开边栏。'],
    'ch_avatar' => ['labels'=>'profile', 'type'=>'image', 'name'=>'侧栏头像', 'values'=>['']],
    'ch_about' => ['labels'=>'profile', 'type'=>'page', 'name'=>'关于页面', 'description'=>'留空时显示站点简介。'],
    'ch_owner' => ['labels'=>'profile', 'type'=>'text', 'name'=>'页脚署名', 'values'=>['']],
    'ch_github' => ['labels'=>'profile', 'type'=>'text', 'name'=>'GitHub 用户名', 'values'=>['']],
    'ch_twitter' => ['labels'=>'profile', 'type'=>'text', 'name'=>'X 用户名', 'values'=>['']],
    'ch_email' => ['labels'=>'profile', 'type'=>'text', 'name'=>'公开联系邮箱', 'values'=>['']],
    'ch_views' => ['labels'=>'article', 'type'=>'radio', 'name'=>'显示浏览量', 'values'=>['0'=>'关闭','1'=>'开启'], 'default'=>'0'],
    'ch_cc' => ['labels'=>'article', 'type'=>'radio', 'name'=>'声明文章按 CC BY 4.0 授权', 'values'=>['0'=>'不声明','1'=>'显示授权声明'], 'default'=>'0']
];
