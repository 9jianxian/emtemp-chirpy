<?php
/*@name 分类索引*/
if (!defined('EMLOG_ROOT')) { exit('error!'); }
ch_render('categories', ['logData'=>$logData ?? []]);
