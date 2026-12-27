<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

// Data files are never included. The signed envelope binds the slot and site.
// The directory must be private to the PHP account, including on Windows.
final class ChirpyCatalog
{
    public const KINDS = ['tags'=>'全站标签','related'=>'相关文章'];
    private const LIMIT = ['tags'=>8388608,'related'=>1024];
    private const GUARD = '<?php exit; ?>';
    private static $events = [];

    private static function option($name)
    {
        return function_exists('ch_option') ? ch_option($name) : (function_exists('_g') ? (string)_g('ch_'.$name) : '');
    }

    public static function enabled($kind)
    {
        $names = ['tags'=>'tag','related'=>'related'];
        return isset($names[$kind]) && self::option($names[$kind].'_cache') === '1';
    }

    public static function slots($kind)
    {
        if ($kind !== 'related') return 1;
        $count = filter_var(self::option('related_slots'), FILTER_VALIDATE_INT);
        return $count>=64 && $count<=1024 && $count%2===0 ? $count : 256;
    }

    public static function minutes()
    {
        $value = filter_var(self::option('cache_ttl'), FILTER_VALIDATE_INT);
        return $value>=1 && $value<=1440 ? $value : 30;
    }

    private static function secret($purpose)
    {
        return hash_hmac('sha256', serialize(['chirpy12',$purpose,EMLOG_ROOT,DB_NAME,DB_PREFIX]), AUTH_KEY, true);
    }

    private static function safe($file)
    {
        clearstatcache(true, $file);
        if (is_link($file)) return false;
        if (!file_exists($file)) return true;
        $stat = @lstat($file);
        return $stat && is_file($file) && $stat['nlink'] === 1
            && (DIRECTORY_SEPARATOR === '\\' || ($stat['mode'] & 0077) === 0);
    }

    private static function directory($create)
    {
        if (!defined('AUTH_KEY') || !is_string(AUTH_KEY) || strlen(AUTH_KEY)<16 || !defined('DB_NAME')) return null;
        if (defined('CHIRPY_CACHE_DIR') && !is_string(CHIRPY_CACHE_DIR)) return null;
        $base = defined('CHIRPY_CACHE_DIR') ? rtrim(CHIRPY_CACHE_DIR, '/\\') : EMLOG_ROOT . '/content/cache';
        if ($base==='' || strpos($base,"\0")!==false) return null;
        $real = realpath($base);
        if (!$real || !is_dir($base) || !is_writable($base) || is_link($base)
            || str_replace('\\','/',$real) !== str_replace('\\','/',$base)
            || (DIRECTORY_SEPARATOR !== '\\' && (@fileperms($base) & 0002))) return null;
        $dir = $real . '/chirpy12-' . substr(hash('sha256', serialize([EMLOG_ROOT,DB_NAME,DB_PREFIX])),0,20);
        if ($create && !is_dir($dir)) @mkdir($dir,0700);
        clearstatcache(true);
        if (!is_dir($dir) || is_link($dir) || !is_writable($dir) ||
            str_replace('\\','/',(string)realpath($dir)) !== str_replace('\\','/',$dir)
            || (DIRECTORY_SEPARATOR !== '\\' && (@fileperms($dir) & 0077))) return null;
        if ($create) {
            foreach (['.htaccess'=>"Require all denied\n",'web.config'=>'<configuration><system.webServer><security><authorization><clear/><add accessType="Deny" users="*"/></authorization></security></system.webServer></configuration>'] as $name=>$body) {
                $file = "$dir/$name";
                if (!self::safe($file)) return null;
                if (file_exists($file)) continue;
                $gate = self::lock("$dir/gate.lock",LOCK_EX);
                if (!$gate) return null;
                try {
                    if (!file_exists($file) && !self::write($file,$body)) return null;
                } finally { fclose($gate); }
            }
        }
        return $dir;
    }

    private static function lock($path, $mode, $ms=800)
    {
        if (!self::safe($path)) return null;
        $new = !file_exists($path);
        $file = @fopen($path, 'c+b');
        if (!$file) return null;
        if ($new && DIRECTORY_SEPARATOR!=='\\' && !@chmod($path,0600)) {
            fclose($file);
            return null;
        }
        $end = hrtime(true) + $ms * 1000000;
        do {
            if (@flock($file,$mode | LOCK_NB)) return $file;
            if (!$ms) break;
            usleep(10000);
        } while (hrtime(true)<$end);
        fclose($file);
        return null;
    }

    // Callers serialize replacement of a given name. Never truncate live data.
    private static function write($path,$body)
    {
        $tmp = $path . '.tmp.php';
        if (!self::safe($path) || !self::safe($tmp)) return false;
        if (file_exists($tmp) && !@unlink($tmp)) return false;
        $file = @fopen($tmp,'xb');
        if (!$file) return false;
        $ok = (DIRECTORY_SEPARATOR === '\\' || @chmod($tmp,0600))
            && @fwrite($file,$body) === strlen($body) && @fflush($file);
        $ok = fclose($file) && $ok && self::safe($path) && @rename($tmp,$path);
        if (!$ok) @unlink($tmp);
        return $ok;
    }

    private static function pack($name,$data)
    {
        $json = json_encode($data,JSON_HEX_TAG | JSON_UNESCAPED_UNICODE);
        if ($json === false) return '';
        return self::GUARD . hash_hmac('sha256',$name."\n".$json,self::secret('sign')) . $json;
    }

    private static function read($dir,$name,$max=4096)
    {
        $file = "$dir/$name.php";
        if (!self::safe($file) || !is_file($file) || @filesize($file)>$max) return null;
        $raw = @file_get_contents($file);
        if (!$raw || strpos($raw,self::GUARD)!==0) return null;
        $offset = strlen(self::GUARD);
        $json = substr($raw,$offset+64);
        if (!hash_equals(hash_hmac('sha256',$name."\n".$json,self::secret('sign')),substr($raw,$offset,64))) return null;
        $data = json_decode($json,true,8);
        return is_array($data) ? $data : null;
    }

    private static function revision($dir,$kind)
    {
        if (self::pending($dir)) return null;
        $generation = self::read($dir,'revision');
        if (!$generation) return null;
        $keys = [$generation['all'] ?? '', $generation[$kind] ?? '', self::option('cache_epoch'),
            self::option('private_tags'),date_default_timezone_get(),self::slots($kind)];
        foreach (['tags','sort','sta'] as $name) {
            $file = EMLOG_ROOT . '/content/cache/' . $name . '.php';
            $keys[] = [@filemtime($file),@filesize($file)];
        }
        return hash('sha256',serialize($keys));
    }

    // A writer that started before a purge must never republish its old result.
    private static function rotate($dir,$kind)
    {
        $epochs = self::read($dir,'revision') ?: ['all'=>bin2hex(random_bytes(16))];
        $epochs[$kind] = bin2hex(random_bytes(16));
        $path = "$dir/revision.php";
        if (self::write($path,self::pack('revision',$epochs))) return true;
        if (self::safe($path)) @unlink($path);
        return false;
    }

    private static function pending($dir)
    {
        $path = "$dir/pending.lock";
        clearstatcache(true,$path);
        return is_link($path) || file_exists($path);
    }

    // If an administrator is inspecting the directory during a save, leave a
    // bounded, empty marker. No reader may trust the old generation meanwhile.
    private static function deferRotation($dir)
    {
        $path = "$dir/pending.lock";
        $handle = @fopen($path,'xb');
        if (!$handle) return;
        if (DIRECTORY_SEPARATOR!=='\\') @chmod($path,0600);
        fclose($handle);
    }

    private static function recover($dir)
    {
        $gate = self::lock("$dir/gate.lock",LOCK_EX);
        if (!$gate) return false;
        try {
            $dirty = self::pending($dir);
            if (!$dirty && self::read($dir,'revision')) return true;
            $path = "$dir/pending.lock";
            if ($dirty && (!self::safe($path) || !@unlink($path))) return false;
            if (self::rotate($dir,'all')) return true;
            self::deferRotation($dir);
            return false;
        } finally { fclose($gate); }
    }

    public static function invalidate()
    {
        $dir = self::directory(false);
        if (!$dir) return false;
        $gate = self::lock("$dir/gate.lock",LOCK_EX);
        if ($gate) {
            try { if (self::rotate($dir,'all')) return true; }
            finally { fclose($gate); }
        }
        self::deferRotation($dir);
        return false;
    }

    // Administrator initiated. Do not touch a real slot or rotate its revision.
    public static function diagnose()
    {
        if (!defined('AUTH_KEY') || !is_string(AUTH_KEY) || strlen(AUTH_KEY)<16) return 'key';
        $dir = self::directory(true);
        if (!$dir) return 'directory';
        $gate = self::lock("$dir/gate.lock",LOCK_EX,150);
        if (!$gate) return 'lock';
        try {
            $name = 'probe-'.bin2hex(random_bytes(8));
            $path = "$dir/$name.php";
            $data = ['probe'=>true];
            if (!self::write($path,self::pack($name,$data))) return 'write';
            $ok = self::read($dir,$name)===$data;
            if (!self::safe($path) || !@unlink($path)) return 'cleanup';
            if (!$ok) return 'read';
            return self::pending($dir) ? 'pending' : 'ok';
        } finally { fclose($gate); }
    }

    private static function valid($kind,$rows)
    {
        if (!is_array($rows)) return false;
        if ($kind === 'related') {
            if (count($rows)>3 || array_values($rows)!==$rows) return false;
            foreach ($rows as $id) if (!is_int($id) || $id<1) return false;
        } elseif ($kind === 'tags') {
            foreach ($rows as $id=>$tag) {
                if (!is_int($id) || $id<1 || !is_array($tag) || count($tag)!==3 || !is_string($tag['name'] ?? null)
                    || ($tag['posts'] ?? null)!==[] || !is_int($tag['count'] ?? null) || $tag['count']<1) return false;
            }
        }
        return true;
    }

    private static function entry($dir,$name,$kind,$rev)
    {
        $data = self::read($dir,$name,self::LIMIT[$kind]);
        $ttl = self::minutes();
        $now = time();
        if (!$rev || ($data['revision'] ?? null)!==$rev || !is_string($data['key'] ?? null)
            || !is_int($data['until'] ?? null) || !is_int($data['created'] ?? null)
            || $data['until']<=$now || $data['created']>$now
            || $data['created']+60*$ttl<=$now) return null;
        $rows = $data['rows'] ?? null;
        if (!self::valid($kind,$rows)) return null;
        $data['until'] = min($data['until'],$data['created']+60*$ttl);
        return $data;
    }

    public static function events() { return self::$events; }

    // Request-local diagnostics. No identifiers, access logs or counters on disk.
    private static function record($kind,$result)
    {
        self::$events[$kind] = $result;
    }

    private static function lookup($dir,$kind,$names,$digest,&$rev,&$slot)
    {
        $gate = self::lock("$dir/gate.lock",LOCK_SH);
        if (!$gate) return null;
        try {
            $rev = self::revision($dir,$kind);
            if (!$rev) return null;
            $oldest = PHP_INT_MAX;
            foreach ($names as $name) {
                $data = self::entry($dir,$name,$kind,$rev);
                if ($data && $data['key']===$digest) {
                    $file = "$dir/$name.php";
                    if (count($names)>1 && @filemtime($file)<time()-60 && self::safe($file)) @touch($file);
                    return $data['rows'];
                }
                $age = $data ? (int)@filemtime("$dir/$name.php") : 0;
                if ($age<$oldest) { $oldest=$age; $slot=$name; }
            }
            return null;
        } finally { fclose($gate); }
    }

    public static function remember($key,$compute)
    {
        $kind = strpos($key,'post-')===0 ? 'related' : $key;
        if (!isset(self::KINDS[$kind]) || !self::enabled($kind)) return $compute();
        $dir = self::directory(true);
        $fallback = static function () use ($kind,$compute) {
            self::record($kind,'bypass');
            return $compute();
        };
        if (!$dir) return $fallback();
        if ((self::pending($dir) || !self::read($dir,'revision')) && !self::recover($dir)) return $fallback();
        // Two choices per bucket retain a frequently read article on collisions.
        $digest = hash('sha256',$key);
        $slots = self::slots($kind);
        $bucket = $slots===1 ? 0 : hexdec(substr($digest,0,6)) % ($slots/2);
        $names = [$kind.'-'.($bucket*2)];
        if ($slots>1) $names[] = $kind.'-'.($bucket*2+1);
        $hit = self::lookup($dir,$kind,$names,$digest,$rev,$slot);
        if ($hit!==null) { self::record($kind,'hit'); return $hit; }
        if (!$rev) return $fallback();
        $builder = self::lock("$dir/build-$kind-".($bucket%64).'.lock',LOCK_EX,1500);
        if (!$builder) return $fallback();
        try {
            $rev = $slot = null;
            $hit = self::lookup($dir,$kind,$names,$digest,$rev,$slot);
            if ($hit!==null) { self::record($kind,'hit'); return $hit; }
            if (!$rev || !$slot) return $fallback();
            $now = time();
            $until = $now + 60*self::minutes();
            $row = Database::getInstance()->once_fetch_array('SELECT MIN(date) AS publication FROM ' . DB_PREFIX .
                "blog WHERE type='blog' AND hide='n' AND checked='y' AND date>$now");
            $until = min($until,(int)($row['publication'] ?? PHP_INT_MAX));
            $value = $compute();
            if ($kind==='related' && !$value) $until = min($until,$now+60);
            $stored = self::publish($dir,$kind,$slot,$digest,$rev,$now,$until,$value);
            self::record($kind,$stored?'build':'bypass');
            return $value;
        } finally { fclose($builder); }
    }

    private static function publish($dir,$kind,$slot,$digest,$rev,$now,$until,$rows)
    {
        if (!self::valid($kind,$rows)) return false;
        $body = self::pack($slot,['revision'=>$rev,'key'=>$digest,'created'=>$now,'until'=>$until,'rows'=>$rows]);
        if (!$body || strlen($body)>self::LIMIT[$kind]) return false;
        $gate = self::lock("$dir/gate.lock",LOCK_SH);
        if (!$gate) return false;
        try {
            return self::revision($dir,$kind)===$rev && $until>time() && self::write("$dir/$slot.php",$body);
        } finally { fclose($gate); }
    }

    // Only exact, bounded data names can be purged. Never unlink locks or follow links.
    public static function inspect($action='status',$type='all')
    {
        if (!in_array($action,['status','clear','expired'],true) || ($type!=='all' && !isset(self::KINDS[$type]))) return null;
        $clear = $action==='clear';
        $dir = self::directory(false);
        if (!$dir || !is_file("$dir/gate.lock") || !($gate = self::lock("$dir/gate.lock",LOCK_EX))) return null;
        try {
            if ($clear && !self::rotate($dir,$type)) return null;
            $counts = [];
            foreach (self::KINDS as $kind=>$_) {
                $revisions[$kind] = self::revision($dir,$kind);
                $counts[$kind] = ['live'=>0,'stale'=>0,'bytes'=>0,'last'=>0,'until'=>0];
            }
            $removed = $failed = 0;
            foreach (@scandir($dir) ?: [] as $name) {
                if (!preg_match('/^((tags|related)-([0-9]{1,4}))\.php(\.tmp\.php)?$/D',$name,$m)) continue;
                [, $slot,$kind,$n] = $m;
                if ((string)(int)$n!==$n || (int)$n>=($kind==='related'?1024:1)) continue;
                $path = "$dir/$name";
                if (!self::safe($path)) { ++$failed; continue; }
                $entry = !isset($m[4]) && (int)$n<self::slots($kind) ? self::entry($dir,$slot,$kind,$revisions[$kind]) : null;
                if (($type==='all' || $type===$kind) && ($clear || ($action==='expired' && !$entry))) {
                    if (@unlink($path)) { ++$removed; continue; }
                    ++$failed;
                }
                ++$counts[$kind][$entry?'live':'stale'];
                $counts[$kind]['bytes'] += (int)@filesize($path);
                if ($entry) {
                    $counts[$kind]['last'] = max($counts[$kind]['last'],$entry['created']);
                    $counts[$kind]['until'] = min($counts[$kind]['until'] ?: PHP_INT_MAX,$entry['until']);
                }
            }
            return compact('counts','removed','failed');
        } finally { fclose($gate); }
    }
}
