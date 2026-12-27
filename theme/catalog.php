<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

// Bounded, site-local slots. Files are data only and are never included as PHP.
final class ChirpyCatalog
{
    private const GUARD = '<?php exit; ?>';
    private const ROOT = EMLOG_ROOT . '/content/cache/chirpy11-';

    public static function invalidate()
    {
        // Called after native edits, including saves made via the publishing API.
        if (is_dir(EMLOG_ROOT . '/content/cache')) {
            @file_put_contents(self::ROOT . 'revision.php', self::GUARD . bin2hex(random_bytes(12)), LOCK_EX);
        }
    }

    private static function revision()
    {
        clearstatcache();
        $keys = [DB_PREFIX, BLOG_URL, ch_option('cache_epoch'), @file_get_contents(self::ROOT . 'revision.php')];
        // Also observe core rebuilds. Never use the truncated native tag list as data.
        foreach (['tags','sort','sta'] as $name) {
            $file = EMLOG_ROOT . '/content/cache/' . $name . '.php';
            $keys[] = [@filemtime($file), @filesize($file)];
        }
        return hash('sha256', serialize($keys));
    }

    public static function remember($key, $compute)
    {
        $minutes = (int)ch_option('cache_ttl');
        $ttl = 60 * (in_array($minutes, [5,30,120], true) ? $minutes : 30);
        $slot = $key === 'tags' ? 'tags' : 'related-' . substr(hash('sha256', $key), 0, 2);
        $path = self::ROOT . $slot . '.php';
        if (is_link($path) || !is_writable(dirname($path))) return $compute();
        $file = @fopen($path, 'c+b');
        if (!$file) return $compute();
        try {
            // One builder per slot. Waiting requests re-read after taking the lock.
            if (!@flock($file, LOCK_EX)) return $compute();
            $now = time();
            $rev = self::revision();
            // Passing the 8 MiB cap as a read length would preallocate that
            // amount even for a three-ID recommendation.
            $size = fstat($file)['size'] ?? 0;
            $raw = $size > 0 && $size <= 8388608 ? stream_get_contents($file) : '';
            $data = strpos($raw, self::GUARD) === 0 ? json_decode(substr($raw, strlen(self::GUARD)), true) : null;
            if (($data['key'] ?? null) === $key && ($data['revision'] ?? null) === $rev &&
                ($data['until'] ?? 0) > $now && ($data['created'] ?? 0) + $ttl > $now && is_array($data['rows'] ?? null)) {
                return $data['rows'];
            }
            $db = Database::getInstance();
            $upcoming = $db->once_fetch_array('SELECT MIN(date) AS publication FROM ' . DB_PREFIX .
                "blog WHERE type='blog' AND hide='n' AND checked='y' AND date>$now");
            $until = min($now + $ttl, (int)($upcoming['publication'] ?? PHP_INT_MAX));
            $rows = $compute();
            if ($until <= time() || self::revision() !== $rev) return $rows;
            $json = json_encode(['key'=>$key,'created'=>$now,'until'=>$until,'revision'=>$rev,'rows'=>$rows],
                JSON_HEX_TAG | JSON_UNESCAPED_UNICODE);
            if ($json !== false && strlen($json) < 8388500 && rewind($file) && @ftruncate($file, 0)) {
                @fwrite($file, self::GUARD . $json);
                @fflush($file);
            }
            return $rows;
        } finally {
            fclose($file);
        }
    }
}
