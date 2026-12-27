<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }
ch_render('post', get_defined_vars(), static function () use ($logData) {
    doAction('log_related', $logData);
});
