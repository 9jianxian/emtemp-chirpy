<?php
defined('EMLOG_ROOT') || exit('access denied!');

// 启用主题时执行该函数
function callback_init(){

    initTplData();
    initWidget();
    initNavi();
    
}

// 删除主题时执行该函数
function callback_rm(){
    
    deleteNavi();
}

// 更新主题时执行该函数
function callback_up(){
    // do something
}
/**
 * 初始化主题数据
 *
 */
function initTplData(){
    $template = basename(dirname(__FILE__));
    $existing = TplOptions::getInstance()->getTemplateOptions($template);
    if (empty($existing['link-data']) || empty($existing['share-data'])) {
        $options = [
            'link-data' => [
                'depend' => '',
                'data'   => [
                    'title'   => ['fab fa-github', 'fab fa-twitter','fas fa-envelope','fas fa-rss'],
                    'content' => ['https://github.com', 'https://twitter.com/','mailto:你的邮箱地址','/rss.php'],
                ],
            ],
            'share-data' => [
                'depend' => '',
                'data'   => [
                    'title'   => ['fab fa-qq','fab fa-weibo', 'fab fa-telegram'],
                    'content' => ['https://sns.qzone.qq.com/cgi-bin/qzshare/cgi_qzshare_onekey?url=','https://service.weibo.com/share/share.php?url=', 'https://t.me/share/url?url='],
                ],
            ],
            
        ];

        TplOptions::getInstance()->setTemplateOptions($template, $options);
    }

}
/**
 * 初始化侧边栏
 * 
 * 抄了个很喜欢的倒计时侧边栏进模板
 *
 */
function initWidget(){
    global $CACHE;
    $custom_widget = Option::get('custom_widget');
    $number = count($custom_widget) + 1;
    $widget_name = "custom_wg_" . $number;
    $widget = [
        'title' => '倒计时',
        'content' => '<section class="joe_aside__item timelife">
    <div class="joe_aside__item-contain"></div>
</section> ',
    ];
    //如果自定义边栏没有值
    if($number == 1){
        $custom_widget[$widget_name] = $widget;
        Option::updateOption('custom_widget', serialize($custom_widget));
        $CACHE->updateCache('options');
        return;
    }
    foreach($custom_widget as $v) {
        if (preg_replace( '/\s+/', '', $v['content'] ) == preg_replace( '/\s+/', '', $widget['content'])){
            return;
        }
    }
    $custom_widget[$widget_name] = $widget;
    Option::updateOption('custom_widget', serialize($custom_widget));
    $CACHE->updateCache('options');

}
/**
 * 初始化自定义导航栏
 */
function initNavi(){
    global $CACHE;
    $navi = new Navi_Model();
    $url = '/?uc=archives';
    $url_sort = '/?uc=categories';
    foreach($navi->getNavis() as $v){
        if(preg_replace( '/\s+/', '', $v['url']) == preg_replace( '/\s+/', '', $url) || preg_replace( '/\s+/', '', $v['url']) == preg_replace( '/\s+/', '', $url_sort)){
            return;
        }
    }
    $navi->addNavi('归档',$url,0,0,'n');
    $navi->addNavi('分类',$url_sort,0,0,'n');
    $CACHE->updateCache('navi');
}

/**
 * 删除自定义导航栏
 */
function deleteNavi(){
    global $CACHE;
    $navi = new Navi_Model();
    $url = '/?uc=archives';
    $url_sort = '/?uc=categories';
    foreach($navi->getNavis() as $v){
        if(preg_replace( '/\s+/', '', $v['url']) == preg_replace( '/\s+/', '', $url) || preg_replace( '/\s+/', '', $v['url']) == preg_replace( '/\s+/', '', $url_sort)){
            $navi->deleteNavi($v['id']);
            $navi->deleteNavi($v['id']);
        }
    }
    $CACHE->updateCache('navi');
}