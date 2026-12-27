<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }
if (!ISLOGIN || !defined('ROLE') || ROLE!=='admin' || !function_exists('_g')
    || (string)_g('ch_perf_panel')!=='1' || !is_callable(['TplOptions','getInstance'])) {
    http_response_code(403);
    exit;
}
require_once View::getView('module');
header('Cache-Control: private, no-store');
header('Referrer-Policy: no-referrer');
header('X-Frame-Options: DENY');
$plan = [
    'font_mode'=>['字体与图标','smart','本站提供精简字体，可减少访客下载量。若只有主机带宽较低且 CDN 稳定，建议保留原版字体。'],
    'cdn_memory'=>['记住 CDN 故障','1','连续故障后短暂回到本站。仅本站模式下不生效。'],
    'card_thumbs'=>['列表封面缩略图','1','只复用尺寸合适的现有缩略图。'],
    'responsive'=>['正文响应式图片','1','让浏览器按显示宽度选图。'],
    'image_size'=>['附件尺寸预留','1','按批读取本站图片尺寸，减轻布局跳动。'],
    'lazy_diagrams'=>['延迟加载图表','1','图表靠近视口时加载 Mermaid。'],
    'lazy_math'=>['延迟加载公式','1','有跨段公式、宏或编号时建议单独关闭。'],
    'low_cpu'=>['低性能设备优化','1','降低进度刷新频率，推迟远处代码着色。']
];
$labels = ['0'=>'关闭','1'=>'开启','original'=>'原版','smart'=>'智能精简','minimal'=>'系统字体'];
$stored = _g('ch_preset_original_v1');
$backup = is_array($stored) ? $stored : [];
$current = $next = [];
foreach ($plan as $key=>$row) {
    $allowed = $key==='font_mode' ? ['original','smart','minimal'] : ['0','1'];
    $value = ch_option($key);
    $current[$key] = in_array($value,$allowed,true) ? $value : $allowed[0];
    if ($backup && !in_array($backup[$key] ?? null,$allowed,true)) {
        http_response_code(409);
        exit('原配置不完整，请在模板设置中核对性能选项。');
    }
    // Preserve manual changes made after applying the recommendation.
    $next[$key] = !$backup ? $row[1] : ($current[$key]===$row[1] ? $backup[$key] : $current[$key]);
}
$operation = $backup ? 'restore' : 'apply';
$version = hash('sha256',json_encode([$current,$next,$operation]));
$method = $_SERVER['REQUEST_METHOD'] ?? '';
if ($method==='POST') {
    $token = (string)LoginAuth::getToken();
    if ($token==='' || !hash_equals($token,Input::postStrVar('token'))) {
        http_response_code(403);
        exit('会话已失效，请刷新页面。');
    }
    LoginAuth::checkToken();
    if (Input::postStrVar('operation')!==$operation || !hash_equals($version,Input::postStrVar('version'))) {
        http_response_code(409);
        exit('设置已经变更，请刷新页面后重新预览。');
    }
    // One native settings write. Never accept option names or values from POST.
    $settings = ['ch_preset_original_v1'=>['depend'=>'','data'=>$backup ? [] : $current]];
    foreach ($next as $key=>$value) $settings['ch_'.$key]=['depend'=>'','data'=>$value];
    $ok=TplOptions::getInstance()->setTemplateOptions(Template::getCurrentTemplate(),$settings);
    $_SESSION['chirpy_performance_notice']=$ok ?
        ($backup?'已恢复原配置，保留了后来手动调整的项目。':'已应用低带宽推荐配置。可随时在此恢复。') :
        '未能保存配置，请检查模板设置插件。';
    header('Location: index.php?chirpy_performance=1',true,303);
    exit;
}
if ($method!=='GET') { http_response_code(405); exit; }
$token = LoginAuth::genToken();
$notice = $_SESSION['chirpy_performance_notice'] ?? '';
unset($_SESSION['chirpy_performance_notice']);
?>
<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>性能优化 · Chirpy</title>
<link rel="stylesheet" href="<?= ch_e(TEMPLATE_URL) ?>assets/css/jekyll-theme-chirpy.css">
<style>
body{background:var(--main-bg);color:var(--text-color)}
main{max-width:54rem;margin:auto;padding:2rem 1rem 4rem}h1{margin:1.4rem 0 .6rem}
section{padding:1rem 1.2rem;border:1px solid var(--main-border-color);border-radius:.85rem;background:var(--card-bg)}
article{display:flex;flex-wrap:wrap;gap:.25rem .75rem;justify-content:space-between;padding:.82rem 0}
article+article{border-top:1px solid var(--main-border-color)}
small{flex-basis:100%}small,p,del{color:var(--text-muted-color)}b{color:var(--link-color)}
button.post-tag{color:var(--link-color);background:transparent;margin-top:1rem;padding:.6rem 1rem}
button:hover{background:var(--tag-hover)}:focus-visible{outline:2px solid var(--link-color);outline-offset:3px}
[role=status]{border-left:3px solid var(--link-color);padding:.6rem 1rem}
</style></head><body><main>
<a href="index.php">← 返回 EMLOG 后台</a>
<h1>性能优化</h1>
<?php if ($notice): ?><div role="status"><?= ch_e($notice) ?></div><?php endif; ?>
<p><?= $backup?'恢复预览 · 手动调整过的项目保持当前值。':'低带宽推荐 · 适合 1–3 Mbps 主机。请先核对以下变化。' ?></p>
<section aria-label="配置预览">
<?php foreach ($plan as $key=>$row): ?>
<article><strong><?= $row[0] ?></strong><span><?= $labels[$current[$key]] ?>
<?php if ($current[$key]!==$next[$key]): ?> → <b><?= $labels[$next[$key]] ?></b><?php else: ?> · 保持<?php endif; ?></span>
<small><?= $row[2] ?></small></article>
<?php endforeach; ?>
</section>
<p>公共资源来源、文章权限、缓存、导航和其他插件配置均保持不变。使用整页缓存时请在切换后刷新缓存。</p>
<form method="post" action="index.php?chirpy_performance=1">
<input type="hidden" name="token" value="<?= ch_e($token) ?>">
<input type="hidden" name="version" value="<?= $version ?>">
<button class="post-tag" name="operation" value="<?= $operation ?>"><?= $backup?'恢复原配置':'一键应用低带宽配置' ?></button>
</form>
</main></body></html>
