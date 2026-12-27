<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

// EMLOG can load these callbacks while a different template owns TEMPLATE_PATH.
final class ChirpyMenuRegistration
{
    private const PAGES = ['categories'=>'分类', 'tags'=>'标签', 'archives'=>'归档'];

    private static function target($raw)
    {
        $url = trim(html_entity_decode($raw, ENT_QUOTES, 'UTF-8'));
        if (strpos($url, '?') === 0) $url = BLOG_URL . $url;
        $parts = parse_url($url);
        $site = parse_url(BLOG_URL);
        if (!$parts || isset($parts['fragment']) || isset($parts['user']) || isset($parts['pass'])) return '';
        if (isset($parts['host']) && (strcasecmp($parts['host'], $site['host']) !== 0 ||
            ($parts['port'] ?? null) !== ($site['port'] ?? null))) return '';
        $path = preg_replace('~/index\.php$~', '/', $parts['path'] ?? '/');
        if (rtrim($path, '/') !== rtrim($site['path'] ?? '/', '/')) return '';
        if (!preg_match('/^(?:chirpy|uc)=(categories|tags|archives)$/D', $parts['query'] ?? '', $match)) return '';
        return $match[1];
    }

    public static function reconcile($remove = false, $migration = false)
    {
        if (!defined('ROLE') || ROLE !== 'admin' || !ISLOGIN) return;
        $store = Storage::getInstance('chirpy_menu');
        $key = 'entries';
        if ($migration && $store->getValue($key) !== false) return;
        $db = Database::getInstance();
        // Serialize simultaneous activation and first admin visits. Always release the lock.
        $lock = 'chirpy_menu_' . substr(hash('sha256', DB_NAME . '/' . DB_PREFIX), 0, 32);
        $row = $db->once_fetch_array("SELECT GET_LOCK('$lock', 3) AS acquired");
        if ((int)($row['acquired'] ?? 0) !== 1) throw new RuntimeException('导航正在更新，请稍后重试。');
        try {
            $value = $store->getValue($key);
            if ($migration && $value !== false) return;
            $owned = is_string($value) ? json_decode($value, true) : [];
            if (!is_array($owned)) $owned = [];
            $model = new Navi_Model();
            $found = [];
            $order = 0;
            $changed = false;
            foreach ($model->getNavis() as $item) {
                if (!$item['pid']) $order = max($order, (int)$item['taxis']);
                if ($item['type'] !== Navi_Model::navitype_custom) continue;
                $page = self::target($item['url']);
                if ($page === '') continue;
                $found[$page] = true;
                if ($remove && ($owned[$page] ?? null) === $item['id']) {
                    $model->deleteNavi((int)$item['id']);
                    $changed = true;
                }
            }
            if ($remove) {
                if ($value !== false) $store->deleteName($key);
            } else {
                $path = rtrim((string)parse_url(BLOG_URL, PHP_URL_PATH), '/') . '/';
                foreach (self::PAGES as $page=>$name) {
                    if (isset($found[$page])) continue;
                    $url = $db->escape_string($path . '?chirpy=' . $page);
                    $model->addNavi($name, $url, min(++$order, 30000), 0, 'n');
                    $owned[$page] = (int)$db->insert_id();
                    $changed = true;
                }
                if ($changed || $value === false) $store->setValue($key, json_encode($owned));
            }
            if ($changed) Cache::getInstance()->updateCache('navi');
        } finally {
            $db->once_fetch_array("SELECT RELEASE_LOCK('$lock')");
        }
    }
}

function callback_init() { ChirpyMenuRegistration::reconcile(); }
function callback_up() { ChirpyMenuRegistration::reconcile(); }
function callback_rm() { ChirpyMenuRegistration::reconcile(true); }
