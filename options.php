<?php
/*@support tpl_options*/

!defined('EMLOG_ROOT') && exit('access denied!');

$options = [
    /** 此项必需存在 */
    'TplOptionsNavi'   => [
        'type'         => 'radio',
        'name'         => '定义设置项标签页名称',
        'values'       => [
            'tpl-info' => '站点信息',
            'tpl-copr' => '版权设置',
            'tpl-toc' => '目录(TOC)',
            'tpl-link' => '社交链接',
            'tpl-share' => '分享链接',
            'tpl-img'   => '图标设置',
            'tpl-mermaid'   => 'Mermaid图表',
        ],
        'description'  => '<p>模板：Chirpy <br>一个简约、响应式且功能丰富的 EMLOG 主题，用于技术写作。</p>'
    ],
    'info-switch'   => [
        'labels'  => 'tpl-info',
        'type'    => 'checkon',
        'name'    => '开关',
        'values'  => ['1' => '开启'],
        'default'      => '0',
        'description'  => '是否显示站点信息'
    ],
    'info-data'     => [
        'labels' => 'tpl-info',
        'type'   => 'text',
        'name'   => '信息',
        'description'  => '设置右侧边栏的站点信息，支持 HTML 代码。',
        'multi'  => 'true',
        'default' => '<li>
	<a href="https://beian.miit.gov.cn/" target="_blank">京ICP备100100000号-1</a>
</li>
<li>
	<a href="https://beian.mps.gov.cn/#/query/webSearch?code=100100000" target="_blank" style="display: inline-flex; align-items: center; gap: 4px;">
		<img src="https://beian.mps.gov.cn/img/logo01.dd7ff50e.png" alt="公安备案图标" style="height: 18px; width: auto; vertical-align: middle;">
		京公网安备 100100000号
	</a>
</li>',
    ],
    'copr-agmt'   => [
        'labels'  => 'tpl-copr',
        'type'   => 'text',
        'name'   => '版权协议',
        'description'  => '文章底部的版权协议',
        'multi'  => 'true',
        'default' => 'CC BY 4.0',
    ],
    'copr-url'   => [
        'labels'  => 'tpl-copr',
        'type'   => 'text',
        'name'   => '版权协议地址',
        'description'  => '文章底部的版权协议链接地址',
        'multi'  => 'true',
        'default' => 'https://creativecommons.org/licenses/by/4.0/',
    ],
    'copr-note'   => [
        'labels'  => 'tpl-copr',
        'type'   => 'text',
        'name'   => '页脚版权协议',
        'description'  => '页脚 "All rights reserved" 浮现时显示的版权协议',
        'multi'  => 'true',
        'default' => 'Except where otherwise noted, the blog posts on this site are licensed under the Creative Commons Attribution 4.0 International (CC BY 4.0) License by the author.',
    ],

    'toc-data_start' => [
        'labels'       => 'tpl-toc',
        'type'         => 'radio',
        'name'         => 'TOC 起始标题层级',   
        'description'  => '目录从该标题层级开始显示。若文章以 H1 组织内容，可设为 H1。',
        'default'      => '2',
        'values'       => [
            '1' => 'H1',
            '2' => 'H2',
            '3' => 'H3',
            '4' => 'H4',
            '5' => 'H5',
            '6' => 'H6',
        ]
    ],
    'toc-data_end' => [
        'labels'       => 'tpl-toc',
        'type'         => 'radio',
        'name'         => '结束标题层级',   
        'description'  => '目录显示到该标题层级为止（需大于等于起始层级）。',
        'default'      => '4',
        'values'       => [
            '1' => 'H1',
            '2' => 'H2',
            '3' => 'H3',
            '4' => 'H4',
            '5' => 'H5',
            '6' => 'H6',
        ]
    ],
    'toc-data_depth' => [
        'labels'       => 'tpl-toc',
        'type'         => 'radio',
        'name'         => '折叠层级',   
        'description'  => '目录保持展开的层级数；更深的子标题会被折叠，滚动到对应区域时自动展开。设为「全部展开」则不折叠。',
        'default'      => '1',
        'values'       => [
            '1' => '1 级',
            '2' => '2 级',
            '3' => '3 级',
            '4' => '4 级',
            '5' => '5 级',
            '6' => '全部展开（不折叠）',
        ]
    ],
    
    
    'link-data' => [
        'labels'       => 'tpl-link',
        'type'         => 'block',
        'name'         => '社交链接',
        'description'  => '设置左侧底部的社交图片和地址，请使用 Font Awesome 图标。',
        'multi' => 'true',
        'placeholder' => [
            'title' => '图标',
            'content' => '链接',
        ],
    ],

    'share-data' => [
        'labels'       => 'tpl-share',
        'type'         => 'block',
        'name'         => '分享链接',
        'description'  => '设置文章底部的分享图片和地址，请使用 Font Awesome 图标。',
        'multi' => 'true',
        'placeholder' => [
            'title' => '图标',
            'content' => '链接',
        ],
    ],
    'img-switch'   => [
        'labels'  => 'tpl-img',
        'type'    => 'checkon',
        'name'    => '开关',
        'values'  => ['1' => '开启'],
        'default'      => '0',
        'description'  => '是否使用站长头像作为左侧菜单的头像,当此项开启时自定义无效。'
    ],
    'img-logo'          => [
        'labels'       => 'tpl-img',
        'type'         => 'image',
        'name'         => '自定义左侧菜单的头像',
        'values'       => [
            TEMPLATE_URL . 'assets/images/favicons/apple-touch-icon.png',
        ],
        'description'  => '上传LOGO图片。'
    ],
    'mermaid-switch'   => [
        'labels'  => 'tpl-mermaid',
        'type'    => 'checkon',
        'name'    => '开关',
        'values'  => ['1' => '开启'],
        'default'      => '0',
        'description'  => '开启后将使用本地的 mermaid.min.js'
    ],
    'mermaid-url'          => [
        'labels'        => 'tpl-mermaid',
        'type'          => 'text',
        'name'          => 'CDN地址',
        'description'   => 'mermaid.min.js 比较大，建议使用外部JS，以节约带宽。',
        'multi'         => 'true',
        'default'       => 'https://unpkg.com/mermaid@11.16.0/dist/mermaid.min.js',
    ],

];