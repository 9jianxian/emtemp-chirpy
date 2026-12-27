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
header('X-Content-Type-Options: nosniff');
$nonce=base64_encode(random_bytes(18));
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; style-src 'self' 'nonce-$nonce'; script-src 'nonce-$nonce'; font-src 'self'; img-src 'self' data:", false);
require_once View::getView('presets');
$plan=ch_performance_plan();
$labels=['0'=>'关闭','1'=>'开启','original'=>'原版','smart'=>'智能精简','minimal'=>'系统字体'];
$current=$defaults=[];
foreach ($plan as $key=>$row) {
    $allowed=$row[2] ?? ['0','1'];
    $value=ch_option($key);
    $defaults[$key]=$allowed[0];
    $current[$key]=in_array($value,$allowed,true)?$value:$allowed[0];
}
// Never enable third-party traffic just by selecting a profile or importing a file.
$config=json_decode(file_get_contents(View::getView('views/config','.json')),true);
[$source,$publicBase,$fullHost]=ch_sources($config['assetsCommit']);
$local=in_array($source,['local','invalid'],true);
$sourceLabel=['local'=>'仅本站','invalid'=>'地址无效，使用本站','public'=>$publicBase ?: 'jsDelivr','hosted'=>$fullHost][$source];
$profiles=ch_profiles($defaults);
$active='自定义';
foreach ($profiles as $entry) if ($entry[2]===$current) $active=$entry[0];
$stored=_g('ch_preset_original_v1');
$backup=is_array($stored)?$stored:[];
$method=$_SERVER['REQUEST_METHOD'] ?? '';
$posted=$method==='POST';
if (!$posted && $method!=='GET') { http_response_code(405); exit; }
$profile=$posted?Input::postStrVar('profile'):Input::getStrVar('profile',$backup?'restore':'visitor');
$command=$posted?Input::postStrVar('operation'):'';
$input='';
$operation=$backup?'restore':'apply';
if ($posted) {
    $token=(string)LoginAuth::getToken();
    if ($token==='' || !hash_equals($token,Input::postStrVar('token'))) {
        http_response_code(403);
        exit('会话已失效，请刷新页面。');
    }
    LoginAuth::checkToken();
    if ($command==='export') {
        header('Content-Type: application/json');
        header('Content-Disposition: attachment; filename="chirpy-performance.json"');
        echo json_encode(['format'=>'chirpy-performance-1','options'=>$current],JSON_PRETTY_PRINT);
        exit;
    }
}
if ($backup) {
    if (isset($backup['before'],$backup['applied'])) {
        $before=$backup['before'];
        $applied=$backup['applied'];
    } else {
        $legacy=array_slice($plan,0,8,true);
        if (!ch_valid_plan($backup,$legacy)) { http_response_code(409); exit('旧配置不完整，请核对模板设置。'); }
        $before=array_replace($current,$backup);
        $applied=array_replace($current,array_intersect_key($profiles['visitor'][2],$legacy));
    }
    if (!ch_valid_plan($before,$plan) || !ch_valid_plan($applied,$plan)) {
        http_response_code(409);
        exit('原配置不完整，请核对模板设置。');
    }
    if ($profile==='restore') {
        $next=$current;
        foreach ($current as $key=>$value) if ($value===$applied[$key]) $next[$key]=$before[$key];
        $label='恢复预览';
        $tip='保留应用后手动改动过的项目。';
    } elseif (isset($profiles[$profile])) {
        $operation='switch';
        [$label,$tip,$next]=$profiles[$profile];
        foreach ($current as $key=>$value) if ($value!==$applied[$key]) $before[$key]=$value;
        $tip.=' 切换后仍可恢复首次应用前的配置，切换前的手动修改也会保留在备份中。';
    } else { http_response_code(409); exit('请重新预览方案。'); }
} elseif ($posted && ($command==='preview' || $profile==='import')) {
    $input=stripslashes(Input::postStrVar('settings'));
    $data=strlen($input)<=4096?json_decode($input,true,5):null;
    if (!is_array($data) || count($data)!==2 || ($data['format'] ?? '')!=='chirpy-performance-1'
        || !ch_valid_plan($data['options'] ?? null,$plan)) {
        http_response_code(422);
        exit('请使用本面板导出的 JSON，仅支持预设中的 8 个选项。');
    }
    $next=array_replace($current,$data['options']);
    $profile='import';
    $label='导入预览';
    $tip='尚未保存。本站已关闭公共加速时，导入也会保留仅本站模式。';
    $input=json_encode($data);
} elseif (isset($profiles[$profile])) {
    [$label,$tip,$next]=$profiles[$profile];
} else {
    http_response_code(409);
    exit('请选择已提供的方案。');
}
$version=hash('sha256',json_encode([$current,$next,$profile,$operation,$backup,$source,$sourceLabel]));
if ($posted && !($command==='preview' && !$backup)) {
    if ($command!==$operation || !hash_equals($version,Input::postStrVar('version'))) {
        http_response_code(409);
        exit('设置已经变更，请刷新页面后重新预览。');
    }
    $snapshot=$operation==='restore'?[]:['before'=>$before ?? $current,'applied'=>$next];
    $settings=['ch_preset_original_v1'=>['depend'=>'','data'=>$snapshot]];
    foreach ($plan as $key=>$row) $settings['ch_'.$key]=['depend'=>'','data'=>$next[$key]];
    $ok=TplOptions::getInstance()->setTemplateOptions(Template::getCurrentTemplate(),$settings);
    $message=$operation==='restore'?'已恢复原配置，保留了后来手动调整的项目。':
        ($profile==='visitor'?'已应用低带宽推荐配置。':'已应用'.$label.'。');
    $_SESSION['chirpy_performance_notice']=$ok?$message:'未能保存配置，请检查模板设置插件。';
    if ($ok) {
        $history=$_SESSION['chirpy_performance_history'] ?? [];
        array_unshift($history,date('m-d H:i').' · '.$message);
        $_SESSION['chirpy_performance_history']=array_slice($history,0,5);
    }
    header('Location: index.php?chirpy_performance=1',true,303);
    exit;
}
$token=LoginAuth::genToken();
$notice=$_SESSION['chirpy_performance_notice'] ?? '';
unset($_SESSION['chirpy_performance_notice']);
$warnings=[];
if ($local) $warnings[]='仅本站模式下，公共库镜像、静态托管和故障记忆均不生效。';
elseif ($source==='hosted') $warnings[]='完整静态托管优先。请确认已上传对应版本的静态包并开启跨域访问。';
elseif ($next['font_mode']==='smart') $warnings[]='精简字体从本站传输。源站出口紧张时，可选择低带宽源站方案。';
if ($next['responsive']==='1' && ch_option('image_preview')==='1') $warnings[]='有合适缩略图时，响应式选图优先于低清预览。';
if ((ch_option('click_math')==='1' && $next['lazy_math']==='1') || (ch_option('click_diagrams')==='1' && $next['lazy_diagrams']==='1'))
    $warnings[]='同一内容同时开启点击和延迟加载时，以点击为准。';
?>
<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>性能优化 · Chirpy</title>
<link rel="stylesheet" href="<?= ch_e(TEMPLATE_URL) ?>assets/css/jekyll-theme-chirpy.css">
<style nonce="<?= ch_e($nonce) ?>">
body{background:var(--main-bg);color:var(--text-color);overflow-wrap:anywhere}
main{max-width:54rem;margin:auto;padding:2rem 1rem 4rem}h1{margin:1.4rem 0 .6rem}
section{padding:1rem 1.2rem;border:1px solid var(--main-border-color);border-radius:.85rem;background:var(--card-bg)}
article{display:flex;flex-wrap:wrap;gap:.25rem .75rem;justify-content:space-between;padding:.82rem 0}
article+article{border-top:1px solid var(--main-border-color)}
small{flex-basis:100%}small,p,del{color:var(--text-muted-color)}b{color:var(--link-color)}
button.post-tag{color:var(--link-color);background:transparent;margin-top:1rem;padding:.6rem 1rem}
button:hover{background:var(--tag-hover)}:focus-visible{outline:2px solid var(--link-color);outline-offset:3px}
[role=status]{border-left:3px solid var(--link-color);padding:.6rem 1rem}
nav{display:flex;gap:.5rem;flex-wrap:wrap;margin:1.25rem 0}
nav a{color:var(--link-color);border:1px solid var(--main-border-color);padding:.35rem .8rem;border-radius:2rem}
nav [aria-current]{background:var(--tag-hover);border-color:var(--link-color);font-weight:600}
aside{padding:.2rem 1rem;border-left:3px solid var(--link-color);margin:1rem 0}
aside p{margin:.3rem 0}textarea{background:var(--main-bg);color:inherit;border:1px solid var(--main-border-color);width:100%}
details{margin-top:1.5rem}summary{color:var(--link-color)}details p{margin-top:.6rem}
</style></head><body><main>
<a href="index.php">← 返回 EMLOG 后台</a>
<h1>性能优化</h1>
<?php if ($notice): ?><div role="status"><?= ch_e($notice) ?></div><?php endif; ?>
<p>当前方案 · <strong><?= ch_e($active) ?></strong>（按八项配置识别）</p>
<p><a href="template.php?setting=1#ch-cdn">匿名公开页面资源</a> · <?= ch_e($sourceLabel) ?></p>
<?php if ($backup): ?><a href="index.php?chirpy_performance=1">查看恢复预览</a><?php endif; ?>
<p>选择方案后先预览，确认后才会保存。所有方案保留资源来源。</p>
<nav aria-label="选择性能方案">
<?php foreach ($profiles as $id=>$info): ?>
<a href="index.php?chirpy_performance=1&amp;profile=<?= $id ?>"<?= $profile===$id?' aria-current="page"':'' ?>><?= $info[0] ?></a>
<?php endforeach; ?>
</nav>
<h2>预览 · <?= ch_e($label) ?></h2>
<p><?= ch_e($tip) ?></p>
<aside>
<p>当前 · <?= ch_e(ch_plan_estimate($current,$source)) ?></p>
<p>变更后 · <?= ch_e(ch_plan_estimate($next,$source)) ?></p>
<small>基于 390 px 首页样本冷访问的估算，已启用 gzip，不含自定义图片及插件。实际流量随内容和缓存变化。</small>
</aside>
<?php foreach ($warnings as $warning): ?><p><?= ch_e($warning) ?></p><?php endforeach; ?>
<section aria-label="配置预览">
<?php foreach ($plan as $key=>$row): ?>
<article><strong><?= $row[0] ?></strong><span><?= $labels[$current[$key]] ?>
<?php if ($current[$key]!==$next[$key]): ?> → <b><?= $labels[$next[$key]] ?></b><?php else: ?> · 保持<?php endif; ?></span>
<small><?= ch_e($row[1]) ?></small></article>
<?php endforeach; ?>
</section>
<p>保留公共资源来源、镜像地址、缓存、文章权限和其他插件配置。使用整页缓存时请在切换后刷新页面缓存。</p>
<form method="post" action="index.php?chirpy_performance=1">
<input type="hidden" name="token" value="<?= ch_e($token) ?>">
<input type="hidden" name="version" value="<?= $version ?>">
<input type="hidden" name="profile" value="<?= $profile ?>">
<?php if ($input!==''): ?><input type="hidden" name="settings" value="<?= ch_e($input) ?>"><?php endif; ?>
<button class="post-tag" name="operation" value="<?= $operation ?>"><?= $operation==='restore'?'恢复原配置':($operation==='switch'?'切换到'.$label:($profile==='visitor'?'一键应用低带宽配置':'应用'.$label)) ?></button>
<button class="post-tag" name="operation" value="export">导出当前配置</button>
</form>
<?php if (!$backup): ?>
<details><summary>导入配置</summary>
<p>选择文件或粘贴导出的 JSON，先预览再应用。仅导入上面的八项设置，文件最大 4096 字节。</p>
<input type="file" id="ch-import" aria-label="选择配置文件" accept=".json,application/json">
<output id="ch-file-result" aria-live="polite"></output>
<form method="post" action="index.php?chirpy_performance=1">
<input type="hidden" name="token" value="<?= ch_e($token) ?>">
<textarea aria-label="配置 JSON" name="settings" rows="6" maxlength="4096" required></textarea>
<button class="post-tag" name="operation" value="preview">预览导入</button>
</form></details>
<?php endif; ?>
<details><summary>本次会话记录</summary>
<p id="delivery">仅在此标签页查看最近的加速故障。</p>
<?php foreach ($_SESSION['chirpy_performance_history'] ?? [] as $line): ?><p><?= ch_e($line) ?></p><?php endforeach; ?>
</details>
<script nonce="<?= ch_e($nonce) ?>">
document.getElementById('ch-import')?.addEventListener('change',async e=>{
  const file=e.target.files[0], out=document.getElementById('ch-file-result'), input=document.querySelector('textarea');
  if (!file) return;
  input.value='';
  if(file.size>4096){out.textContent='文件过大';return;}
  try {input.value=await file.text();out.textContent='已读取，尚未保存';}
  catch {out.textContent='读取失败，请直接粘贴 JSON';}
});
try {
  const base='chirpy:delivery:'+new URL(<?= json_encode(TEMPLATE_URL,JSON_HEX_TAG) ?>,location.href).pathname;
  const now=Date.now();
  const recent=Object.keys(sessionStorage).filter(k=>k.startsWith(base+':') || k.startsWith(base+'assets/lib/:')).map(k=>JSON.parse(sessionStorage.getItem(k)))
    .filter(s=>s && s.failed>now-300000 && s.failed<=now);
  document.getElementById('delivery').textContent=recent.some(s=>s.until>now)?'此标签页有资源暂时切换到本站。':
    recent.length?'五分钟内遇到过资源回退。':'此标签页近五分钟没有加速故障记录。';
} catch {}
</script>
</main></body></html>
