<?php
/*@name 文章归档*/
if (!defined('EMLOG_ROOT')) { exit('error!'); }
ch_render('archives', ['logid'=>(int)($logid ?? 0), 'logData'=>$logData ?? []]);
