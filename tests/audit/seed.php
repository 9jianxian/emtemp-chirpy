<?php
// CLI only. The runner supplies a temporary server, random credentials and a fresh schema.
if (PHP_SAPI !== 'cli') exit(1);
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
$port = (int)getenv('AUDIT_PORT');
$key = getenv('AUDIT_KEY');
if (!$key || !$port) exit(1);
$db = new mysqli('127.0.0.1', 'audit_boot', $key, 'chirpy_test', $port);
$db->set_charset('utf8mb4');
if ($argv[1] === 'formulas') {
    $text = file_get_contents(dirname(__DIR__).'/math.md');
    $stmt = $db->prepare("UPDATE audit_blog SET content=? WHERE gid=303");
    $stmt->bind_param('s', $text);
    $stmt->execute();
    exit;
}
if (in_array($argv[1],['pwa-install','pwa-on','pwa-off'],true)) {
    $stmt=$db->prepare($argv[1]==='pwa-install'
        ? "INSERT INTO audit_tpl_options_data (template,name,data) VALUES ('chirpy-emlog',?,?)"
        : "UPDATE audit_tpl_options_data SET data=? WHERE template='chirpy-emlog' AND name=?");
    foreach (['ch_pwa'=>['pwa-on'=>'offline','pwa-install'=>'1','pwa-off'=>'0'][$argv[1]],
        'ch_pwa_short'=>'阅读 & "Chirpy" 长名称','ch_pwa_name'=>'我的阅读站','ch_pwa_desc'=>'应用简介',
        'ch_pwa_theme'=>'#124780','ch_pwa_bg'=>'bad','ch_pwa_follow'=>'1','ch_pwa_ios'=>'1',
        'ch_pwa_icon_192'=>'content/uploadfile/202612/app.png','ch_pwa_icon_512'=>'https://example.org/invalid.png',
        'ch_health'=>'1'] as $name=>$value) {
        $setting=serialize($value);
        if ($argv[1]==='pwa-install') $stmt->bind_param('ss',$name,$setting);
        else $stmt->bind_param('ss',$setting,$name);
        $stmt->execute();
    }
    exit;
}
if ($argv[1]==='hide-about') {
    $db->query("UPDATE audit_blog SET hide='y' WHERE gid=320 AND type='page'");
    exit;
}
if (preg_match('/^scale-(100|1000|10000|50000|100000)$/D', $argv[1], $matches)) {
    require __DIR__.'/scale.php';
    exit;
}
if (preg_match('/^write-([1-4])$/D',$argv[1],$part)) {
    $db->query("UPDATE audit_blog SET content='混合负载版本 {$part[1]}' WHERE gid=90000");
    exit;
}
if ($argv[1] === 'longforms') {
    // Extra probes after completing all measurements on the exact 100k corpus.
    $db->query("INSERT INTO audit_tpl_options_data (template,name,data) VALUES ('chirpy-emlog','ch_image_size','s:1:\"1\";')");
    $images = '';
    $db->begin_transaction();
    for ($i=1;$i<=450;$i++) {
        $images .= "![配图 $i](/content/uploadfile/202601/p$i.jpg)\n\n";
        $db->query("INSERT INTO audit_attachment (filepath,width,height) VALUES ('../content/uploadfile/202601/p$i.jpg',800,600)");
    }
    $stmt=$db->prepare("INSERT INTO audit_blog (gid,title,date,content,excerpt,tags,author,sortid,type)
        VALUES (?, ?, 1234567, ?, '', '', 1, 2, 'blog')");
    foreach ([201001=>str_repeat("一二三四五六七八九十\n\n",10000),
        201002=>str_repeat("~~~js\nconst num = 42;\n~~~\n\n",300),201003=>$images] as $id=>$body) {
        $title = "负载样本 $id";
        $body .= "\n\n验证末尾 $id";
        $stmt->bind_param('iss',$id,$title,$body);
        $stmt->execute();
    }
    $db->commit();
    exit;
}
if ($argv[1]==='legacy-performance') {
    $old=['font_mode'=>'original','cdn_memory'=>'0','card_thumbs'=>'0','responsive'=>'0',
        'image_size'=>'1','lazy_diagrams'=>'1','lazy_math'=>'1','low_cpu'=>'0'];
    $data=serialize($old);
    $stmt=$db->prepare("UPDATE audit_tpl_options_data SET data=? WHERE name='ch_preset_original_v1'");
    $stmt->bind_param('s',$data);
    $stmt->execute();
    if ($stmt->affected_rows!==1) exit(1);
    exit;
}
if (in_array($argv[1],['protect','unpublish','disable-panel','restore-public','change-font'],true)) {
    if ($argv[1]==='change-font') $db->query("UPDATE audit_tpl_options_data SET data='s:7:\"minimal\";' WHERE name='ch_font_mode'");
    if ($argv[1]==='protect') $db->query("UPDATE audit_blog SET password='test-fixture' WHERE gid=304");
    if ($argv[1]==='unpublish') $db->query("UPDATE audit_blog SET checked='n' WHERE gid=303");
    if ($argv[1]==='restore-public') $db->query("UPDATE audit_blog SET checked='y', password='' WHERE gid IN (303,304)");
    if ($argv[1]==='disable-panel') $db->query("UPDATE audit_tpl_options_data SET data='s:1:\"0\";' WHERE name IN ('ch_cache_panel','ch_perf_panel')");
    exit;
}
if ($argv[1] === 'untune') {
    $db->query("UPDATE audit_options SET option_value='' WHERE option_name='active_plugins'");
    exit;
}
if ($argv[1] === 'tune' || $argv[1] === 'plugin-only') {
    $enabled = serialize(['tpl_options/tpl_options.php']);
    $stmt = $db->prepare("UPDATE audit_options SET option_value=? WHERE option_name='active_plugins'");
    $stmt->bind_param('s',$enabled);
    $stmt->execute();
    if ($argv[1]==='plugin-only') exit;
    if ((int)$db->query("SELECT COUNT(*) FROM audit_tpl_options_data WHERE name='ch_tag_cache'")->fetch_row()[0]) {
        $db->query("UPDATE audit_tpl_options_data SET data='s:1:\"2\";' WHERE name='ch_cache_epoch'");
        exit;
    }
    $stmt = $db->prepare("INSERT INTO audit_tpl_options_data (template,name,data) VALUES ('chirpy-emlog',?,?)");
    foreach (['ch_tag_cache'=>'1','ch_related_cache'=>'1','ch_archive_mode'=>'batch','ch_cache_epoch'=>'1'] as $name=>$value) {
        $setting = serialize($value);
        $stmt->bind_param('ss',$name,$setting);
        $stmt->execute();
    }
    exit;
}
if (in_array($argv[1],['batch','year','fresh','expire'],true)) {
    if ($argv[1]==='batch') {
        for ($i=0;$i<207;$i++) {
            $time=1514764800+intdiv($i,2);
            $gid=5000+$i;
            $db->query("INSERT INTO audit_blog (gid,title,date,content,excerpt,tags,author,sortid,type)
                VALUES ($gid,'时间线 $i',$time,'测试','','',1,2,'blog')");
        }
    } elseif ($argv[1]==='year') {
        $db->query("UPDATE audit_tpl_options_data SET data='s:4:\"year\";' WHERE name='ch_archive_mode'");
    } elseif ($argv[1]==='fresh') {
        $db->query("UPDATE audit_tag SET tagname='新的标签' WHERE tid=80");
        $db->query("UPDATE audit_tpl_options_data SET data='s:1:\"2\";' WHERE name='ch_cache_epoch'");
    } else {
        $db->query("UPDATE audit_tag SET tagname='最后的标签' WHERE tid=80");
    }
    exit;
}
if ($argv[1] === 'stop') {
    $db->query('SHUTDOWN');
    exit;
}
if ($argv[1] === 'check-reply') {
    $row = $db->query("SELECT gid,pid,hide,comment FROM audit_comment WHERE poster='测试访客'")->fetch_assoc();
    if (!$row || (int)$row['gid'] !== 211 || (int)$row['pid'] !== 51 || $row['hide'] !== 'y'
        || $row['comment'] !== '@南风：临时审核回复') throw new RuntimeException('Wrong reply or moderation state');
    echo "Reply saved with expected parent and held for review\n";
    exit;
}
if ($argv[1] === 'enable-widgets') {
    $stmt = $db->prepare("INSERT INTO audit_tpl_options_data (template,name,data) VALUES ('chirpy-emlog','ch_sidebar',?)");
    $enabled = serialize('1');
    $stmt->bind_param('s',$enabled);
    $stmt->execute();
    exit;
}
if ($argv[1] === 'tags') {
    // Extra data for the EMLOG regression only, after the paired screenshots.
    $db->query("INSERT INTO audit_blog (gid,title,date,content,excerpt,tags,hide,checked,type) VALUES
        (101,'TagProbe One',100,'','','91,90,91,92','n','y','blog'),
        (102,'TagProbe Two',200,'','','90','n','y','blog'),
        (103,'TagProbe Three',300,'','','90','n','y','blog'),
        (104,'Draft',100,'','','90,93','y','y','blog'),
        (105,'Unreviewed',100,'','','94','n','n','blog'),
        (106,'Scheduled',4102444800,'','','95','n','y','blog'),
        (107,'Page',100,'','','96','n','y','page')");
    $db->query("INSERT INTO audit_tag (tid,tagname,gid) VALUES
        (90,'编程 C++ & C#','101,102,103,103,104,999'),
        (91,'A&amp;B','101'),(92,'Detached',''),(93,'Draft only','104'),
        (94,'Unreviewed only','105'),(95,'Scheduled only','106'),(96,'Page only','107'),
        (97,'Deleted only','999'),(98,'Stale reverse','102')");
    for ($i=1; $i<=51; $i++) $db->query("INSERT INTO audit_tag (tagname,gid) VALUES ('Unused $i','')");
    exit;
}
if ($argv[1] !== 'seed' || is_file('config.php')) exit(1);
$site = json_decode(stream_get_contents(STDIN), true, 512, JSON_THROW_ON_ERROR);
$install = file_get_contents('install.php');
// Only import CREATE TABLE definitions and default options. No installer, demo users or DROP statements.
preg_match_all('/^CREATE TABLE \{\$db_prefix\}\w+ \([\s\S]*?^\)/m', $install, $schema);
if (count($schema[0]) < 10) throw new RuntimeException('Review EMLOG schema');
foreach ($schema[0] as $ddl) {
    $db->query(str_replace('{$db_prefix}', 'audit_', $ddl) . ' DEFAULT CHARSET=utf8mb4');
}
preg_match_all("/^\('(\w+)',(?:'([^']*)'|(\d+))\)[,;]/m", $install, $defaults, PREG_SET_ORDER);
$options = [];
foreach ($defaults as $m) $options[$m[1]] = $m[3] ?? $m[2];
if (!isset($options['nonce_templet'])) throw new RuntimeException('Review EMLOG options');
$config = $site['config'];
if (!empty($site['scale'])) {
    $site['posts'] = [];
    $config['paginate'] = 20;
}
$options = array_replace($options, [
    'blogurl'=>$site['url'].'/', 'detect_url'=>'n', 'blogname'=>$config['title'], 'bloginfo'=>$config['tagline'],
    'nonce_templet'=>'chirpy-emlog', 'language'=>'zh_CN', 'index_lognum'=>$config['paginate'],
    'active_plugins'=>'', 'widget_title'=>'', 'widgets1'=>'', 'apikey'=>'', 'footer_info'=>''
]);
if (!empty($site['settingsOnly'])) {
    $options['footer_info']=<<<'HTML'
<span>备案信息 | </span><img src="/content/templates/chirpy-emlog/assets/img/favicons/favicon-96x96.png" alt="备案图标" height='5px' width=auto/>
HTML;
}
if (!empty($site['browsingOnly'])) {
    $options['active_plugins'] = serialize(['tpl_options/tpl_options.php']);
    if (!empty($site['pwaOnly'])) {
        $options['is_dev_mode']='y';
        $options['iscomment']='y';
        $options['login_comment']='n';
        $options['active_plugins']=serialize(['tpl_options/tpl_options.php','theme_probe/theme_probe.php']);
    }
    $options['isfullsearch'] = 'y';
    $stmt = $db->prepare("INSERT INTO audit_tpl_options_data (template,name,data) VALUES ('chirpy-emlog',?,?)");
    foreach (['ch_navigation'=>'1','ch_updates'=>'1','ch_about'=>'320','ch_since'=>'2021',
        'ch_progress'=>'1','ch_resume'=>'1','ch_first_image'=>'1','ch_share_wechat'=>'1','ch_toc_depth'=>'3',
        'ch_playback'=>'1','ch_diagram_zoom'=>'1',
        'ch_lazy_diagrams'=>'1','ch_lazy_math'=>'1','ch_image_size'=>'1','ch_image_preview'=>'1',
        'ch_tag_cache'=>'1','ch_related_cache'=>'1','ch_archive_mode'=>'batch','ch_tag_filter'=>'1',
        'ch_fold_comments'=>'1','ch_cache_epoch'=>'1',
        'ch_icons'=>'文集|fas fa-book','ch_gitlab'=>'https://gitlab.example.org/demo'] as $name=>$value) {
        if (!empty($site['settingsOnly']) && in_array($name,['ch_about','ch_navigation'],true)) continue;
        $setting = serialize($value);
        $stmt->bind_param('ss',$name,$setting);
        $stmt->execute();
    }
    $db->query("INSERT INTO audit_navi (id,naviname,url,taxis,pid,type,type_id,hide,newtab) VALUES
        (1,'首页','',1,0,1,0,'n','n'), (2,'文集','',2,0,4,1,'n','n'), (3,'专题','#',3,0,0,0,'n','n'),
        (4,'标签','?chirpy=tags',1,3,0,0,'n','n'), (5,'作者简介','',4,0,5,320,'n','n'),
        (6,'隐藏项','?chirpy=archives',5,0,0,0,'y','n'), (7,'友链','https://example.org/',6,0,0,0,'n','y')");
    $db->query("INSERT INTO audit_blog (gid,title,date,content,excerpt,author,sortid,hide,checked,type,password,tags) VALUES
        (301,'很久以前',100,'## 开始阅读

![第一张图](/content/templates/chirpy-emlog/assets/img/favicons/web-app-manifest-512x512.png)

### 小节

#### 细节

旧文章

![湖畔](/content/uploadfile/202612/lake.jpg)','','1',2,'n','y','blog','',''),
        (302,'搜索演示 一',1609459201,'```mermaid
graph LR
A --> B
```

> [!TIP]
> 正文独有词','','1',2,'n','y','blog','','80'),
        (303,'搜索演示 二',1609459202,'普通正文','','1',2,'n','y','blog','','80'),
        (304,'搜索演示 三',1609459203,'普通正文','','1',2,'n','y','blog','','80'),
        (305,'搜索演示 四',1609459204,'绝密正文','保密内容','1',2,'n','y','blog','x','80'),
        (306,'搜索演示 其他分类',1609459205,'普通正文','','1',3,'n','y','blog','',''),
        (307,'搜索演示 草稿',1609459206,'','','1',2,'y','y','blog','',''),
        (308,'搜索演示 定时',4102444800,'','','1',2,'n','y','blog','',''),
        (309,'搜索演示 待审核',1609459207,'','','1',2,'n','n','blog','',''),
        (320,'个人简介',1609459210,'独立页面内容','','1',0,'n','y','page','','')");
    if (!empty($site['pwaOnly'])) $db->query("UPDATE audit_blog SET allow_remark='y' WHERE gid=303");
    $db->query("INSERT INTO audit_tag (tid,tagname,gid) VALUES (80,'技术 C++ & C#','302,303,304,305')");
    $db->query("INSERT INTO audit_attachment (filepath,width,height) VALUES ('../content/uploadfile/202612/thum-lake.jpg',1200,630)");
    $db->query("INSERT INTO audit_blog_fields (gid,field_key,field_value) VALUES
        (301,'chirpy_toc','4'),(301,'chirpy_cover_caption','测试图注'),
        (301,'chirpy_cover_dark','/content/templates/chirpy-emlog/assets/img/favicons/web-app-manifest-192x192.png'),
        (301,'chirpy_cover_focus','35% 70%')");
}
if (!empty($site['cacheOnly'])) {
    $db->query("INSERT INTO audit_user (uid,username,nickname,role,create_time,update_time) VALUES
        (2,'sampleeditor','编辑','editor',1,1),(3,'samplewriter','作者','writer',1,1)");
    $stmt=$db->prepare("INSERT INTO audit_tpl_options_data (template,name,data) VALUES ('chirpy-emlog',?,?)");
    $enabled=['ch_cache_panel','ch_private_tags','ch_perf_panel'];
    if (!empty($site['settingsOnly'])) $enabled[]='ch_cc';
    foreach ($enabled as $name) {
        $setting=serialize('1');
        $stmt->bind_param('ss',$name,$setting);
        $stmt->execute();
    }
}
if (!empty($site['commentsOnly'])) {
    $options = array_replace($options, [
        'ischkcomment'=>'y','iscomment'=>'y','login_comment'=>'n','comment_code'=>'n','comment_paging'=>'y',
        'comment_pnum'=>'1','comment_order'=>'newer','smtp_mail'=>'','smtp_pw'=>'','mail_notice_comment'=>'n'
    ]);
    $db->query("INSERT INTO audit_blog (gid,title,date,content,excerpt,comnum,hide,allow_remark) VALUES
        (211,'评论测试',200,'测试文章','',3,'n','y'),(212,'停止评论',210,'测试文章','',1,'n','n')");
    $db->query("INSERT INTO audit_comment (cid,gid,poster,comment,date,hide,pid,uid) VALUES
        (50,211,'读者','上一页评论',201,'n',0,0),(51,211,'南风','本页评论',202,'n',0,0),
        (52,211,'Cotes Chung','公开回复',203,'n',51,1),(53,211,'访客','待审内容',204,'y',0,0),
        (54,212,'读者','历史评论',205,'n',0,0)");
}
if (!empty($site['widgetsOnly'])) {
    // Use the real template settings plugin with the same serialized options as admin/widgets.php.
    $options = array_replace($options, [
        'active_plugins'=>serialize(['tpl_options/tpl_options.php','reader/reader.php']),
        'widgets1'=>serialize(['search','reader_books','newlog','hotlog','tag','sort','archive','calendar','blogger','newcomm',
            'twitter','link','custom_wg_3','reader_hidden','reader_notes','removed','reader_books','custom_wg_7']),
        'widget_title'=>serialize(['hotlog'=>'热门文章 (读者热议)','link'=>'链接 (我的书签)',
            'reader_books'=>'我的书单 (阅读 & <设计>)','reader_notes'=>'读书笔记','reader_disabled'=>'未启用']),
        'custom_widget'=>serialize(['custom_wg_3'=>['title'=>'栏目一','content'=>'<strong>本周更新</strong>'],
            'custom_wg_7'=>['title'=>'栏目二','content'=>'第二个组件']]),
        'index_newtwnum'=>'1','index_hotlog_sort'=>'comments','index_hotlognum'=>'1','index_newlognum'=>'2',
        'index_comnum'=>'5','comment_subnum'=>'12'
    ]);
    $db->query("INSERT INTO audit_twitter (content,date,private) VALUES
        ('**保留的公开微语**',123,'n'),('**第一条微语**',124,'n'),('私密微语',125,'y')");
    $db->query("INSERT INTO audit_link (sitename,siteurl,hide) VALUES
        ('测试链接','https://example.org','n'),('隐藏链接','https://example.net','y')");
    $db->query("INSERT INTO audit_blog (gid,title,date,content,excerpt,views,comnum,hide,password) VALUES
        (201,'浏览最多',200,'','',30,0,'n',''),(202,'讨论最多',300,'','',0,12,'n',''),
        (203,'草稿',400,'','',40,40,'y',''),(204,'加密文章',500,'','',0,1,'n','test')");
    $db->query("INSERT INTO audit_comment (cid,gid,poster,comment,date,hide) VALUES
        (31,202,'读者','这条评论来自公开文章，后半部分需要被截断',123,'n'),
        (32,203,'甲','草稿评论',124,'n'),(33,204,'乙','加密评论',125,'n'),(34,202,'丙','未审核评论',126,'y')");
}
$stmt = $db->prepare('INSERT INTO audit_options (option_name,option_value) VALUES (?,?)');
foreach ($options as $name=>$value) {
    $stmt->bind_param('ss', $name, $value);
    $stmt->execute();
}
$db->query("INSERT INTO audit_user (uid,username,nickname,role,create_time,update_time)
    VALUES (1,'fixture','Cotes Chung','admin',1,1)");
$db->query("INSERT INTO audit_sort (sid,sortname,pid,description) VALUES
    (1,'Blogging',0,''),(2,'Demo',1,''),(3,'Tutorial',1,'')");
$tags = [];
$guide = file_get_contents(__DIR__.'/guide-emlog.md');
if (hash('sha256',$guide) !== $site['guides'][1]['hash']) throw new RuntimeException('Rebuild the audit fixtures');
$stmt = $db->prepare("INSERT INTO audit_blog (gid,title,date,content,excerpt,author,sortid,hide,checked,type)
    VALUES (800,'组件手册',1609459201,?,'',1,0,'n','y','page')");
$stmt->bind_param('s',$guide);
$stmt->execute();
if ($db->query('SELECT content FROM audit_blog WHERE gid=800')->fetch_row()[0] !== $guide) {
    throw new RuntimeException('Standalone page body mismatch');
}
$gallery=file_get_contents(__DIR__.'/gallery-emlog.md');
if (hash('sha256',$gallery) !== ($site['guides'][3]['hash'] ?? '')) throw new RuntimeException('Rebuild the gallery fixtures');
$stmt=$db->prepare("INSERT INTO audit_blog (gid,title,date,content,excerpt,author,sortid,hide,checked,type)
    VALUES (801,'图文阅读',1609459201,?,'',1,0,'n','y','page')");
$stmt->bind_param('s',$gallery);
$stmt->execute();
$stmt = $db->prepare('INSERT INTO audit_blog (gid,title,date,content,excerpt,cover,sortid,top,tags)
    VALUES (?,?,?,?,?,?,?,?,?)');
foreach ($site['posts'] as $p) {
    $category = ['Demo'=>2,'Tutorial'=>3][$p['categories'][1]];
    $pin = !empty($p['pin']) ? 'y' : 'n';
    $cover = ltrim($p['image']['path'] ?? '', '/');
    $description = $p['description'] ?? '';
    $ids = [];
    foreach ($p['tags'] as $name) {
        if (!isset($tags[$name])) $tags[$name] = ['id'=>count($tags)+1,'posts'=>[]];
        $tags[$name]['posts'][] = $p['id'];
        $ids[] = $tags[$name]['id'];
    }
    $list = implode(',', $ids);
    $stmt->bind_param('isisssiss', $p['id'], $p['title'], $p['date'], $p['body'], $description, $cover, $category, $pin, $list);
    $stmt->execute();
    if (isset($p['image']['alt'])) {
        $field = $db->prepare("INSERT INTO audit_blog_fields (gid,field_key,field_value) VALUES (?,'chirpy_cover_caption',?)");
        $field->bind_param('is',$p['id'],$p['image']['alt']);
        $field->execute();
    }
    $saved = $db->query('SELECT content FROM audit_blog WHERE gid='.(int)$p['id'])->fetch_row()[0];
    if (hash('sha256',$saved) !== $p['hash']) throw new RuntimeException('Body mismatch');
}
$stmt = $db->prepare('INSERT INTO audit_tag (tid,tagname,gid) VALUES (?,?,?)');
foreach ($tags as $name=>$data) {
    $ids = implode(',', $data['posts']);
    $stmt->bind_param('iss',$data['id'],$name,$ids);
    $stmt->execute();
}
file_put_contents('config.php', <<<'CONFIG'
<?php
define('DB_HOST','127.0.0.1:'.getenv('AUDIT_PORT'));
const DB_NAME = 'chirpy_test';
const DB_PREFIX = 'audit_';
const DB_USER = 'chirpy_read';
define('DB_PASSWD',getenv('AUDIT_READ'));
define('AUTH_KEY',getenv('AUDIT_READ'));
const AUTH_COOKIE_NAME = 'chirpy_local_audit';
CONFIG
);
echo count($site['posts'])." EMLOG article bodies verified\n";
