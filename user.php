<?php
/**
 * 前台用户中心
 */
defined('EMLOG_ROOT') || exit('access denied!');


// 判断是否登录
if (ISLOGIN) {
    //do something
}


// 获取当前路由路径
// 变量 $routerPath 存储了当前请求的路由路径，如：/user/profile，$routerPath 值为 profile
// 引入头部模板文件（可根据路由判断是否引入）
if (in_array($routerPath, ['', 'archives','categories'])) {
    include View::getView('header');
}

// 实现路由对应功能
if ($routerPath === 'archives') {
    include View::getView('page_archives'); //可加载其他模板文件
} elseif ($routerPath === "categories"){
    include View::getView('page_categories');
} else {
    show_404_page();
}


