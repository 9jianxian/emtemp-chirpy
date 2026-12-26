<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }
require_once View::getView('header');
ch_render('password', ['logid' => (int)$logid]);
