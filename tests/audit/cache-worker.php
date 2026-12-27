<?php
// One temporary site, multiple PHP processes. No production paths or credentials.
if (PHP_SAPI!=='cli' || !preg_match('/^worker-[a-zA-Z0-9]+$/D',$argv[1] ?? '')) exit(1);
define('EMLOG_ROOT',realpath(__DIR__.'/../../.work/'.$argv[1]));
if (!EMLOG_ROOT || !is_file(EMLOG_ROOT.'/test-site')) exit(1);
define('DB_NAME','schema');
define('DB_PREFIX',($argv[2] ?? '')==='tenant'?'second_':'first_');
if ($argv[2]!=='nokey') define('AUTH_KEY',getenv('CHIRPY_FIXTURE_KEY'));
if ($argv[2]==='external') define('CHIRPY_CACHE_DIR',realpath(EMLOG_ROOT.'/separate'));
if ($argv[2]==='junction') define('CHIRPY_CACHE_DIR',EMLOG_ROOT.'/linked');
function ch_option($key) { return $key==='tag_cache' ? '1':''; }
class Database {
    public static function getInstance() { return new self; }
    public function once_fetch_array($sql) { return ['publication'=>isset($GLOBALS['deadline'])?$GLOBALS['deadline']:null]; }
}
require __DIR__.'/../../dist/chirpy-emlog/catalog.php';
if ($argv[2]==='expire') $deadline=time()+2;
if ($argv[2]==='clear') {
    echo (int)!!ChirpyCatalog::inspect('clear');
    exit;
}
$rows=ChirpyCatalog::remember('tags',static function () use ($argv) {
    if ($argv[2]==='stop' || $argv[2]==='blocked') {
        touch(EMLOG_ROOT.'/started');
        $until=microtime(true)+12;
        while (!is_file(EMLOG_ROOT.'/resume') && microtime(true)<$until) usleep(10000);
    }
    return [1=>['name'=>$argv[2],'count'=>1,'posts'=>[]]];
});
echo $rows[1]['name'];
