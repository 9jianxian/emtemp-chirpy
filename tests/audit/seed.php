<?php
// CLI only. The runner supplies a temporary server, random credentials and a fresh schema.
if (PHP_SAPI !== 'cli') exit(1);
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
$port = (int)getenv('AUDIT_PORT');
$key = getenv('AUDIT_KEY');
if (!$key || !$port) exit(1);
$db = new mysqli('127.0.0.1', 'audit_boot', $key, 'chirpy_test', $port);
$db->set_charset('utf8mb4');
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
$options = array_replace($options, [
    'blogurl'=>$site['url'].'/', 'detect_url'=>'n', 'blogname'=>$config['title'], 'bloginfo'=>$config['tagline'],
    'nonce_templet'=>'chirpy-emlog', 'language'=>'zh_CN', 'index_lognum'=>$config['paginate'],
    'active_plugins'=>'', 'widget_title'=>'', 'widgets1'=>'', 'apikey'=>'', 'footer_info'=>''
]);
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
