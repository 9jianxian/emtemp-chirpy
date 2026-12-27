<?php
if (PHP_SAPI !== 'cli') exit(1);
define('EMLOG_ROOT', sys_get_temp_dir() . '/chirpy-test-' . bin2hex(random_bytes(12)));
define('DB_PREFIX', 'fixture_');
define('BLOG_URL', 'https://example.invalid/blog/');
require $argv[1] . '/catalog.php';
function ch_option($name) { return $GLOBALS[$name] ?? ''; }
class Database {
    public static function getInstance() { return new self; }
    public function once_fetch_array($sql) {
        if (strpos($sql, "hide='n' AND checked='y' AND date>") === false) throw new Exception($sql);
        return ['publication'=>$GLOBALS['future'] ?? null];
    }
}
function verify_catalog($actual, $expected) {
    if ($actual !== $expected) throw new RuntimeException(json_encode([$actual,$expected]));
}
$path = EMLOG_ROOT . '/content/cache';
$builds = 0;
$get = static function ($key='tags') use (&$builds) {
    return ChirpyCatalog::remember($key, static function () use (&$builds) { return [++$builds]; });
};
verify_catalog($get(), [1]); // Cache directory unavailable.
mkdir($path, 0700, true);
try {
    verify_catalog($get(), [2]);
    verify_catalog($get(), [2]);
    verify_catalog($get('post-7'), [3]);
    verify_catalog($get('post-7'), [3]);
    ChirpyCatalog::invalidate();
    verify_catalog($get(), [4]);
    verify_catalog($get('post-7'), [5]);
    $cache_epoch = 'next';
    verify_catalog($get(), [6]);
    $slot = $path . '/chirpy11-tags.php';
    file_put_contents($slot, 'damaged');
    verify_catalog($get(), [7]);
    $future = time()+2;
    ChirpyCatalog::invalidate();
    verify_catalog($get(), [8]);
    $guard = '<?php exit; ?>';
    $raw = file_get_contents($slot);
    verify_catalog(substr($raw,0,strlen($guard)), $guard);
    $data = json_decode(substr($raw, strlen($guard)), true);
    verify_catalog($data['until'], $future);
    $data['until'] = time();
    file_put_contents($slot, $guard . json_encode($data));
    unset($future);
    verify_catalog($get(), [9]);
    $cache_ttl = '5';
    $data = json_decode(substr(file_get_contents($slot),strlen($guard)),true);
    $data['created'] -= 301;
    file_put_contents($slot, $guard . json_encode($data));
    verify_catalog($get(), [10]);
    // A concurrent publication during rebuild must not store the stale result.
    ChirpyCatalog::invalidate();
    ChirpyCatalog::remember('tags', static function () { ChirpyCatalog::invalidate(); return [-1]; });
    verify_catalog($get(), [11]);
    verify_catalog($get(), [11]);
    echo "Cache isolation, corruption, publication deadline, invalidation and fallback passed.\n";
} finally {
    foreach (glob($path . '/chirpy11-*.php') as $file) unlink($file);
    rmdir($path);
    rmdir(dirname($path));
    rmdir(EMLOG_ROOT);
}
