<?php
// CLI-only EMLOG controller fixture. No server-side routing or real site credentials.
if (PHP_SAPI !== 'cli') exit;
define('EMLOG_ROOT', getenv('CHIRPY_MEDIA_FIXTURE') ?: __DIR__);
define('TEMPLATE_PATH', $argv[1] . '/');
define('BLOG_URL', '/blog/');
define('TEMPLATE_URL', BLOG_URL . 'content/templates/chirpy-emlog/');
define('DB_PREFIX', 'test_');
date_default_timezone_set('Asia/Shanghai');
error_reporting(E_ALL);
set_error_handler(static function ($level, $message, $file, $line) {
    throw new ErrorException($message, 0, $level, $file, $line);
});
parse_str($argv[2] ?? '', $query);
if (!isset($query['delivery'])) define('CHIRPY_LOCAL_ASSETS',true);
$layoutCase = isset($query['layoutCase']) ? json_decode(file_get_contents(__DIR__.'/layout.json'),true) : [];
define('ISLOGIN', isset($query['preview']) || isset($query['signedIn']));
class User {
    public static function haveEditPermission() { return ISLOGIN && isset($GLOBALS['query']['editor']); }
}
class Input {
    public static function getStrVar($key) { return $GLOBALS['query'][$key] ?? ''; }
    public static function getIntVar($key) { return (int)self::getStrVar($key); }
    public static function postIntVar($key) { return (int)self::getStrVar($key); }
}
class Dispatcher {
    public static function setPath() {
        $params = array_intersect_key($GLOBALS['query'],array_flip(['page','chirpy','sort','tag','post','record','keyword','author']));
        return $params ? '/?' . http_build_query($params) : '/';
    }
}
class Navi_Model {
    const navitype_home=1, navitype_t=2, navitype_admin=3, navitype_sort=4, navitype_page=5;
}
class View {
    public static $markdownLoads = 0;
    public static function getView($name, $ext = '.php') {
        if ($name === 'markdown') self::$markdownLoads++;
        return TEMPLATE_PATH . $name . $ext;
    }
}
class Option {
    public static function getWidgetTitle() {
        return ['blogger'=>'个人资料','calendar'=>'日历','tag'=>'标签','twitter'=>'微语','sort'=>'分类',
            'archive'=>'存档','newcomm'=>'最新评论','newlog'=>'最新文章','hotlog'=>'热门文章','link'=>'链接',
            'search'=>'搜索','custom_text'=>'自定义组件'];
    }
    public static function get($key) {
        if ($key === 'footer_info' && isset($GLOBALS['query']['footerPlan'])) {
            return <<<'HTML'
<a href="https://beian.miit.gov.cn/" target="_blank">桂ICP备12345678号-1</a>
<span> | </span>
<img src="/blog/samples/icon.svg" alt="备案图标" height="15">
<a href="https://beian.mps.gov.cn/" rel="noreferrer" target="_blank">桂公网安备40000000000036</a>
HTML;
        }
        if ($key === 'footer_info' && isset($GLOBALS['query']['footerIcons'])) {
            return <<<'HTML'
<a href="/blog/">备案信息</a> <span> | </span>
<img src="/blog/samples/icon.svg" alt="备案图标" height='5px' width=auto/>
<a href="/blog/"><img src="/blog/samples/portrait.svg" height="28" alt="竖图"></a>
<img src="/blog/samples/icon.svg" width="22" height="14" alt="指定宽高">
<img src="/blog/samples/icon.svg" height="5" style="height: 12px" alt="自定义样式">
<img src="/blog/samples/landscape.svg" width="40" alt="仅宽度">
<img src="/blog/samples/icon.svg" alt="自然尺寸">
HTML;
        }
        $discussion = Input::getStrVar('discussion');
        if ($key === 'login_comment') return $discussion === 'login' ? 'y' : 'n';
        if ($key === 'ischkcomment') return $discussion === 'thread' ? 'y' : 'n';
        if ($key === 'iscomment') return $discussion === 'off' ? 'n' : 'y';
        if ($key === 'widgets1') {
            $mode = Input::getStrVar('widgets');
            if (!$mode || isset($GLOBALS['query']['chirpy_results'])) throw new Exception('Unexpected panel read');
            if ($mode === 'empty') return [];
            if ($mode === 'short') return ['search','newlog','custom_wg_2'];
            if ($mode === 'plugins') return ['reader_books','search','reader_hidden','reader_notes','reader_books',
                'READER_BOOKS','removed','reader_books::test','custom_wg_invalid','custom_text','newlog'];
            if ($mode === 'missing') return ['reader_notes','gone','too_many','silent',null,[]];
            if ($mode === 'broken') return ['broken','buffered','newlog'];
            if ($mode === 'untitled') return ['plain','untitled','no_title','search'];
            if ($mode === 'hook') return [];
            return ['newlog','tag','calendar','blogger','sort','archive','newcomm','hotlog','link','twitter','search',
                'custom_wg_2','custom_wg_5','custom_wg_9','unknown','link'];
        }
        if ($key === 'widget_title') return ['newlog'=>'最新文章 (最近更新)','tag'=>'标签 (热门标签)','link'=>'链接 (友人 & 站点)','twitter'=>'微语 (<动态>)',
            'reader_books'=>'我的书单 (阅读 & 设计)','reader_notes'=>'读书笔记','reader_disabled'=>'未启用',
            'plain'=>'原名 (A & <B> "C")','untitled'=>'原名 ()'];
        if ($key === 'custom_widget') return [
            'custom_wg_2'=>['title'=>'站点公告','content'=>'<strong>欢迎阅读</strong>'],
            'custom_wg_5'=>['title'=>'','content'=>'<a href="/blog/">回到首页</a>']
        ];
        if ($key === 'index_newlognum' || $key === 'index_hotlognum' || $key === 'index_newtwnum') return '2';
        return ['blogname'=>'Chirpy', 'bloginfo'=>'记录技术与生活', 'login_comment'=>'n'][$key] ?? '';
    }
}
class Url {
    public static function log($id) { return BLOG_URL . '?post=' . $id; }
    public static function sort($id) { return BLOG_URL . '?sort=' . $id; }
    public static function tag($name,$page = null) {
        if (isset($GLOBALS['query']['rewrite'])) return BLOG_URL.'tag/'.$name.($page ? '/page/' : '');
        return BLOG_URL . '?tag=' . $name . ($page ? '&page=' : '');
    }
    public static function author($id) { return BLOG_URL . '?author=' . $id; }
    public static function record($date) { return BLOG_URL . '?record=' . $date; }
    public static function comment($gid,$page,$cid) { return self::log($gid) . '&comment-page=' . $page . '#' . $cid; }
}
function _g($key) {
    $q = $GLOBALS['query'];
    if (isset($q['no_settings'])) throw new RuntimeException('Unnecessary template settings access');
    if ($key==='ch_assets' && isset($q['local'])) return 'local';
    if ($key==='ch_assets' && isset($q['source'])) return $q['source'];
    if (isset($q['custom'])) {
        if ($key==='ch_cc') return 'custom';
        if (in_array($key,['ch_notice','ch_notice_url','ch_notice_footer'],true)) return $q[substr($key,3)] ?? '';
    }
    if ($key==='ch_mirror') return $q['mirror'] ?? '';
    if ($key==='ch_static_host') return $q['hosted'] ?? '';
    if ($key==='ch_pwa') return $q['pwa'] ?? '0';
    if ($key==='ch_github_alerts') return $q['github_alerts'] ?? '';
    if (in_array($key,['ch_viewer','ch_viewer_caption','ch_viewer_download','ch_viewer_max'],true)) return $q[substr($key,3)] ?? '';
    if (in_array($key,['ch_steady','ch_click_media','ch_safe_content','ch_privacy','ch_pwa_ios','ch_pwa_follow'],true))
        return isset($q[substr($key,3)])?'1':'0';
    if ($key==='ch_image_ratio' || $key==='ch_csp') return $q[substr($key,3)] ?? '0';
    if (in_array($key,['ch_header_thumbs','ch_image_retry','ch_click_diagrams','ch_click_math'],true)) return isset($q[substr($key,3)])?'1':'0';
    if (isset($q['brand']) && in_array($key,['ch_favicon','ch_touch_icon','ch_share_image','ch_default_cover'],true)) return BLOG_URL.'samples/'.$key.'.svg';
    if ($key==='ch_font_mode') return $q['font'] ?? '';
    if ($key==='ch_cdn_memory' && isset($q['remember'])) return '1';
    if ($key==='ch_low_cpu' && isset($q['lowCpu'])) return '1';
    if ($key==='ch_card_thumbs' && isset($q['cardThumbs'])) return '1';
    if ($key==='ch_responsive' && isset($q['responsive'])) return '1';
    if ($key==='ch_fold_comments' && isset($q['fold'])) return '1';
    if ($key==='ch_tag_filter' && isset($q['filter'])) return '1';
    if (isset($q['layoutCase'])) {
        $keyMap=['ch_title'=>'site','ch_subtitle'=>'tagline','ch_owner'=>'author'];
        if (isset($keyMap[$key])) return $GLOBALS['layoutCase'][$keyMap[$key]];
    }
    if (isset($q['stress']) && in_array($key,['ch_title','ch_subtitle','ch_footnote','ch_owner'],true)) return str_repeat('Unbroken',10);
    if ($key === 'ch_diagram_zoom') return isset($q['zoom']) ? '1' : '0';
    if ($key === 'ch_playback') return isset($q['speed']) ? '1' : '0';
    if ($key === 'ch_lazy_diagrams') return isset($q['delayDiagram']) ? '1' : '0';
    if ($key === 'ch_lazy_math') return isset($q['delayMath']) ? '1' : '0';
    if ($key === 'ch_image_size') return isset($q['dimensions']) ? '1' : '0';
    if ($key === 'ch_image_preview') return isset($q['previews']) ? '1' : '0';
    if ($key === 'ch_toc_depth') return $q['depth'] ?? '';
    if ($key === 'ch_cc' && isset($q['noCC'])) return '0';
    if (isset($q['reader']) && in_array($key,['ch_resume','ch_progress','ch_first_image'],true)) return '1';
    if (isset($q['sharing']) && strpos($key,'ch_share_') === 0) return $q['sharing'] === 'none' ? '0' : '1';
    if ($key === 'ch_navigation') return isset($GLOBALS['query']['menu']) ? '1' : '';
    if ($key === 'ch_icons') return "读书|fas fa-book\n专栏|bad class";
    if ($key === 'ch_about' && isset($GLOBALS['query']['bound'])) return '9';
    if (isset($GLOBALS['query']['profile'])) {
        $profile = ['ch_title'=>'山间小记','ch_subtitle'=>'在代码与山水间，记录日常。','ch_intro'=>"你好 & 欢迎\n<script>不执行</script>",
            'ch_since'=>'2021','ch_owner'=>'林间','ch_police'=>'京公网安备 11000000000000 号','ch_footnote'=>'与大家分享 <心得>',
            'ch_wechat'=>BLOG_URL.'samples/icon.svg','ch_links'=>"作品集|https://example.org|fas fa-camera\n错误|javascript:alert(1)|fas fa-ban",
            'ch_rss'=>'0'];
        if (isset($profile[$key])) return $profile[$key];
        if (in_array($key,['ch_gitee','ch_gitlab','ch_bilibili','ch_zhihu','ch_weibo','ch_telegram','ch_discord'],true))
            return 'https://example.org/' . substr($key,3);
    }
    if ($key === 'ch_sidebar') return isset($GLOBALS['query']['widgets']) ? '1' : '';
    return ['ch_github'=>'9jianxian','ch_email'=>'demo@example.org','ch_twitter'=>'example','ch_cc'=>'1'][$key] ?? '';
}
function doAction($name) {
    if ($name === 'diff_side') {
        foreach ($GLOBALS['emHooks'][$name] ?? [] as $callback) $callback();
        if (Input::getStrVar('widgets') !== 'all') return;
    }
    echo "<!--hook-$name-->";
}
function smartDate($date) { return '昨天'; }
function addAction($hook, $callback) { $GLOBALS['emHooks'][$hook][] = $callback; }
if (in_array(Input::getStrVar('widgets'), ['plugins','hook'], true) || isset($query['plugin_active'])) {
    require __DIR__ . '/sidebar_plugin.php';
}
function widget_plain($title) { echo '<h4>' . $title . '</h4>'; }
function widget_untitled($title) { echo '<span data-title="' . $title . '">无标题</span>'; }
function widget_no_title($title) { echo '<span data-title="' . $title . '">未配置标题</span>'; }
function widget_silent() { echo '<!-- no public data -->'; }
function widget_broken() {
    ob_start();
    echo 'private-partial-output';
    throw new RuntimeException('private-exception-message');
}
function widget_buffered() { ob_start(); echo '<p>嵌套缓冲</p>'; }
function widget_too_many($title, $second) { echo 'unexpected-widget'; }
function widget_search($title) { echo 'unexpected-widget'; }
function widget_custom_wg_invalid($title) { echo 'unexpected-widget'; }
function widget_custom_text($title) { echo 'unexpected-widget'; }
// Already loaded by EMLOG and potentially other plugins.
class Parsedown { const version = '1.7.4'; }
class ParsedownExtra extends Parsedown {}
addAction('article_content_echo', static function ($article, &$result) {
    $result['log_content'] .= '<!--plugin-preserved-->';
});
if (isset($query['chirpy_pwa'])) {
    $_SERVER['REQUEST_METHOD']='GET';
    $_SERVER['REQUEST_URI']=BLOG_URL.'?chirpy_pwa='.$query['chirpy_pwa'];
}
require View::getView('plugins');
class Output {
    public static function ok($data) { exit(json_encode(['code'=>0, 'data'=>$data])); }
}
class Cache {
    public static function getInstance() { return new self; }
    public function readCache($name) {
        if ($name === 'navi') {
            if (!isset($GLOBALS['query']['menu']) || isset($GLOBALS['query']['chirpy_results'])) throw new Exception('Unexpected navigation read');
            if ($GLOBALS['query']['menu'] === 'empty') return [];
            $child=['pid'=>3,'url'=>'?chirpy=archives','naviname'=>'读书'];
            return [
                ['type'=>1, 'url'=>'', 'naviname'=>'首页'],
                ['type'=>4,'typeId'=>1,'url'=>Url::sort(1),'naviname'=>'技术笔记','children'=>[['sid'=>2]]],
                ['url'=>'#','naviname'=>'专栏','childnavi'=>[$child,['url'=>'?chirpy=tags','naviname'=>'标签']]],
                ['type'=>5,'typeId'=>9,'url'=>Url::log(9),'naviname'=>'关于'],
                ['url'=>'https://example.org/?x=1&amp;y=2','newtab'=>'y','naviname'=>'友链'],
                ['url'=>'javascript:alert(1)','naviname'=>'危险菜单'],
                ['url'=>'?chirpy=tags','naviname'=>'隐藏菜单','hide'=>'y'],
                $child
            ];
        }
        return [
            'user'=>[1=>['name'=>isset($GLOBALS['query']['stress']) ? str_repeat('Editor',15) : ($GLOBALS['layoutCase']['author'] ?? 'Chirpy'), 'des_orig'=>'一本关于技术与生活的笔记。']],
            'tags'=>[['tagname'=>'过期缓存标签', 'usenum'=>999]],
            'link'=>[
                ['link'=>'技术手记','url'=>'https://example.org/?a=2&amp;b=3','des'=>'开发者博客','icon'=>''],
                ['link'=>'危险地址','url'=>'javascript:alert(1)']
            ],
            'comment'=>[
                ['cid'=>23,'gid'=>2,'uid'=>0,'name'=>'小明','mail'=>'private@example.net','date'=>123,'page'=>2,'content'=>'感谢分享！'],
                ['cid'=>24,'gid'=>3,'uid'=>1,'name'=>'作者','date'=>124,'page'=>1,'content'=>'受保护评论']
            ],
            'sort'=>[
                1=>['pid'=>0,'sortname'=>'技术笔记','lognum'=>2,'children'=>[2]],
                2=>['pid'=>1,'sortname'=>'开发','lognum'=>2,'children'=>[]],
                3=>['pid'=>0,'sortname'=>'随笔','lognum'=>1,'children'=>[]]
            ],
            'newlog'=>$GLOBALS['logs']
        ][$name] ?? [];
    }
}
class Log_Model {
    public function getLogsForHome(...$params) {
        return array_slice($GLOBALS['logs'],1,(int)($GLOBALS['query']['related'] ?? 3));
    }
    public function getHotLog($limit) { return array_slice(array_reverse($GLOBALS['logs']),0,$limit); }
}
class Twitter_Model {
    public function getTwitters($uid,$page,$limit,$private) {
        if ($private || $limit !== 2) throw new Exception('Unexpected note scope');
        return [
            ['author'=>1,'date'=>'昨天','private'=>'n','t_raw'=>'一条**公开动态**','t'=>'旧版微语'],
            ['author'=>1,'date'=>'昨天','private'=>'y','t_raw'=>'隐藏微语']
        ];
    }
}
class Database {
    public static $queries = 0;
    public function once_fetch_array($sql) {
        if (!preg_match("/^SELECT gid FROM test_blog WHERE gid=9 AND type='page' AND hide='n'$/D",$sql)) throw new Exception($sql);
        return isset($GLOBALS['query']['unpublished']) ? false : ['gid'=>9];
    }
    public static function getInstance() { return new self; }
    public function query($statement) {
        self::$queries++;
        if (strpos($statement, 'SELECT gid,(') === 0) {
            if (strpos($statement, 'HAVING relevance>0') === false) throw new Exception('Missing ranking');
            return array_slice($GLOBALS['logs'],1,(int)($GLOBALS['query']['related'] ?? 3));
        }
        if (strpos($statement, 'SELECT gid,title,date,sortid,tags,top,') === 0) {
            if (!preg_match('/gid IN \(([0-9,]+)\)/', $statement, $m)) throw new Exception('Missing related ids');
            $rows = [];
            foreach (explode(',', $m[1]) as $id) {
                $row = $GLOBALS['logs'][$id-1];
                $row['protected'] = (string)($row['password'] ?? '') !== '';
                $rows[] = $row;
            }
            return $rows;
        }
        if (strpos($statement,'SELECT filepath,width,height FROM test_attachment ') === 0) {
            static $asked = false;
            $q = $GLOBALS['query'];
            if ($asked || isset($q['protected']) || (!isset($q['photos']) && !isset($q['cardThumbs']) && !isset($q['header_thumbs'])) ||
                (!isset($q['dimensions']) && !isset($q['previews']) && !isset($q['responsive']) && !isset($q['cardThumbs']) && !isset($q['header_thumbs'])) ||
                strpos($statement,'outside')!==false || strpos($statement,'custom')!==false) {
                throw new Exception('Unexpected attachment lookup');
            }
            $asked = true;
            return [
                ['filepath'=>'../content/uploadfile/202612/thum-lake.jpg','width'=>1200,'height'=>630],
                ['filepath'=>'../content/uploadfile/202612/portrait.jpg','width'=>360,'height'=>560],
                ['filepath'=>'../content/uploadfile/202612/empty.jpg','width'=>0,'height'=>0]
            ];
        }
        if (strpos($statement, 'SELECT date FROM test_blog ') === 0) {
            static $read = false;
            if ($read || Input::getStrVar('widgets') !== 'all') throw new Exception('Unexpected date query');
            $read = true;
            return $GLOBALS['published'];
        }
        if (strpos($statement, 'SELECT c.cid,c.gid FROM test_comment ') === 0) return [['gid'=>2,'cid'=>23]];
        if (strpos($statement, 'SELECT gid,title,date FROM test_blog ') === 0) {
            return isset($GLOBALS['query']['emptyArchive']) ? [] : $GLOBALS['logs'];
        }
        if (strpos($statement, 'SELECT gid,tags FROM test_blog ') === 0) {
            if (isset($GLOBALS['query']['chirpy_results'])) throw new Exception('Search scanned the blog');
            return $GLOBALS['published'];
        }
        if (strpos($statement, 'SELECT tid,tagname,gid FROM test_tag ') === 0) {
            if (isset($GLOBALS['query']['chirpy_results']) && strpos($statement, 'tid IN (') === false) {
                throw new Exception('Unbounded search tag query');
            }
            return $GLOBALS['tagRows'];
        }
        throw new Exception('Unexpected query: ' . $statement);
    }
    public function fetch_array(&$rows) { return array_shift($rows); }
}

$logs = [];
foreach ([
    ['开始使用 Chirpy', '从第一篇文章开始，设置站点资料，整理分类与标签。这里记录了我搭建个人博客的过程。'],
    ['用 Markdown 写一篇技术笔记', '一段代码、一张表格和几行公式，就能把一个想法讲清楚。本文整理了常用的 Markdown 写法与示例。'],
    ['从一个简单的 Git 工作流说起', '把平时用到的 Git 命令串起来，从创建分支、查看变更到合并代码。'],
    ['为长文章设计清晰的目录', '标题层级决定了读者怎么找到自己感兴趣的段落。看看同一篇文章在桌面和手机上的阅读体验。'],
    ['周末，整理旧照片', '按拍摄日期重新整理照片，也给每段旅程留下一点文字。']
] as $i => $pair) {
    $id = $i + 1;
    $logs[] = ['gid'=>$id,'title'=>$pair[0],'log_title'=>$pair[0],'log_description'=>'legacy-summary',
        'excerpt'=>$pair[1],'content'=>'unused-body','password'=>'',
        'log_url'=>Url::log($id),'sortid'=>[2,1,2,1,3][$i],'top'=>$i ? 'n':'y',
        'tags'=>['1,2','2,1','3,4,5,6,7,8,9,10','3,4,5,6,7,8,9,10',''][$i],
        'date'=>strtotime('2026-02-18 10:00:00') - 86400 * $i * 23];
}
$tagRows = [];
foreach (['写作','Markdown','EMLOG','JavaScript','PHP','设计','工具','Git','开源','MySQL'] as $i=>$name) {
    $tagRows[] = ['tid'=>$i+1, 'tagname'=>$name, 'gid'=>$i<2 ? '1,2' : '3,4'];
}
if (isset($query['tagcase'])) {
    $logs[0]['tags'] = '92, 91,92,94,95,96x,97,999';
    $logs[1]['tags'] = '91';
    $logs[2]['tags'] = '91';
    $logs[3]['tags'] = '92';
    $tagRows = [
        ['tid'=>91,'tagname'=>'编程 C++ & C#','gid'=>'1,2,3,3,38'],
        ['tid'=>92,'tagname'=>'A&amp;B','gid'=>'1,4'],
        ['tid'=>93,'tagname'=>'未发布','gid'=>'38'],
        ['tid'=>94,'tagname'=>'无关联','gid'=>''],
        ['tid'=>95,'tagname'=>'错位','gid'=>'2'],
        ['tid'=>96,'tagname'=>'错误编号','gid'=>'1'],
        ['tid'=>97,'tagname'=>' ','gid'=>'1']
    ];
    for ($i=1; $i<=9; $i++) {
        $logs[4]['tags'] .= ',' . $i;
        $tagRows[] = ['tid'=>$i, 'tagname'=>'样本'.$i, 'gid'=>'5'];
    }
}
if (isset($query['untagged'])) {
    foreach ($logs as &$log) $log['tags'] = '';
    unset($log);
}
if (isset($query['dense'])) {
    $long = str_repeat('Long标题',24);
    $logs[0]['title']=$logs[0]['log_title']=$long;
    $tagRows[0]['tagname']=$long;
}
$published = $logs;
if (isset($query['fixture'])) exit(json_encode($logs));
if (isset($query['benchmark'])) {
    foreach (['module','navigation','reading'] as $view) require_once View::getView($view);
    $sample = file_get_contents(__DIR__.'/reading.md');
    $rows = array_fill(0,20,$logs[0]);
    foreach ($rows as $id=>&$row) {
        $row['excerpt']='';
        $row['content']=$id."\n\n".$sample;
    }
    unset($row);
    $stats=[];
    foreach (['titles'=>[false,false],'text'=>[true,false],'withImage'=>[true,true]] as $name=>$flags) {
        $times=[];
        for ($round=0;$round<=7;$round++) {
            View::$markdownLoads=0;
            $start=hrtime(true);
            $cards=ch_cards($rows,[],...$flags);
            if ($round) $times[]=(hrtime(true)-$start)/1000000;
        }
        sort($times);
        $stats[$name]=['ms'=>round($times[3],2),'rendererLoads'=>View::$markdownLoads,'images'=>count(array_filter(array_column($cards,'image')))];
    }
    foreach ([20,200] as $count) {
        Database::$queries=0;
        $items=ch_cards(array_fill(0,$count,$logs[0]),[],false);
        $stats['queries'][$count]=['cards'=>Database::$queries];
        ch_tag_catalog($items);
        $stats['queries'][$count]['tags']=Database::$queries;
    }
    exit(json_encode($stats));
}
if (isset($query['cover'])) $logs[0]['log_cover'] = TEMPLATE_URL . 'assets/img/favicons/web-app-manifest-512x512.png';
if (isset($query['cardThumbs']) && (getenv('CHIRPY_MEDIA_FIXTURE') || isset($query['protected']))) {
    $logs[0]['log_cover']=BLOG_URL.'content/uploadfile/202612/lake.jpg';
    if (isset($query['protected'])) $logs[0]['password']='private';
}
if (isset($query['media'])) {
    $logs[0]['log_cover'] = BLOG_URL.'samples/landscape.svg';
    $logs[0]['fields'] = ['chirpy_cover_dark'=>BLOG_URL.'samples/night.svg','chirpy_cover_lqip'=>BLOG_URL.'samples/icon.svg',
        'chirpy_cover_caption'=>'湖边 & 日落', 'chirpy_cover_focus'=>'25% 60%'];
    $logs[1]['content'] = "![首图](/blog/samples/portrait.svg)";
    $logs[2]['password'] = 'x';
    $logs[2]['content'] = "![隐私](/blog/samples/secret.svg)";
    $logs[2]['fields'] = ['chirpy_cover_dark'=>'/blog/samples/secret.svg'];
    $logs[3]['log_cover'] = BLOG_URL.'samples/icon.svg';
    $logs[3]['fields'] = ['chirpy_cover_dark'=>'javascript:alert(1)','chirpy_cover_focus'=>'20% 80%;color:red'];
}
if (isset($query['empty'])) $logs = [];
if (isset($query['private'])) {
    $logs[0]['password'] = 'secret';
    $logs[0]['excerpt'] = 'protected-excerpt';
    $logs[0]['content'] = 'protected-body';
}
if (isset($query['summaries']) || ($query['keyword'] ?? '') === 'summaries') {
    $logs[0]['excerpt'] = '==手写摘要==与**重点**、[链接](https://example.org/) &amp; ~~旧字~~ [player id=7]';
    $logs[1]['excerpt'] = "  \n";
    $logs[1]['content'] = "- [x] ==正文回退==\n- [ ] `[code]` 与 **任务**\n\n<style>style-noise</style>\n\n<script>script-noise</script>";
    $logs[2]['password'] = '0';
    $logs[2]['excerpt'] = 'protected-excerpt';
    $logs[2]['content'] = 'protected-body';
    $logs[3]['excerpt'] = '0';
    $logs[4]['excerpt'] = '';
    $logs[4]['content'] = '**' . str_repeat('汉', 210) . '**';
}
if (isset($query['complexCards'])) {
    $sources = [
        "> [!TIP]\n> **排版**与 `[!TIP]` 示例。",
        "```mermaid\ngraph LR\nA --> B\n```\n\n> [!WARNING]\n> 记得备份。",
        "```js\nconst x=42;\n```\n\n\$\$A=B\$\$\n\n正文内容。",
        "![图片](/blog/samples/portrait.svg)\n\n|甲|乙|\n|---|---|\n|单元|格|\n\n表格说明。",
        "```mermaid\ngraph LR\nA --> B\n```"
    ];
    foreach ($sources as $i=>$source) {
        $logs[$i]['excerpt'] = $i === 0 ? $source : '';
        $logs[$i]['content'] = $i === 0 ? 'unused-body' : $source;
    }
}
if (isset($query['sources'])) {
    $logs[0]['excerpt_raw'] = '==原始摘要==';
    $logs[1]['excerpt_raw'] = '';
    $logs[1]['content_raw'] = '==原始正文==';
    unset($logs[2]['excerpt'], $logs[2]['content']);
}
if ($layoutCase) {
    foreach (['title','second','short','empty'] as $i=>$field) {
        $logs[$i]['log_title']=$logs[$i]['title']=$layoutCase[$field];
        $logs[$i]['excerpt']=$i===3 ? '' : ($i===2 ? '短摘要' : $layoutCase['description']);
        $logs[$i]['content']='';
    }
    $logs[0]['log_cover']=BLOG_URL.'samples/landscape.svg';
}
$lognum = 47;
$page = (int)($query['page'] ?? 1);
$total_pages = 10;
$pageurl = BLOG_URL . (isset($query['rewrite']) ? 'page/' : '?page=');
if (isset($query['keyword'])) {
    $keyword = $query['keyword'];
    $sid = (int)($query['sid'] ?? 0);
    if ($keyword === 'only') $logs = [$logs[0]];
    if ($keyword === 'none') { $logs = []; $lognum = 0; $total_pages=0; }
    if ($keyword === 'escape') {
        $logs[0]['log_title'] = '&lt;img src=x onerror=alert(1)&gt;';
        $logs[0]['excerpt'] = '`<img src=x onerror=alert(1)>`';
    }
}
if (isset($query['sort'])) { $sortid = (int)$query['sort']; $sortName = $sortid === 2 ? '开发' : '技术笔记'; $pageurl = Url::sort($sortid).'&page='; }
if (isset($query['tag'])) { $tag_detail = []; $tag = $query['tag']; }
if (isset($query['record'])) { $record = $query['record']; $pageurl = Url::record($record).'&page='; }
if (isset($query['author'])) { $author_name = '林间'; $pageurl = Url::author((int)$query['author']).'&page='; }
if (isset($query['many'])) $total_pages = 28;
if (isset($query['archivecase'])) {
    for ($idx=0;$idx<120;$idx++) $logs[] = ['gid'=>50+$idx,'title'=>'历史记录 '.$idx,'date'=>strtotime('2025-11-01')-86400*16*$idx];
}
if (isset($query['missing'])) { require View::getView('404'); exit; }
if (isset($query['uc'])) { $routerPath = $query['uc']; require View::getView('user'); exit; }
if (isset($query['pw'])) { $logid = 8; require View::getView('pw'); exit; }
require View::getView('header');
if (!isset($query['post'])) { require View::getView('log_list'); exit; }
$logid = $query['post'];
$log_title = '用 Markdown 写一篇技术笔记';
$author = 1;
$sortid = 2;
$tags = $logs[$logid-1]['tags'] ?? '';
$date = $logs[1]['date'];
$views = 18;
$excerpt_raw = '代码、表格与公式的排版示例。';
$content_raw = <<<'MD'
## 准备工作

在编辑器中选择 `Markdown`，先写下文章的标题与摘要。

> [!TIP]
> 用简短的小标题组织内容，目录会自动更新。

## 代码示例

```js
const message = 'Hello, Chirpy!';
console.log(message);
```

### 整理数据

| 项目 | 说明 |
| --- | --- |
| 标题 | 描述主要内容 |

## 准备工作
MD;
if (isset($query['rich'])) {
    $content_raw .= <<<'MD'


$$x^2 + y^2 = z^2$$

```mermaid
graph LR; A-->B
```
MD;
    $content_raw .= "\n\n![Test](" . TEMPLATE_URL . "assets/img/favicons/web-app-manifest-192x192.png)";
}
if (isset($query['plain'])) $content_raw = '简单的一段话。';
if (isset($query['tasks'])) $content_raw = <<<'MD'
#### 4.5 任务列表

- [x] 已完成任务
- [x] 另一个已完成任务
- [ ] 未完成任务
- [ ] 另一个未完成任务
- [ ] ~~已取消任务~~（带删除线）

##### 混合列表

- [X] **加粗**
  - [ ] `code`
  - 普通
- 普通任务
- [x] [链接](https://example.org/)

##### 空行

- [ ] 第一行

- [x] 第二行

  追加段落

##### 普通列表

- `[x]` 示例
- [x]无分隔符
- 中间的 [ ] 标记
- <input type="checkbox"> 可编辑
- \[x] 转义
- [x](https://example.org/)

```
- [x] 保留代码示例
```

1. [ ] 待完成
2. [x] 已完成
MD;
if (isset($query['extended'])) $content_raw = <<<'MD'
<div class="plain">

**普通段落**

</div>

<div markdown="1">

**容器内段落**

</div>

==标记== 与脚注[^1]

[^1]: 脚注内容
MD;
if (isset($query['components'])) $content_raw = file_get_contents(__DIR__ . '/article.md');
if (isset($query['farCode'])) $content_raw="## 代码\n\n".str_repeat("一行测试\n\n",140)."\n\n```python\nprint(42)\n```";
if (isset($query['complex'])) $content_raw = file_get_contents(__DIR__.'/complex.md');
if (isset($query['alerts'])) $content_raw = file_get_contents(__DIR__.'/alerts.md');
if (isset($query['formulas'])) {
    $content_raw = file_get_contents(__DIR__.'/math.md');
    // Negative test: even incorrectly doubled commands must reach MathJax intact.
    if ($query['formulas']==='mixed') {
        $start=strpos($content_raw, '### 12.3');
        $content_raw=substr($content_raw,0,$start).str_replace('\\','\\\\',substr($content_raw,$start));
    }
}
if (isset($query['mathEdges'])) $content_raw = <<<'MD'
中文：\(a_i + b_j = \frac{1}{2}\)，**强调**和 $x_i y_j$。

\[
\begin{aligned}
x &= 1 \\[3pt]
y &= 2
\end{aligned}
\]

> [!NOTE]
> 提示内：$\frac{1}{2}$ 和 $\sqrt{x}$。

$$\frac{1}{3}$$

$$a \\ b$$

`$\\frac{3}{4}$`

```tex
$$\\frac{5}{6}$$
```

\[x] 和 \[!NOTE] 是转义标记。
MD;
if (isset($query['anchors'])) {
    $content_raw = "## 开始\n\n".str_repeat("导言。\n\n",24).<<<'MD'
## 16. GitHub 提示块（Alerts / Callouts）

### 16. **GitHub** 提示块（Alerts / `Callouts`）

### A/B

### A-B

### C++  与 Foo_Bar

### !!!

<h2 id="ab-1">作者指定的锚点</h2>

## AB

MD;
    $content_raw .= "\n".str_repeat("结尾。\n\n",24);
}
if (isset($query['guide'])) $content_raw = file_get_contents(__DIR__.'/audit/guide-emlog.md');
if (isset($query['justDiagram'])) $content_raw = "```mermaid\ngraph LR\nA-->B\n```";
if (isset($query['literalMath'])) $content_raw = '`$$x$$`';
if (isset($query['headings'])) {
    $content_raw = '';
    for ($i=1;$i<=160;$i++) $content_raw .= "\n\n## 第 ".$i." 节\n\n".str_repeat('长文排版与锚点。',10);
}
if (isset($query['longTitle'])) $log_title = str_repeat('LongTitle中文MixedWord',12);
if (isset($query['banner'])) {
    $log_cover = BLOG_URL . 'samples/landscape.svg';
    $fields = ['chirpy_cover_caption'=>$query['banner']];
}
$neighborLog = ['nextLog'=>$logs[0],'prevLog'=>$logs[2]];
if (isset($query['reading'])) {
    $content_raw = file_get_contents(__DIR__.'/reading.md');
    if (isset($query['long'])) {
        for ($i=1;$i<=36;$i++) {
            $content_raw .= "\n\n## 第 {$i} 节 / 阅读笔记 — 进度与定位\n\n".str_repeat("同一篇文章中的章节应当可以直接访问。",18);
            if ($i===17) $content_raw .= "\n\n### ".str_repeat("LongHeading",8);
        }
    }
}
if (isset($query['media'])) {
    $log_cover=$logs[0]['log_cover'];
    $fields=$logs[0]['fields'];
}
if (isset($query['broken'])) $log_cover=BLOG_URL.'samples/broken.svg';
if (isset($query['hero'])) $log_cover=BLOG_URL.'content/uploadfile/202612/lake.jpg';
if (isset($query['invalid_cover'])) $log_cover='unsupported:invalid-cover';
if ($layoutCase) {
    $log_title=$layoutCase['title'];
    $excerpt_raw=$layoutCase['description'];
    if (isset($query['banner'])) $fields['chirpy_cover_caption']=$layoutCase['caption'];
}
if (isset($query['zero'])) $excerpt_raw='0';
if (isset($query['stress'])) $excerpt_raw=str_repeat('Unbroken',25);
if (isset($query['narrow'])) {
    $word = str_repeat('LongToken',20);
    $content_raw = "## $word\n\n![照片](samples/landscape.svg)\n*$word*\n\n<figure><figcaption>$word</figcaption></figure>\n\n".
        "- [x] $word\n\n```$word\ncode\n```\n\n脚注[^1]\n\n[^1]: $word";
}
if (isset($query['photos'])) {
    $upload = BLOG_URL.'content/uploadfile/202612/';
    $content_raw = "## 画册\n\n![横图]({$upload}lake.jpg?v=2)\n*晨光*\n\n".
        "![竖图]({$upload}portrait.jpg)\n\n![重复]({$upload}lake.jpg)\n\n".
        "## 后记\n\n一段文字。\n\n".str_repeat("阅读笔记。\n\n",24);
    if (isset($query['edge'])) {
        $content_raw .= "![无记录]({$upload}missing.jpg)\n\n![无尺寸]({$upload}empty.jpg)\n\n".
            "![外部](https://example.org/blog/content/uploadfile/202612/outside.jpg)\n\n".
            "![越界]({$upload}../outside.jpg)\n\n".
            "<img src=\"{$upload}custom.jpg\" width=\"87\" height=\"41\" loading=\"eager\">\n\n".
            "`![示例]({$upload}outside.jpg)`";
    }
}
if (isset($query['native']) && isset($query['photos'])) {
    $content_raw="## 原生图片\n\n<img src=\"{$upload}lake.jpg\" alt=\"HTML\">\n\n".
        "![竖图]({$upload}portrait.jpg)\n\n".
        "<img src=\"{$upload}custom.jpg\" width=\"73\">\n\n".
        "<img src=\"{$upload}custom.jpg\" style=\"width:50%\">\n\n".
        "<pre><img src=\"{$upload}outside.jpg\"></pre>\n\n".
        "## 阅读目标\n\n".str_repeat("长文章中的阅读位置。\n\n",60);
}
if (isset($query['policy'])) {
    $content_raw=<<<'MD'
## 图片和外链

<a href="https://example.org/" rel="nofollow opener" target="_blank">新窗口</a>

<a href="javascript:noop()">无效链接</a>

![远程](https://media.example.org/test.png)

<iframe src="https://media.example.org/embed/test" sandbox=""></iframe>

<video controls poster="//media.example.org/poster.png"><source src="/blog/local.mp4"></video>

<audio controls><source src="https://media.example.org/song.mp3"></audio>

<picture><source srcset="/blog/local.jpg 1x, https://media.example.org/double.jpg 2x"><img src="/blog/local.jpg"></picture>

<picture><source srcset="/blog/local.jpg 1x, /blog/big.jpg 2x"><img src="/blog/local.jpg"></picture>

<b data-sample="trusted">作者的 HTML</b>
MD;
}
if (isset($query['bookmark'])) {
    $intro = str_repeat("导言。\n\n",isset($query['edited']) ? 60 : 17);
    $insert = isset($query['edited']) ? "本节新增的段落。\n\n" : '';
    $content_raw = "## 前言\n\n".$intro."## 深入阅读\n\n".$insert."第一段。\n\n第二段。\n\n目标段落。\n\n".
        "## 结语\n\n".str_repeat("后记。\n\n",35);
}
if (isset($query['distant'])) {
    $gap=str_repeat("排版与阅读。\n\n",100);
    $content_raw="## 开始\n\n".$gap."## 第一节\n\n```mermaid\ngraph LR\nA-->B\n```\n\n".'$$x^2+y^2=z^2$$'."\n\n"
        .$gap."## 第二节\n\n```mermaid\ngraph LR\nB-->C\n```\n\n".'行内 $x+1$ 公式。'."\n\n".$gap;
}
if (isset($query['toc'])) $fields['chirpy_toc']=$query['toc'];
if (isset($query['bare'])) { $tags=''; $sortid=-1; $neighborLog=[]; }
if (isset($query['protected'])) $password='x';
$allow_remark = 'y';
$logData = compact('logid','content_raw','excerpt_raw') + ['log_content'=>'legacy-render', 'excerpt'=>'legacy-excerpt'];
if (isset($query['protected'])) $logData['password']='x';
if (isset($query['preview'])) $logData += ['hide'=>'y','tags'=>'93'];
$logData += ['hide'=>'n','checked'=>'y','date'=>$date,'password'=>''];
if (isset($query['draft'])) $logData['hide']='y';
if (isset($query['pending'])) $logData['checked']='n';
if (isset($query['scheduled'])) $logData['timestamp']=time()+3600;
if (isset($query['unknownStatus'])) unset($logData['checked']);
if (in_array($query['indexTemplate'] ?? '', ['categories','tags','archives'], true)) {
    require View::getView('page_'.$query['indexTemplate']);
    exit;
}
foreach ($emHooks['article_content_echo'] as $callback) $callback($logData, $logData);
$log_content = $logData['log_content'];
$excerpt = $logData['excerpt'];
$comments = ['commentStacks'=>[1],'comments'=>[1=>['poster'=>'访客','date'=>'刚刚','content'=>'谢谢分享。','children'=>[]]]];
if (isset($query['discussion'])) {
    $mode = $query['discussion'];
    if ($mode === 'closed') $allow_remark = 'n';
    if ($mode === 'empty' || $mode === 'off') $comments = [];
    if ($mode === 'thread') {
        $comments = ['commentStacks'=>[31,35], 'comments'=>[
            31=>['poster'=>'林间','uid'=>0,'date'=>'2 小时前','content'=>'这篇文章的排版很清晰。代码块的配色可以跟随系统切换吗？','children'=>[32]],
            32=>['poster'=>'Chirpy','uid'=>1,'date'=>'1 小时前','content'=>'@林间：可以，选择「跟随系统」即可。','children'=>[33]],
            33=>['poster'=>'林间','uid'=>0,'date'=>'45 分钟前','content'=>'@Chirpy：已经找到了，谢谢！','children'=>[]],
            35=>['poster'=>'小满','uid'=>2,'date'=>'刚刚','content'=>'试了一下，手机上也可以直接复制代码。','children'=>[],
                'mail'=>'private@example.net','url'=>'javascript:alert(1)']
        ], 'commentPageUrl'=>'<span>1</span> <a href="?post=2&amp;comment-page=2#comments">2</a>'];
        $ckname = '读者 &amp; 朋友';
        $verifyCode = '<img src="/blog/samples/captcha.svg" id="captcha" class="captcha"><input name="imgcode" class="captcha_input" size="5" required>';
    }
}
require View::getView($logid == 9 ? 'page' : 'echo_log');
