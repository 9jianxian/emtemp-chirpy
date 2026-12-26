<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

function ch_link_url($raw, $local = false)
{
    $url = trim(html_entity_decode((string)$raw, ENT_QUOTES, 'UTF-8'));
    if ($url === '' || preg_match('~[\x00-\x1f\x7f\\\\]~', $url)) return '';
    if (preg_match('~^https?://~i', $url)) return parse_url($url, PHP_URL_HOST) ? $url : '';
    if (!$local || strpos($url, '//') === 0 || preg_match('~^[^/?#]*:~', $url)) return '';
    if ($url[0] === '/' || $url[0] === '#') return $url;
    return BLOG_URL . preg_replace('~^\./~', '', $url);
}

function ch_icon($icon, $fallback)
{
    $icon = trim($icon);
    return preg_match('/^(?:fas|far|fab|fa-solid|fa-regular|fa-brands) fa-[a-z0-9-]+$/D', $icon) ? $icon : $fallback;
}

function ch_contacts($entries)
{
    $contacts = [];
    foreach ($entries as $entry) {
        $type = $entry['type'];
        $value = ch_option($type);
        if ($type === 'rss' && $value !== '0') $entry['url'] = BLOG_URL . 'rss.php';
        elseif ($type === 'email' && filter_var($value, FILTER_VALIDATE_EMAIL)) $entry['url'] = 'mailto:' . $value;
        elseif (in_array($type, ['github','twitter'], true) && $value) $entry['url'] = 'https://' . $type . '.com/' . rawurlencode($value);
        else continue;
        $contacts[] = $entry;
    }
    foreach (['gitee'=>'fas fa-code-branch','gitlab'=>'fab fa-gitlab','bilibili'=>'fab fa-bilibili',
        'zhihu'=>'fab fa-zhihu','weibo'=>'fab fa-weibo','telegram'=>'fab fa-telegram','discord'=>'fab fa-discord'] as $type=>$icon) {
        $url = ch_link_url(ch_option($type));
        if ($url !== '') $contacts[] = compact('type','icon','url');
    }
    foreach (preg_split('/\R/u', ch_option('links')) as $line) {
        [$type, $url, $icon] = array_pad(array_map('trim', explode('|', $line, 3)), 3, '');
        $url = ch_link_url($url);
        if ($type === '' || $url === '') continue;
        $icon = ch_icon($icon, 'fas fa-link');
        $contacts[] = compact('type','icon','url');
    }
    $qr = ch_link_url(ch_option('wechat'), true);
    if ($qr !== '') $contacts[] = ['type'=>'微信二维码','icon'=>'fab fa-weixin','url'=>$qr,'qr'=>true];
    return [$contacts, $qr];
}

// Normalize only pagination. Never consider an external URL active by path alone.
function ch_nav_match($url)
{
    $parts = parse_url($url);
    if (!$parts || isset($parts['fragment'])) return null;
    if (!isset($parts['host']) && strpos($url, '/') === 0) {
        $parts['host'] = parse_url(BLOG_URL, PHP_URL_HOST);
        $parts['port'] = parse_url(BLOG_URL, PHP_URL_PORT);
    }
    $path = preg_replace('~/page/[0-9]+/?$~', '', $parts['path'] ?? '');
    parse_str($parts['query'] ?? '', $params);
    unset($params['page'], $params['comment-page']);
    ksort($params);
    return [strtolower($parts['host'] ?? ''), $parts['port'] ?? null, rtrim($path, '/'), $params];
}

function ch_navigation($rows, $sorts, $currentUrl, $kind, $sorted, $logid)
{
    $current = ch_nav_match($currentUrl);
    $icons = [];
    foreach (preg_split('/\R/u', ch_option('icons')) as $line) {
        $pair = explode('|', $line, 2);
        if (count($pair) === 2) $icons[trim($pair[0])] = trim($pair[1]);
    }
    $make = static function ($row) use ($icons, $current, $kind, $sorted, $logid) {
        if (($row['hide'] ?? 'n') !== 'n') return null;
        $type = (int)($row['type'] ?? 0);
        $ref = (int)($row['typeId'] ?? 0);
        $title = trim($row['naviname'] ?? '');
        $url = ch_link_url($row['url'] ?? '', true);
        if ($type === Navi_Model::navitype_home) $url = BLOG_URL;
        if ($type === Navi_Model::navitype_admin) {
            $url = BLOG_URL . 'admin/';
            if (ISLOGIN) $title = User::haveEditPermission() ? '管理后台' : '用户中心';
        }
        if ($title === '' || $url === '') return null;
        $label = html_entity_decode($title, ENT_QUOTES, 'UTF-8');
        $default = [Navi_Model::navitype_home=>'fas fa-home',Navi_Model::navitype_admin=>'fas fa-user',
            Navi_Model::navitype_sort=>'far fa-folder-open',Navi_Model::navitype_page=>'far fa-file-lines',
            Navi_Model::navitype_t=>'fas fa-comment'][$type] ?? 'fas fa-link';
        $guess = ['首页'=>'fas fa-home','分类'=>'fas fa-stream','标签'=>'fas fa-tags','归档'=>'fas fa-archive',
            '关于'=>'fas fa-info-circle','友链'=>'fas fa-link','搜索'=>'fas fa-search'][$label] ?? $default;
        $icon = ch_icon($icons[$label] ?? '', $guess);
        $active = ($current && ch_nav_match($url) === $current)
            || ($ref && $type === Navi_Model::navitype_sort && $sorted === $ref)
            || ($ref && $type === Navi_Model::navitype_page && $kind === 'page' && $logid === $ref);
        $blank = ($row['newtab'] ?? 'n') === 'y';
        return compact('url','title','active','icon','blank');
    };
    $items = [];
    foreach ($rows as $row) {
        if (!empty($row['pid']) || !($item = $make($row))) continue;
        $children = [];
        foreach ($row['children'] ?? [] as $child) {
            $sid = (int)$child['sid'];
            if (!isset($sorts[$sid])) continue;
            $link = $make(['naviname'=>$sorts[$sid]['sortname'],'url'=>Url::sort($sid),
                'type'=>Navi_Model::navitype_sort,'typeId'=>$sid,'newtab'=>$row['newtab'] ?? 'n']);
            if ($link) $children[] = $link;
        }
        foreach ($row['childnavi'] ?? [] as $child) {
            if ($link = $make($child)) $children[] = $link;
        }
        $item['children'] = $children;
        $item['expanded'] = $item['active'] || in_array(true, array_column($children, 'active'), true);
        $items[] = $item;
    }
    return $items;
}
