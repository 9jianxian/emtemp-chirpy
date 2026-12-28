<?php
/*
Template Name: Chirpy for EMLOG
Version: 1.21.0
Template Url: https://www.emlog.net/template/detail/1322
Description: 从 Jekyll Chirpy 生成的响应式主题，支持明暗模式、站内搜索与文章目录。
Author: Half-Skilled TvT / Cotes Chung
Author Url: https://www.emlog.net/profiles/7755cd00
*/
if (!defined('EMLOG_ROOT')) { exit('error!'); }

// The controller loads this before it supplies neighbors and chooses the view.
require_once View::getView('module');

// The compiled layout calls these only when it reaches the head and navigation.
function ch_index_head()
{
    doAction('index_head');
}

function ch_index_navi_ext()
{
    doAction('index_navi_ext');
}
