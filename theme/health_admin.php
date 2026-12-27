<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }
if (!ISLOGIN || !defined('ROLE') || ROLE!=='admin' || !function_exists('_g') || (string)_g('ch_health')!=='1') {
    http_response_code(403);
    exit;
}
require_once View::getView('module');
require_once View::getView('catalog');
require_once View::getView('app_icon');
$nonce=ch_admin_headers();

// Compare shipped files only. This local list is not an independent signature.
function chirpy_files_ok()
{
    $root=str_replace('\\','/',__DIR__).'/';
    $manifest=$root.'views/integrity.json';
    if (str_replace('\\','/',(string)realpath($manifest))!==$manifest || @filesize($manifest)>524288) return false;
    $files=json_decode((string)@file_get_contents($manifest),true);
    if (!isset($files['module.php'],$files['views/worker.js'],$files['assets/js/health.js'])) return false;
    foreach ($files as $name=>$digest) {
        if (!preg_match('~^[a-z0-9_+.@/-]+$~iD',$name) || strpos($name,'..')!==false || $name[0]==='/') return false;
        $file=$root.$name;
        if (str_replace('\\','/',(string)realpath($file))!==$file || !is_file($file) ||
            !is_string($digest) || @hash_file('sha256',$file)!==$digest) return false;
    }
    return true;
}
function chirpy_health_report()
{
    $results=[];
    $add=static function ($id,$title,$state,$message) use (&$results) {
        $results[$id]=['title'=>$title,'state'=>$state,'advice'=>$message];
    };
    $add('runtime','PHP 运行环境',PHP_VERSION_ID>=70400?'ok':'fix','最低要求 PHP 7.4，建议使用仍获安全维护的版本。');
    $extensions=function_exists('mb_substr') && function_exists('json_encode') && function_exists('hash_hmac')
        && class_exists('DOMDocument') && extension_loaded('libxml');
    $add('extensions','文本与校验扩展',$extensions?'ok':'fix','需要 mbstring、DOM、libxml、JSON 和 hash。');
    $add('files','主题文件',chirpy_files_ok()?'ok':'fix','按随包清单核对公共文件。异常时请先核对版本和本地修改，再从可信安装包恢复。');
    $https=parse_url(BLOG_URL,PHP_URL_SCHEME)==='https';
    $direct=!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS']!=='off';
    $add('https','HTTPS',$https?($direct?'ok':'unknown'):'advice',!$https
        ? '站点地址未配置为 HTTPS。公网离线服务需要可信的 HTTPS 地址。'
        : ($direct ? '站点地址和 PHP 当前请求均为 HTTPS。'
            : '站点地址为 HTTPS，PHP 未直接检测到 HTTPS。代理终止 TLS 时可能出现此情况，请在本机 PWA 查看浏览器环境。'));
    $cookie=session_get_cookie_params();
    $add('session','PHP 会话 Cookie',!empty($cookie['httponly']) && !empty($cookie['secure']) && !empty($cookie['samesite'])?'ok':'advice',
        '仅检查 PHP 会话参数。请在 HTTPS 下核对 Secure、HttpOnly 和 SameSite，并另查实际登录 Cookie。');
    $add('headers','公网响应头','unknown','请在浏览器中核对前台最终响应头。反向代理可能改写 CSP、HSTS 和 Referrer-Policy。');
    $config=json_decode((string)@file_get_contents(View::getView('views/config','.json')),true);
    [$source]=ch_sources($config['assetsCommit'] ?? '');
    $add('source','公共资源配置',$source==='invalid'?'fix':'ok',[
        'invalid'=>'镜像地址未通过检查，已回退本站。请核对 HTTPS 目录。',
        'public'=>'公开页面使用公共库。未联网检查可用性。','hosted'=>'公开页面使用静态托管。请核对部署版本。',
        'local'=>'主题依赖使用本站副本。'
    ][$source]);
    $override=$source==='local' && ch_option('assets')!=='local';
    $add('conflict','设置优先级',$override?'advice':'ok',$override?'隐私模式、限制执行或本地常量优先于已保存的 CDN 设置。':'资源来源没有被强制切换。');
    $cache=ChirpyCatalog::enabled('tags') || ChirpyCatalog::enabled('related');
    $add('cache','服务器缓存',$cache && ChirpyCatalog::diagnose()!=='ok'?'fix':'ok',
        $cache?'已检查临时写入、锁和回读。异常时请用缓存面板自检。':'缓存已关闭，跳过试写。');
    $pwa=ch_option('pwa');
    $icons=true;
    foreach ([192,512] as $size) {
        if (trim(ch_option('pwa_icon_'.$size))!=='' && !ch_app_icon($size)) $icons=false;
    }
    $add('icons','应用图标',$icons?'ok':'advice',$icons?'使用原版或符合尺寸的本站 PNG。':'无法核实自定义图标，已回退原版。');
    $add('pwa','应用模式',in_array($pwa,['','0','1','offline'],true)?'ok':'fix',
        $pwa==='offline'?'离线提示已开启。访问公开前台页面时自动注册，也可以在下方手动注册。':($pwa==='1'?'仅安装，不注册新服务。':'未启用应用安装。'));
    $add('performance','图片与阅读',ch_option('image_size')==='1'?'ok':'advice','含大量本站上传图片的长文可启用正文尺寸补全。低带宽站点可预览性能方案。');
    $add('policy','正文与插件',ch_option('csp')==='2'?'advice':'ok','限制执行会阻止内联和外站脚本。开放投稿时建议启用安全渲染，并单独核查插件。');
    return ['schema'=>1,'checks'=>$results];
}
$method=$_SERVER['REQUEST_METHOD'] ?? '';
$report=null;
if ($method==='POST') {
    $token=(string)LoginAuth::getToken();
    if ($token==='' || !hash_equals($token,Input::postStrVar('token'))) { http_response_code(403); exit; }
    LoginAuth::checkToken();
    $action=Input::postStrVar('operation');
    if ($action==='register') {
        // Recheck the session and current mode before a browser-local action.
        // No URL or scope is accepted from the request.
        header('Content-Type: application/json; charset=UTF-8');
        echo json_encode(['offline'=>ch_option('pwa')==='offline']);
        exit;
    }
    if (!in_array($action,['inspect','export'],true)) { http_response_code(400); exit; }
    $report=chirpy_health_report();
    if ($action==='export') {
        header('Content-Type: application/json; charset=UTF-8');
        header('Content-Disposition: attachment; filename="chirpy-health.json"');
        echo json_encode($report,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE);
        exit;
    }
} elseif ($method!=='GET') { http_response_code(405); exit; }
$token=LoginAuth::genToken();
$mode=ch_option('pwa');
$labels=['ok'=>'正常','advice'=>'建议优化','fix'=>'需要处理','unknown'=>'无法确认'];
ch_admin_start('health','站点检查',$nonce);
$colors=['ok'=>'success','advice'=>'warning','fix'=>'danger','unknown'=>'secondary'];
?>
<div class="card shadow-sm card-body">
<p>手动核对本站文件和设置，不访问外站。已开启服务器缓存时会试写并清理临时文件。导出会重新检查，仅包含固定项目、状态和建议。</p>
<form method="post" action="index.php?chirpy_health=1">
<input type="hidden" name="token" value="<?= ch_e($token) ?>">
<button class="btn btn-sm btn-primary" name="operation" value="inspect">开始检查</button>
<button class="btn btn-sm btn-outline-secondary" name="operation" value="export">导出脱敏报告</button>
</form></div>
<?php if ($report): ?><section class="card shadow-sm card-body" aria-label="检查结果">
<?php foreach ($report['checks'] as $id=>$row): ?>
<article id="check-<?= ch_e($id) ?>"><strong class="badge badge-<?= $colors[$row['state']] ?>" data-state="<?= ch_e($row['state']) ?>"><?= $labels[$row['state']] ?></strong>
<b><?= ch_e($row['title']) ?></b><p><?= ch_e($row['advice']) ?></p></article>
<?php endforeach; ?></section><?php endif; ?>
<section class="card shadow-sm card-body" id="ch-browser" data-scope="<?= ch_e(BLOG_URL) ?>" data-mode="<?= ch_e($mode) ?>">
<h2 class="h6 text-primary font-weight-bold">本机 PWA</h2>
<p><?php if ($mode==='offline'): ?>
离线提示已开启。访问公开前台页面时自动注册，无需退出登录。也可在此手动注册本机服务。安装应用请前往公开首页。
<?php elseif ($mode==='1'): ?>
当前为「仅安装」，不会注册离线服务。需要离线功能请在模板设置中选择「安装与离线提示」。
<?php else: ?>
PWA 已关闭。旧的离线服务将在浏览器联网完成更新后注销。
<?php endif; ?></p>
<p id="ch-environment">若无法读取浏览器环境，请检查站点地址和后台脚本加载情况。</p>
<p role="status">这里只显示当前浏览器在本站的状态。注册和检查更新会访问本站。</p>
<div class="controls">
<button class="btn btn-sm btn-outline-secondary" data-operation="read">查看状态</button>
<?php if ($mode==='offline'): ?>
<button class="btn btn-sm btn-primary" data-operation="register">注册本机服务</button>
<?php endif; ?>
<button class="btn btn-sm btn-outline-secondary" data-operation="update">检查更新</button>
<button class="btn btn-sm btn-outline-secondary" data-operation="clear">清空静态缓存</button>
</div></section>
<script defer src="<?= ch_e('/'.ltrim((string)parse_url(TEMPLATE_URL, PHP_URL_PATH), '/')) ?>assets/js/health.js?v=1201.1"></script>
<?php ch_admin_end($nonce); ?>
