<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

function ch_e($value)
{
    return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8', false);
}

function ch_option($name)
{
    if (function_exists('_g')) {
        $value = _g('ch_'.$name);
        // tpl_options prefixes BLOG_URL even for root-relative image paths.
        if (is_string($value) && in_array($name,['default_cover','share_image','favicon','touch_icon'],true)
            && strpos($value,BLOG_URL.'/')===0) $value=substr($value,strlen(BLOG_URL));
        return is_scalar($value) ? (string)$value : '';
    }
    static $defaults;
    if ($defaults===null) {
        require View::getView('options');
        $defaults = $options;
    }
    return $defaults['ch_'.$name]['default'] ?? '';
}

// Only an administrator-configured HTTPS directory can override the public
// mirror. Keep it out of protected pages and reject URL credentials and queries.
function ch_mirror($url, $commit='')
{
    $url=trim($url);
    if ($commit!=='' && preg_match('/^[a-f0-9]{40}$/D',$commit) && substr_count($url,'{commit}')===1
        && preg_match('~^https://[^/]+/.*\{commit\}~i',$url)) $url=str_replace('{commit}',$commit,$url);
    $part=$commit!=='' ? '[\w.@-]+' : '[\w.-]+';
    if (strlen($url)>256 || !preg_match('~^https://(?:[a-z0-9-]+\.)+[a-z0-9-]+(?::[0-9]{1,5})?(?:/'.$part.')*/?$~iD',$url)
        || strpos($url,'..')!==false || preg_match('~/\.(?:/|$)~',$url) || !filter_var($url,FILTER_VALIDATE_URL)) return '';
    return rtrim($url,'/').'/';
}

// 'cdn' is the 1.15 automatic choice. An explicit 'public' ignores a saved full host.
function ch_sources($commit)
{
    $mode=ch_option('assets');
    $host=trim(ch_option('static_host'));
    $public=trim(ch_option('mirror'));
    if ((defined('CHIRPY_LOCAL_ASSETS') && CHIRPY_LOCAL_ASSETS) || $mode==='local'
        || ch_option('privacy')==='1' || ch_option('csp')==='2') return ['local','',''];
    if ($mode==='hosted' || ($mode!=='public' && $host!=='')) {
        $host=ch_mirror($host);
        return [$host ? 'hosted' : 'invalid','',$host];
    }
    $base=ch_mirror($public,$commit);
    return [$public!=='' && !$base ? 'invalid' : 'public',$base,''];
}

function ch_text($html, $limit = 200)
{
    // Separate blocks without adding spaces around inline emphasis or links.
    $html = preg_replace('~<(script|style)\b[^>]*>.*?</\1\s*>~is', ' ', (string)$html);
    $html = preg_replace('~</?(?:p|br|hr|h[1-6]|div|li|pre|blockquote|td|th|dt|dd|section|article)\b[^>]*>~i', ' ', $html);
    $text = html_entity_decode(strip_tags($html), ENT_QUOTES, 'UTF-8');
    $text = trim(preg_replace('/\s+/u', ' ', $text));
    return mb_strlen($text, 'UTF-8') > $limit ? mb_substr($text, 0, $limit - 3, 'UTF-8') . '...' : $text;
}

// Plain text for article descriptions and cards. Prefer prose to standalone
// code, tables and display math. Keep inline examples and literal brackets.
function ch_preview_text($html, $limit = 200)
{
    $fallback = '';
    $html = preg_replace('~<(script|style|iframe|audio|video|svg)\b[^>]*>.*?</\1\s*>~is', ' ', $html);
    $html = preg_replace_callback(
        '~<code\b[^>]*>.*?</code>(*SKIP)(*F)|<(pre|table)\b[^>]*>.*?</\1>|<img\b[^>]*>|\$\$.*?\$\$~is',
        static function ($m) use (&$fallback) {
            if ($fallback !== '' || strpos($m[0], 'language-mermaid') !== false) return ' ';
            if (stripos($m[0], '<img') === 0) {
                if (preg_match('~\salt=(["\x27])(.*?)\1~is', $m[0], $alt)) $fallback = $alt[2];
            } else {
                $fallback = $m[0];
            }
            return ' ';
        }, $html
    ) ?? $html;
    // Keep shortcode-like literals in code, never replay article hooks on a list.
    $html = preg_replace('~<code\b[^>]*>.*?</code>(*SKIP)(*F)|\[/?[a-z][\w-]*(?:[ =][^\]\r\n]*)?\]~is', '', $html);
    $text = ch_text($html, PHP_INT_MAX);
    if ($text === '') $text = ch_text($fallback, PHP_INT_MAX);
    if (mb_strlen($text, 'UTF-8') <= $limit) return $text;
    $prefix = mb_substr($text, 0, $limit - 3, 'UTF-8');
    if (preg_match('/[a-z0-9]/i', mb_substr($text, $limit - 3, 1, 'UTF-8'))) {
        $prefix = preg_replace('/\s+[a-z0-9]{1,16}$/i', '', $prefix);
    }
    return rtrim($prefix, " \t\n\r,.;:") . '...';
}

function ch_summary($row, &$renderedBody = null)
{
    $renderedBody = null;
    // getLogsForHome keeps the raw body even when EMLOG masks the excerpt.
    if ((string)($row['password'] ?? '') !== '') return '此文章受密码保护。';
    $source = $row['excerpt_raw'] ?? $row['excerpt'] ?? '';
    $useBody = trim($source) === '';
    if ($useBody) $source = $row['content_raw'] ?? $row['content'] ?? '';
    if ($source === '') return '';

    require_once View::getView('markdown');
    $html = (new \Chirpy\Markdown\Renderer())->text($source);
    if ($useBody) $renderedBody = $html;
    return ch_preview_text($html);
}

function ch_categories($sorts, $sid)
{
    $result = [];
    while (isset($sorts[$sid]) && !isset($result[$sid])) {
        $sort = $sorts[$sid];
        $result[$sid] = ['url'=>Url::sort($sid), 'title'=>$sort['sortname'], 'sid'=>(int)$sid, 'count'=>(int)$sort['lognum']];
        $sid = (int)$sort['pid'];
    }
    return array_values(array_reverse($result, true));
}

function ch_groups($sorts)
{
    $groups = [];
    foreach ($sorts as $sid => $sort) {
        if ($sort['pid']) continue;
        $group = ch_categories($sorts, $sid)[0];
        $group['children'] = [];
        foreach ($sort['children'] ?? [] as $sub) {
            if (!isset($sorts[$sub])) continue;
            $path = ch_categories($sorts, $sub);
            $child = end($path);
            $group['children'][] = $child;
            $group['count'] += $child['count'];
        }
        $groups[] = $group;
    }
    return $groups;
}

function ch_entry($row)
{
    if (!$row) return null;
    return ['url'=>Url::log((int)$row['gid']), 'title'=>$row['title'], 'date'=>(int)($row['date'] ?? 0)];
}

function ch_cards($logs, $sorts, $withSummary = true, $covers = false)
{
    $cards = [];
    // The first _g call can initialise every tpl_options page selector.
    // Public results don't depend on the policy for protected tags.
    $hideProtected = null;
    foreach ($logs as $row) {
        $protected = (string)($row['password'] ?? '')!=='';
        if ($protected && $hideProtected===null) $hideProtected = ch_option('private_tags')==='1';
        $rendered = null;
        $summary = $withSummary ? ch_summary($row, $rendered) : '';
        [$image, $caption, $attrs] = $covers ? ch_cover($row, $rendered) : ['', '', ''];
        $cards[] = [
            'url'=>$row['log_url'], 'title'=>$row['log_title'], 'image'=>$image,
            'image_attrs'=>$attrs, 'alt'=>$caption !== '' ? $caption : $row['log_title'],
            'date'=>(int)$row['date'], 'pin'=>($row['top'] ?? '') === 'y',
            'summary'=>$summary, 'protected'=>$protected,
            'categories'=>ch_categories($sorts, $row['sortid'] ?? -1),
            'gid'=>(int)$row['gid'], 'tagIds'=>$hideProtected && $protected ? [] : ch_tag_ids($row['tags'] ?? '')
        ];
    }
    if ($covers && $cards && ch_option('card_thumbs')==='1') {
        require_once View::getView('attachments');
        (new \Chirpy\Markdown\Attachments(false,false,true))->covers($cards);
    }
    return $cards;
}

function ch_tag_ids($csv)
{
    $ids = [];
    foreach (explode(',', (string)$csv) as $value) {
        $value = trim($value);
        if (preg_match('/^[0-9]+$/D', $value) && (int)$value > 0) $ids[(int)$value] = (int)$value;
    }
    return $ids;
}

function ch_tag_catalog($cards = null, $articleId = 0)
{
    // EMLOG saves blog.tags for the article and uses tag.gid for the tag route.
    // Count a post once, and only when both sides still point to each other.
    $db = Database::getInstance();
    // Index each published row once. Retain only the current article's links
    // or the requested search page, not two full copies of every relationship.
    $used = [];
    if ($cards === null) {
        $privacy = ch_option('private_tags')==='1' ? " AND LENGTH(COALESCE(password,''))=0" : '';
        $query = $db->query('SELECT gid,tags FROM ' . DB_PREFIX . "blog WHERE type='blog' AND hide='n' AND checked='y' AND date<=" . time() . " AND tags<>''" . $privacy);
        while ($row = $db->fetch_array($query)) {
            $csv = $row['tags'];
            if (!preg_match('/^[1-9][0-9]*(?:,[1-9][0-9]*)*$/D', $csv)) {
                $csv = implode(',', ch_tag_ids($csv));
            }
            $used[(int)$row['gid']] = ',' . $csv . ',';
        }
    } else {
        // Live search already has the visible rows. Only fetch their tags.
        foreach ($cards as $card) {
            foreach ($card['tagIds'] as $tid) $used[$tid][$card['gid']] = true;
        }
    }
    if (!$used) return [];
    $sql = 'SELECT tid,tagname,gid FROM ' . DB_PREFIX . "tag WHERE gid<>''";
    if ($cards !== null) $sql .= ' AND tid IN (' . implode(',', array_keys($used)) . ')';
    $query = $db->query($sql);
    $tags = [];
    while ($row = $db->fetch_array($query)) {
        $tid = (int)$row['tid'];
        if (trim($row['tagname']) === '') continue;
        $posts = [];
        if ($cards !== null) {
            if (!isset($used[$tid])) continue;
            $posts = array_intersect_key(ch_tag_ids($row['gid']), $used[$tid]);
            $count = count($posts);
        } else {
            $count = 0;
            $needle = ',' . $tid . ',';
            $seen = [];
            foreach (explode(',', $row['gid']) as $value) {
                $value = trim($value);
                if (isset($used[$value])) $gid = (int)$value;
                elseif (preg_match('/^0+[1-9][0-9]*$/D', $value)) $gid = (int)$value;
                else continue;
                if (isset($seen[$gid]) || !isset($used[$gid]) || strpos($used[$gid], $needle) === false) continue;
                $seen[$gid] = true;
                ++$count;
                if ($articleId === $gid) $posts[$gid] = $gid;
            }
        }
        if ($count) $tags[$tid] = ['name'=>$row['tagname'], 'posts'=>$posts, 'count'=>$count];
    }
    return $tags;
}

function ch_post_tag_names($catalog, $gid, $ids)
{
    $names = [];
    foreach ($ids as $tid) {
        if (isset($catalog[$tid]['posts'][$gid])) $names[$tid] = $catalog[$tid]['name'];
    }
    return $names;
}

function ch_tag($name, $count = 0)
{
    // Match EMLOG's escaped display fields. The route needs the literal DB name.
    return ['title'=>htmlspecialchars($name, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'),
        'count'=>$count, 'url'=>Url::tag(rawurlencode($name))];
}

function ch_tag_links($catalog, $popular = false)
{
    usort($catalog, static function ($a, $b) use ($popular) {
        $order = $popular ? $b['count'] <=> $a['count'] : 0;
        return $order ?: strnatcasecmp($a['name'], $b['name']);
    });
    if ($popular) $catalog = array_slice($catalog, 0, 10);
    return array_map(static function ($tag) {
        return ch_tag($tag['name'], $tag['count']);
    }, $catalog);
}

function ch_related_filter($id)
{
    $public = "type='blog' AND hide='n' AND checked='y' AND date<=" . time() . ' AND gid<>' . (int)$id;
    if (ch_option('private_tags')==='1') $public .= " AND LENGTH(COALESCE(password,''))=0";
    return $public;
}

function ch_related_ids($id, $sorts, $tagIds, $cacheable=true)
{
    $score = [];
    foreach ($tagIds as $tid) $score[] = '(FIND_IN_SET(' . (int)$tid . ",COALESCE(tags,''))>0)*2";
    foreach ($sorts as $cat) $score[] = '(sortid=' . (int)$cat['sid'] . ')';
    if (!$score) return [];
    $sum = implode('+', $score);
    $db = Database::getInstance();
    $table = DB_PREFIX . 'blog';
    $public = ch_related_filter($id);
    // Rank narrow rows with the original score and date ordering. Do not run
    // the core Markdown renderer or load custom fields for recommendation cards.
    $rank = static function () use ($db, $table, $public, $sum) {
        $query = $db->query("SELECT gid,($sum) AS relevance FROM $table WHERE $public HAVING relevance>0 ORDER BY relevance DESC,date DESC LIMIT 3");
        $ids = [];
        while ($row = $db->fetch_array($query)) $ids[] = (int)$row['gid'];
        return $ids;
    };
    if ($cacheable && ch_option('related_cache') === '1') {
        require_once View::getView('catalog');
        $ids = ChirpyCatalog::remember('post-' . (int)$id . '-' . hash('sha256', $sum), $rank);
    } else {
        $ids = $rank();
    }
    return $ids;
}

function ch_related($id, $sorts, $tagIds, $cacheable=true)
{
    $ids = ch_related_ids($id, $sorts, $tagIds, $cacheable);
    if (!$ids) return [];
    $db = Database::getInstance();
    $table = DB_PREFIX . 'blog';
    $public = ch_related_filter($id);
    $in = implode(',', array_map('intval', array_slice($ids, 0, 3)));
    $query = $db->query("SELECT gid,title,date,sortid,tags,top,(LENGTH(password)>0) AS protected,
        IF(LENGTH(password)>0,'',excerpt) AS excerpt,
        IF(LENGTH(password)>0,'',content) AS content
        FROM $table WHERE $public AND gid IN ($in) ORDER BY FIELD(gid,$in)");
    $rows = [];
    while ($row = $db->fetch_array($query)) {
        $row['password'] = $row['protected'] ? '*' : '';
        $row['log_title'] = htmlspecialchars(trim($row['title']), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $row['log_url'] = Url::log((int)$row['gid']);
        $rows[] = $row;
    }
    return ch_cards($rows, []);
}

function ch_archive($window = null)
{
    $db = Database::getInstance();
    $query = $db->query('SELECT gid,title,date FROM ' . DB_PREFIX . "blog WHERE type='blog' AND hide='n' AND checked='y' AND date<=" . time() .
        ($window['condition'] ?? '') . ' ORDER BY date DESC, gid DESC' . ($window['limit'] ?? ''));
    // One row of lookahead closes the last year's list without a second query.
    $row = $db->fetch_array($query);
    while ($row) {
        $entry = ch_entry($row);
        $row = $db->fetch_array($query);
        $entry['last'] = !$row;
        yield $entry;
    }
}

function ch_numbers($current, $pages)
{
    $center = max(2, min($current, $pages - 1));
    $numbers = [];
    $last = 0;
    foreach ([1,$center - 1,$center,$center + 1,$pages] as $n) {
        if ($n <= $last || $n > $pages) continue;
        if ($n > $last + 1) $numbers[] = 0;
        $numbers[] = $n;
        $last = $n;
    }
    return $numbers;
}

function ch_search($posts)
{
    if (!headers_sent()) header('Cache-Control: private, no-store');
    $catalog = ch_tag_catalog($posts);
    $results = [];
    foreach ($posts as $row) {
        $results[] = [
            'title'=>html_entity_decode($row['title'], ENT_QUOTES, 'UTF-8'), 'url'=>$row['url'], 'content'=>$row['summary'],
            'categories'=>html_entity_decode(implode(', ', array_column($row['categories'], 'title')), ENT_QUOTES, 'UTF-8'),
            'tags'=>implode(', ', ch_post_tag_names($catalog, $row['gid'], $row['tagIds']))
        ];
    }
    Output::ok($results);
}

// Only the build manifest supplies filenames, never a user-provided fence label.
function ch_prism_packs($body)
{
    if (stripos($body, '<pre') === false) return [];
    $packs = ['prism'=>true];
    if (preg_match_all('~<(?:pre|code)\b[^>]*\bclass=["\'][^"\']*\blanguage-([\w+#-]+)~i', $body, $matches)) {
        $map = json_decode(file_get_contents(View::getView('views/prism', '.json')), true);
        foreach ($matches[1] as $name) {
            $id = strtolower($name);
            if (isset($map[$id])) $packs[$map[$id]] = true;
        }
    }
    return array_keys($packs);
}

// The controller may authorize a draft, a scheduled entry or a previously
// unlocked post without adding a preview parameter. Check the source entry
// before remapping a static homepage to a Chirpy index.
function ch_public_front($kind, $data)
{
    if (!in_array($kind, ['home','post','page','categories','tags','archives'], true)
        || ($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET' || Input::getStrVar('preview') !== ''
        || (string)($data['password'] ?? '') !== '') return false;
    if (!isset($data['logData']) && $kind !== 'post' && $kind !== 'page') return true;
    $entry = $data['logData'] ?? $data;
    $published = (int)($entry['timestamp'] ?? $entry['date'] ?? 0);
    return ($entry['hide'] ?? '') === 'n' && ($entry['checked'] ?? '') === 'y'
        && $published > 0 && $published <= time() && isset($entry['password']) && $entry['password'] === '';
}

// List and article entry points defer their hook until its position in the layout.
function ch_render($kind, $data, ?Closure $contentHook = null)
{
    $cache = Cache::getInstance();
    $sorts = $cache->readCache('sort') ?: [];
    if ($kind === 'home' && isset($data['keyword']) && Input::getIntVar('chirpy_results') === 1) {
        ch_search(ch_cards($data['logs'] ?? [], $sorts));
        return;
    }
    $config = json_decode(file_get_contents(View::getView('views/config', '.json')), true);
    require_once View::getView('navigation');
    require_once View::getView('reading');
    require_once View::getView('content');
    $privacy=ch_option('privacy')==='1';
    $csp=ch_option('csp');
    if (!headers_sent()) {
        if ($privacy) header('Referrer-Policy: no-referrer');
        if (in_array($csp,['1','2'],true)) {
            $policy="base-uri 'self'; object-src 'none'; script-src 'self'; worker-src 'self'; frame-ancestors 'self'";
            header('Content-Security-Policy'.($csp==='1'?'-Report-Only':'').': '.$policy,false);
        }
    }
    $users = $cache->readCache('user') ?: [];
    $profileTitle = trim(ch_option('title'));
    $profileSubtitle = trim(ch_option('subtitle'));
    $name = $profileTitle !== '' ? $profileTitle : Option::get('blogname');
    $tagline = $profileSubtitle !== '' ? $profileSubtitle : Option::get('bloginfo');
    $owner = ch_option('owner') ?: ($users[1]['name'] ?? $name);
    $avatar = ch_option('avatar') ?: ($users[1]['avatar'] ?? '');
    if ($avatar && !preg_match('~^(?:https?://|/)~i', $avatar)) $avatar = BLOG_URL . ltrim($avatar, './');
    if ($privacy && !ch_local_resource($avatar)) $avatar='';
    $defaultAvatar = !$avatar;
    if ($defaultAvatar) $avatar = TEMPLATE_URL . 'assets/img/favicons/web-app-manifest-192x192.png';
    $showViews = ch_option('views') === '1';
    $ccBy = ch_option('cc') === '1';
    $custom = ch_option('cc') === 'custom';
    $noticeText = $custom ? trim(ch_option('notice')) : '';
    $noticeFooter = $custom ? trim(ch_option('notice_footer')) : '';
    $noticeUrl = $custom ? trim(ch_option('notice_url')) : '';
    if (!preg_match('~^https://~i',$noticeUrl) || !filter_var($noticeUrl,FILTER_VALIDATE_URL)
        || parse_url($noticeUrl,PHP_URL_USER)!==null || strpos($noticeUrl,'\\')!==false) $noticeUrl='';
    $since = trim(ch_option('since'));
    $years = (preg_match('/^[1-9]\d{3}$/D', $since) && $since < date('Y') ? $since . '–' : '') . date('Y');
    $tracking = ch_option('updates') === '1';
    if ($tracking) require_once View::getView('updates');
    $about = (int)ch_option('about');
    if ($about && !Database::getInstance()->once_fetch_array("SELECT gid FROM ".DB_PREFIX."blog WHERE gid=$about AND type='page' AND hide='n'")) $about=0;
    $logid = (int)($data['logid'] ?? 0);
    $current = max(1, (int)($data['page'] ?? 1));
    $total = (int)($data['lognum'] ?? count($data['logs'] ?? []));
    $pages = max(1, (int)($data['total_pages'] ?? 1));
    $numbers = ch_numbers($current, $pages);
    $base = $data['pageurl'] ?? '';
    if ($kind === 'home' && isset($data['keyword'])) {
        // Search_Controller omits the optional category filter from pageurl.
        $sid = (int)($data['sid'] ?? 0);
        $base = BLOG_URL . '?keyword=' . rawurlencode(html_entity_decode($data['keyword'], ENT_QUOTES, 'UTF-8'))
            . ($sid > 0 ? '&sid=' . $sid : '') . '&page=';
    } elseif (isset($data['tag_detail'], $data['tag'])) {
        $base = Url::tag(rawurlencode(stripslashes($data['tag'])), 'page');
    }
    $pageLink = static function ($n) use ($base, $pages) {
        if ($n < 1 || $n > $pages) return '#';
        if ($n === 1 && $base === BLOG_URL . 'page/') return BLOG_URL;
        if ($n === 1) return preg_replace('~(?:[?&]page=|/page/)$~', '', $base) ?: BLOG_URL;
        return $base . $n;
    };

    $publicContent = ch_public_front($kind, $data);
    $route = Input::getStrVar('chirpy');
    if (($kind === 'home' || ($kind === 'page' && $logid === (int)Option::get('home_page_id')))
        && in_array($route, ['categories','tags','archives','about'], true)) {
        $kind = $route;
    }
    $view = $kind;
    $section = '';
    $listIcon = '';
    $isAbout = $kind === 'page' && $about && $about === $logid;
    $title = $config['labels'][$kind] ?? ($data['log_title'] ?? $name);
    $body = '';
    $lastYear = '';
    $isArticle = in_array($kind, ['post','page'], true);
    $githubAlerts = false;
    $image = $kind === 'page' ? ch_link_url($data['log_cover'] ?? '', true) : '';
    $caption = $imageAttrs = '';
    $progress = $resume = false;
    if ($kind === 'post') {
        $raw = $data['logData'] ?? [];
        [$image, $caption, $imageAttrs] = ch_cover($raw + $data, $data['log_content'] ?? null);
        if ($image && (string)($raw['password'] ?? '')==='' && (string)($data['password'] ?? '')==='' && ch_option('header_thumbs')==='1') {
            require_once View::getView('attachments');
            $header=[['image'=>$image,'image_attrs'=>$imageAttrs]];
            (new \Chirpy\Markdown\Attachments(false,false,true))->covers($header,false);
            $imageAttrs=$header[0]['image_attrs'];
        }
        $progress = ch_option('progress') === '1';
        $resume = ch_option('resume') === '1' && (string)($raw['password'] ?? '') === '' && (string)($data['password'] ?? '') === ''
            && ($raw['hide'] ?? 'n') === 'n' && ($raw['checked'] ?? 'y') === 'y' && (int)$data['date'] <= time();
    }
    $description = $isArticle ? ch_preview_text($data['excerpt'] ?? '', 300) : '';
    $metaDescription = $data['site_description'] ?? $tagline;
    $keywords = $data['site_key'] ?? '';
    $logData = $isArticle ? ($data['logData'] ?? []) : [];
    $cachedTags = ch_option('tag_cache') === '1';
    if ($cachedTags) {
        require_once View::getView('catalog');
        $catalog = ChirpyCatalog::remember('tags', static function () { return ch_tag_catalog(); });
    } else {
        $catalog = ch_tag_catalog(null, $kind === 'post' ? (int)$logid : 0);
    }
    $trending = ch_tag_links($catalog, true);
    if ($kind === 'home') {
        if (isset($data['sortName'])) {
            $view = 'category';
            $title = $data['sortName'];
        } elseif (isset($data['tag_detail'])) {
            $view = 'tag';
            $title = $data['tag_detail']['tagname'] ?? stripslashes($data['tag']);
        } elseif (isset($data['keyword'])) {
            $section = '搜索结果';
            $listIcon = 'fas fa-search';
            $title = '搜索「' . $data['keyword'] . '」';
        } elseif (isset($data['record'])) {
            $section = '归档';
            $listIcon = 'far fa-calendar';
            $record = (string)$data['record'];
            $title = preg_match('/^(\d{4})(\d\d)(\d\d)?$/D', $record, $parts)
                ? $parts[1] . ' 年 ' . (int)$parts[2] . ' 月' . (isset($parts[3]) ? ' ' . (int)$parts[3] . ' 日' : '')
                : $record;
        } elseif (isset($data['author_name'])) {
            $section = '作者';
            $listIcon = 'far fa-user';
            $title = $data['author_name'];
        }
        // The upstream category and tag lists display only titles and dates.
        $posts = ch_cards($data['logs'] ?? [], $sorts, $view === 'home', $view === 'home');
    } elseif ($kind === 'categories') {
        $groups = ch_groups($sorts);
    } elseif ($kind === 'tags') {
        $allTags = ch_tag_links($catalog);
        $tagFilter = $allTags && ch_option('tag_filter') === '1';
    } elseif ($kind === 'archives') {
        $window = null;
        $mode = ch_option('archive_mode');
        if (in_array($mode, ['year','batch'], true)) {
            require_once View::getView('timeline');
            $window = ch_timeline($mode, $logid);
        }
        $archive = ch_archive($window);
        // valid() starts the generator. An empty one is already closed and
        // cannot be traversed a second time by the Liquid foreach binding.
        if (!$archive->valid()) $archive = [];
    } elseif ($kind === 'about') {
        $view = 'page';
        $intro = trim(ch_option('intro')) ?: ($users[1]['des_orig'] ?? '');
        $body = '<p>' . nl2br(ch_e($intro ?: ($tagline ?: $name))) . '</p>';
    } elseif ($kind === 'missing') {
        $view = 'page';
        $title = $config['notFound'];
        ob_start();
        require View::getView('views/missing');
        $body = ob_get_clean() . '<p><a href="' . ch_e(BLOG_URL) . '">返回首页</a></p>';
    } elseif ($kind === 'password') {
        $view = 'page';
        $title = '请输入文章访问密码';
        ob_start();
        require View::getView('password');
        $body = ob_get_clean();
    } elseif ($isArticle) {
        $body = $data['log_content'] ?? '';
        $date = (int)$data['date'];
        $modified = (int)($data['last_modified_at'] ?? 0);
        if ($tracking && $kind === 'post') $modified = ChirpyUpdates::modified($logid, $date, $modified);
        $views = (int)($data['views'] ?? 0);
        $author = (int)$data['author'];
        $authorName = $users[$author]['name'] ?? $owner;
        $authorUrl = Url::author($author);
        $githubAlerts = strpos($body, '<div class="markdown-alert markdown-alert-') !== false
            && ch_option('github_alerts') === '1';
        // Exclude the generated labels from the reading time.
        $prose = $githubAlerts ? preg_replace('~<p class="markdown-alert-title">.*?</p>~s', '', $body) : $body;
        $words = preg_match_all('/[\p{Han}\p{Hiragana}\p{Katakana}]|[\p{Latin}\p{N}_]+/u', strip_tags($prose ?? $body));
        unset($prose);
        $minutes = max(1, (int)floor($words / 180));
        if ($kind === 'post') {
            $categories = ch_categories($sorts, $data['sortid'] ?? -1);
            $protected = (string)($logData['password'] ?? '')!=='' || (string)($data['password'] ?? '')!=='';
            $private = ch_option('private_tags')==='1' && $protected;
            $tagIds = $private ? [] : ch_tag_ids($logData['tags'] ?? $data['tags'] ?? '');
            // Only the controller-authorized preview gets its unpublished tags.
            if ($cachedTags || (ISLOGIN && (($logData['hide'] ?? '') === 'y' || ($logData['checked'] ?? '') === 'n' || $date > time()))) {
                $previewTags = ch_tag_catalog([['gid'=>$logid, 'tagIds'=>$tagIds]]);
            }
            $names = ch_post_tag_names($previewTags ?? $catalog, $logid, $tagIds);
            $tags = array_map('ch_tag', $names);
            $cacheable = !ISLOGIN && !$protected && ($logData['hide'] ?? '')==='n'
                && ($logData['checked'] ?? '')==='y' && $date<=time() && Input::getStrVar('preview')==='';
            $related = $private ? [] : ch_related($logid, $categories, $tagIds, $cacheable);
            $previous = ch_entry($data['neighborLog']['nextLog'] ?? null);
            $next = ch_entry($data['neighborLog']['prevLog'] ?? null);
            $shareUrl = rawurlencode(Url::log($logid));
            $shareTitle = rawurlencode(html_entity_decode($title . ' - ' . $name, ENT_QUOTES, 'UTF-8'));
        }
    }
    $documentTitle = $kind === 'home' || $isArticle ? ($data['site_title'] ?? $title) : $title . ' | ' . $name;
    if ($section !== '') $documentTitle = $title . ' | ' . $name;
    $empty = ($kind === 'home' && !$posts) || ($kind === 'tags' && !$allTags)
        || ($kind === 'categories' && !$groups) || ($kind === 'archives' && !$archive);
    if ($empty) $pages = 1;
    $steady=$kind==='post' && ch_option('steady')==='1';
    if ($isArticle) {
        $body=ch_article_html($body,empty($protected) && empty($data['password']) ? ch_option('image_ratio') : '0',
            $privacy || ch_option('click_media')==='1');
    }
    $toc = $kind === 'post' ? ch_toc_depth($body, $data['fields'] ?? []) : 0;
    $mermaid = $isArticle && strpos($body, 'language-mermaid') !== false;
    $zoom = $mermaid && ch_option('diagram_zoom') === '1';
    $playback = $isArticle && ch_option('playback') === '1' && preg_match('~<(?:audio|video)\b[^>]*\scontrols\b~i', $body);
    $codeBody = $mermaid ? preg_replace('~<pre\b[^>]*>\s*<code class="language-mermaid">.*?</code>\s*</pre>~is', '', $body) : $body;
    $prismPacks = $isArticle ? ch_prism_packs($codeBody ?? $body) : [];
    $math = false;
    if ($isArticle && strpbrk($body, '$\\') !== false) {
        $prose = preg_replace('~<(pre|code|script|style)\b[^>]*>.*?</\1>~is', '', $body) ?? $body;
        $math = strpos($prose, '$$') !== false || preg_match('/(?<!\\\\)\$[^$\r\n]+\$/u', $prose)
            || strpos($prose, '\\(') !== false || strpos($prose, '\\[') !== false;
    }
    $clickDiagrams = $mermaid && ch_option('click_diagrams') === '1';
    $clickMath = $math && ch_option('click_math') === '1';
    $lazyDiagrams = $clickDiagrams || ($mermaid && ch_option('lazy_diagrams') === '1');
    // An installable page can still contain session-specific HTML. Keep
    // anonymous-only delivery and downloads separate from PWA eligibility.
    $pwa = $publicContent ? ch_option('pwa') : '';
    $anonymousPage = $publicContent && !ISLOGIN;
    if (!$anonymousPage && !headers_sent()) {
        header('Cache-Control: private, no-store');
        header('Referrer-Policy: no-referrer');
    }
    if (!in_array($pwa, ['1','offline'], true)) $pwa = '';
    $cdn = $anonymousPage && !(defined('CHIRPY_LOCAL_ASSETS') && CHIRPY_LOCAL_ASSETS)
        && ch_option('assets')!=='local';
    [$source,$mirror,$staticHost]=$cdn ? ch_sources($config['assetsCommit']) : ['local','',''];
    $cdn=in_array($source,['public','hosted'],true);
    $diagramLoader = $lazyDiagrams || ($cdn && $mermaid);
    $rememberCdn=$cdn && ch_option('cdn_memory')==='1';
    $fontMode=ch_option('font_mode');
    if (!in_array($fontMode,['smart','minimal'],true)) $fontMode='original';
    $lowCpu=$isArticle && ch_option('low_cpu')==='1';
    $lazyMath = $clickMath || ($math && ch_option('lazy_math') === '1');
    $retryImages=ch_option('image_retry')==='1';
    if ($staticHost) $cdn=false; // Use the local dependency list for full hosting.
    $favicon=ch_link_url(ch_option('favicon'),true);
    $touchIcon=ch_link_url(ch_option('touch_icon'),true);
    if ($privacy) {
        if (!ch_local_resource($favicon)) $favicon='';
        if (!ch_local_resource($touchIcon)) $touchIcon='';
    }
    $shareImage='';
    if ($kind!=='password' && empty($protected) && (string)($logData['password'] ?? '')==='' && (string)($data['password'] ?? '')==='') {
        $shareImage=$image ?: ch_link_url(ch_option('share_image'),true);
        if ($privacy && !ch_local_resource($shareImage)) $shareImage='';
        if (strpos($shareImage,'/')===0) {
            $origin=parse_url(BLOG_URL);
            if (isset($origin['scheme'],$origin['host'])) $shareImage=$origin['scheme'].'://'.$origin['host'].(isset($origin['port'])?':'.$origin['port']:'').$shareImage;
        }
    }
    $tabs = $config['tabs'];
    foreach ($tabs as &$tab) {
        $key = $tab['key'];
        $customAbout = $key === 'about' && $about;
        $tab['url'] = $customAbout ? Url::log($about) : BLOG_URL . '?chirpy=' . $key;
        $tab['active'] = $key === $kind || ($key === 'about' && $isAbout)
            || ($key === 'archives' && $section === '归档');
    }
    unset($tab);
    [$contacts, $qr] = ch_contacts($config['contact']);
    $navigation = [];
    if (ch_option('navigation') === '1') {
        $currentUrl = BLOG_URL . ltrim(Dispatcher::setPath(), '/');
        $navigation = ch_navigation($cache->readCache('navi') ?: [], $sorts, $currentUrl, $kind,
            $view === 'category' ? (int)($data['sortid'] ?? 0) : 0, $logid);
    }
    $emSidebar = ch_option('sidebar') === '1';
    $widgetHtml = '';
    if ($emSidebar) {
        require_once View::getView('widgets');
        $widgetHtml = ch_widgets($catalog, $sorts, $users, $avatar, $data['record'] ?? '');
    } else {
        $recent = $tracking ? ChirpyUpdates::recent()
            : array_map('ch_entry', array_slice($cache->readCache('newlog') ?: [], 0, 5));
    }
    unset($catalog);
    $hasImages = ($kind === 'post' && $image !== '') || stripos($body, '<img') !== false
        || strpos($body, 'popup') !== false || strpos($widgetHtml, 'popup') !== false;
    $hasMedia = $hasImages || stripos($body, '<iframe') !== false || stripos($widgetHtml, '<img') !== false;
    $mode=$hasImages ? ch_option('viewer') : 'off';
    $lightbox=$mode==='legacy';
    $gallery=!$lightbox && $mode!=='off';
    $viewer=$gallery || $zoom;
    if ($viewer) {
        $limit=ch_option('viewer_max');
        $viewLimit=in_array($limit,['4','8','12','16'],true) ? $limit : '8';
        $viewCaption=$gallery && ch_option('viewer_caption')!=='0';
        $viewDownload=$anonymousPage && ch_option('viewer_download')==='1';
    }
    if (!$hasMedia && !empty($posts)) {
        foreach ($posts as $card) {
            if (!empty($card['image'])) { $hasMedia = true; break; }
        }
    }
    $clipboard = $prismPacks || strpos($body, 'code-header') !== false || strpos($widgetHtml, 'code-header') !== false;
    $extraIcons=$navigation || $widgetHtml!=='' || strpos($body,'fa-')!==false;
    require View::getView('views/' . $view);
}
