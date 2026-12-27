<?php
// Exercise native EMLOG callbacks only in the disposable settings database.
if (PHP_SAPI !== 'cli' || !getenv('AUDIT_READ') || !getenv('AUDIT_PORT') ||
    !preg_match('~^http://127\.0\.0\.1:[0-9]+$~D', $argv[1] ?? '')) exit(1);
define('EMLOG_ROOT', getcwd());
require 'config.php';
if (DB_NAME !== 'chirpy_test' || DB_PREFIX !== 'audit_' || DB_HOST !== '127.0.0.1:'.getenv('AUDIT_PORT')) exit(1);
require 'constants.php';
require 'include/lib/common.php';
require 'include/lib/emlang.php';
spl_autoload_register('emAutoload');
const ROLE = 'admin';
const ISLOGIN = true;
define('BLOG_URL', $argv[1].(isset($argv[2]) ? '/blog/' : '/'));
define('TEMPLATE_PATH', EMLOG_ROOT.'/content/templates/default/');
chdir('admin');
$theme = 'chirpy-emlog';
$templates = new Template_Model();
$nav = new Navi_Model();
$store = Storage::getInstance('chirpy_menu');
function menuCheck($ok, $message) {
    if (!$ok) throw new RuntimeException($message);
}
function registeredIds() {
    global $store;
    return json_decode((string)$store->getValue('entries'), true);
}
if (!isset($argv[2])) {
    $initial = $nav->getNavis();
    menuCheck(array_keys(registeredIds() ?: []) === ['categories'], 'Manual upgrade did not register only missing categories');
    $templates->upCallback($theme);
    $templates->initCallback($theme);
    menuCheck($initial === $nav->getNavis(), 'Reactivation changed nested tags or hidden archives');
    $templates->rmCallback($theme);
    $rows = $nav->getNavis();
    menuCheck(count($rows) === 7 && $rows[4]['pid'] === 3 && $rows[6]['hide'] === 'y', 'Unowned rows lost');
    $nav->updateNavi(['url'=>'/?uc=archives'],6);
    $nav->addNavi('旧分类', BLOG_URL.'?uc=categories', 7, 0, 'n');
    $legacy = $nav->getNavis();
    $templates->initCallback($theme);
    menuCheck(registeredIds() === [], 'Legacy entries claimed');
    $templates->rmCallback($theme);
    menuCheck($legacy === $nav->getNavis(), 'Legacy entries removed');
    $nav->deleteNavi(4);
    $nav->deleteNavi(6);
    echo "Manual upgrade, hidden and nested links, legacy aliases and ownership passed.\n";
    exit;
}
$before = $nav->getNavis();
$templates->initCallback($theme);
$ids = registeredIds();
menuCheck(array_keys($ids) === ['categories','tags','archives'], 'Subdirectory registration');
$rows = $nav->getNavis();
foreach ($ids as $route=>$id) {
    menuCheck($rows[$id]['url'] === '/blog/?chirpy='.$route && $rows[$id]['taxis']>7, 'Subdirectory or order');
}
$nav->updateNavi(['pid'=>3,'taxis'=>2,'naviname'=>'自定义','hide'=>'y'], $ids['tags']);
$nav->updateNavi(['url'=>'https://example.org/blog/?chirpy=archives'], $ids['archives']);
$nav->addNavi('手工保留', '/blog/?chirpy=categories', 12, $ids['categories'], 'n');
$manual = (int) Database::getInstance()->insert_id();
$modified = $nav->getNavis();
$templates->upCallback($theme);
$new = registeredIds();
menuCheck($new['archives'] !== $ids['archives'] && $nav->getNavis()[$ids['tags']] === $modified[$ids['tags']], 'Upgrade reset navigation');
$templates->rmCallback($theme);
$templates->rmCallback($theme);
$after = $nav->getNavis();
menuCheck($store->getValue('entries') === false && count($after) === count($before)+2, 'Cleanup or repeat delete');
menuCheck($after[$manual]['pid'] === 0 && $after[$ids['archives']] === $modified[$ids['archives']], 'Manual links or changed destinations removed');
menuCheck(!array_intersect($new,array_keys($after)), 'Owned rows left behind');
echo "Native subdirectory callbacks, rename, reparent, changed URLs and repeat deletion passed.\n";
