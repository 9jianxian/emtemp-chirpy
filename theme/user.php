<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

// Legacy links created by the previous theme, including /?uc=archives.
if (!in_array($routerPath, ['archives', 'categories', 'tags'], true)) {
    show_404_page();
    return;
}
require_once View::getView('header');
ch_render($routerPath, []);
