<?php
if (!defined('EMLOG_ROOT') || PHP_SAPI !== 'cli-server' || getenv('AUDIT_PWA') !== '1') exit;
foreach (['index_head','index_navi_ext','index_footer','index_loglist_top'] as $name) {
    addAction($name,static function () use ($name) { echo '<!--probe-'.$name.'-->'; });
}
addAction('log_related',static function ($article) {
    if (!is_array($article) || empty($article['logid'])) throw new RuntimeException('Missing article');
    echo '<!--probe-log_related-'.(int)$article['logid'].'-->';
});
