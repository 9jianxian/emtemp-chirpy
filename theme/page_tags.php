<?php
/*@name 标签索引*/
if (!defined('EMLOG_ROOT')) { exit('error!'); }
ch_render('tags', ['logData'=>$logData ?? []]);
