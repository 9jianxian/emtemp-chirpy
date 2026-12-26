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
