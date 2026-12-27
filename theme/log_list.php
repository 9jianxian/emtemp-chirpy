<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }
ch_render('home', get_defined_vars(), static function () {
    doAction('index_loglist_top');
});
