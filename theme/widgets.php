<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

// Loaded only for the opt-in EMLOG panel. Widget IDs and display order belong to EMLOG.
function ch_widgets($catalog, $sorts, $users, $avatar, $record)
{
    $order = Option::get('widgets1');
    if (!is_array($order)) $order = [];
    $titles = Option::get('widget_title');
    $custom = Option::get('custom_widget');
    $defaults = Option::getWidgetTitle();
    $cache = Cache::getInstance();
    $dates = null;
    $seen = [];
    ob_start();
    doAction('diff_side');
    foreach ($order as $key) {
        if (!is_string($key) || isset($seen[$key])) continue;
        $seen[$key] = true;
        $items = [];
        if (preg_match('/^custom_wg_\d+$/D', $key)) {
            if (!isset($custom[$key]['content']) || trim($custom[$key]['content']) === '') continue;
            $title = $custom[$key]['title'] ?? '';
            $kind = 'custom_text';
        } else {
            if (!isset($defaults[$key]) || $key === 'custom_text') continue;
            $kind = $key;
            $title = $titles[$key] ?? $defaults[$key];
            // The admin UI stores a renamed title as "original (display name)".
            if (preg_match('/^.*? \((.*)\)$/sD', $title, $match)) $title = $match[1];
        }
        switch ($kind) {
            case 'blogger':
                $uid = defined('UID') && UID && isset($users[UID]) ? (int)UID : 1;
                $profile = $users[$uid] ?? [];
                $photo = ch_widget_avatar($profile) ?: ($uid === 1 ? $avatar : TEMPLATE_URL . 'assets/img/favicons/web-app-manifest-192x192.png');
                break;
            case 'calendar':
            case 'archive':
                if ($dates === null) $dates = ch_widget_dates(in_array('calendar', $order, true));
                if ($kind === 'archive' && !$dates['months']) continue 2;
                $month = preg_match('/^\d{4}(0[1-9]|1[0-2])(\d\d)?$/D', (string)$record)
                    ? substr((string)$record, 0, 6) : date('Ym');
                break;
            case 'tag':
                if (!$catalog) continue 2;
                $items = ch_tag_links($catalog);
                break;
            case 'sort':
                $items = ch_groups($sorts);
                if (!$items) continue 2;
                break;
            case 'link':
                foreach ($cache->readCache('link') ?: [] as $link) {
                    $url = ch_widget_url($link['url']);
                    if ($url !== '') $items[] = ['url'=>$url, 'title'=>$link['link'],
                        'description'=>$link['des'] ?? '', 'icon'=>ch_widget_url($link['icon'] ?? '')];
                }
                if (!$items) continue 2;
                break;
            case 'twitter':
                $items = ch_widget_notes();
                if (!$items) continue 2;
                break;
            case 'newcomm':
                $items = ch_widget_comments($cache);
                if (!$items) continue 2;
                break;
            case 'newlog':
            case 'hotlog':
                $limit = (int)Option::get('index_' . $kind . 'num');
                if ($limit < 1) $limit = 5;
                $rows = $kind === 'newlog' ? array_slice($cache->readCache('newlog') ?: [], 0, $limit)
                    : (new Log_Model())->getHotLog($limit);
                if (!$rows) continue 2;
                $items = array_map('ch_entry', $rows);
                break;
            case 'search':
            case 'custom_text':
                break;
            default:
                continue 2;
        }
        require View::getView('side');
    }
    $html = trim(ob_get_clean());
    return $html === '' ? '' : '<div class="access ch-widgets" tabindex="0" role="region" aria-label="边栏组件">' . $html . '</div>';
}

function ch_widget_url($value)
{
    $url = trim(html_entity_decode($value, ENT_QUOTES, 'UTF-8'));
    if ($url === '' || preg_match('/[\x00-\x1f\x7f]/', $url)) return '';
    if (preg_match('~^(?:https?:)?//~i', $url)) return $url;
    if (strpos($url, ':') !== false || strpos($url, '\\') !== false) return '';
    return $url[0] === '/' ? $url : BLOG_URL . ltrim($url, './');
}

function ch_widget_avatar($user)
{
    return ch_widget_url($user['avatar'] ?? '');
}

function ch_widget_dates($calendar)
{
    // The stock record cache groups by GMT and can include future posts.
    // Use the site's day boundaries, like Record_Controller and Calendar.
    $db = Database::getInstance();
    $query = $db->query('SELECT date FROM ' . DB_PREFIX . "blog WHERE type='blog' AND hide='n' AND checked='y' AND date<=" . time() . ' ORDER BY date DESC');
    $months = $days = [];
    while ($row = $db->fetch_array($query)) {
        $day = date('Ymd', $row['date']);
        $month = substr($day, 0, 6);
        if (!isset($months[$month])) {
            $months[$month] = ['name'=>date('Y 年 n 月', $row['date']), 'url'=>Url::record($month), 'count'=>0];
        }
        $months[$month]['count']++;
        if ($calendar && !isset($days[$day])) $days[$day] = Url::record($day);
    }
    return compact('months', 'days');
}

function ch_widget_notes()
{
    $limit = (int)Option::get('index_newtwnum');
    $rows = (new Twitter_Model())->getTwitters('', 1, $limit > 0 ? $limit : 10, false);
    $items = [];
    require_once View::getView('markdown');
    foreach ($rows as $note) {
        if (($note['private'] ?? 'n') !== 'n') continue;
        $renderer = new \Chirpy\Markdown\Renderer();
        $renderer->setSafeMode(true);
        $items[] = ['uid'=>(int)$note['author'], 'date'=>$note['date'],
            'html'=>$renderer->text($note['t_raw'] ?? $note['content'] ?? '')];
    }
    return $items;
}

function ch_widget_comments($cache)
{
    if (Option::get('iscomment') === 'n') return [];
    $comments = $cache->readCache('comment') ?: [];
    if (!$comments) return [];
    // Use EMLOG's threaded page numbers and truncated text. Its cache does not
    // check whether the parent post has been hidden or password-protected.
    $ids = array_map('intval', array_column($comments, 'cid'));
    if (!$ids) return [];
    $db = Database::getInstance();
    $query = $db->query('SELECT c.cid,c.gid FROM ' . DB_PREFIX . 'comment c JOIN ' . DB_PREFIX .
        "blog b ON c.gid=b.gid WHERE c.hide='n' AND b.hide='n' AND b.checked='y' AND b.password='' AND b.date<=" .
        time() . ' AND c.cid IN (' . implode(',', $ids) . ')');
    $visible = [];
    while ($row = $db->fetch_array($query)) $visible[$row['cid']] = (int)$row['gid'];
    $items = [];
    foreach ($comments as $row) {
        $gid = (int)$row['gid'];
        $cid = (int)$row['cid'];
        if (($visible[$cid] ?? null) !== $gid) continue;
        $items[] = ['name'=>$row['name'], 'uid'=>(int)$row['uid'], 'date'=>$row['date'],
            'url'=>Url::comment($gid, (int)$row['page'], $cid), 'text'=>$row['content']];
    }
    return $items;
}
