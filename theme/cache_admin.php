<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }
if (!ISLOGIN || !defined('ROLE') || ROLE!=='admin' || !function_exists('_g') || (string)_g('ch_cache_panel')!=='1') {
    http_response_code(403);
    exit;
}
require_once View::getView('catalog');
require_once View::getView('module');
header('Cache-Control: private, no-store');
header('Referrer-Policy: no-referrer');
header('X-Frame-Options: DENY');
$method = $_SERVER['REQUEST_METHOD'] ?? '';
if ($method==='POST') {
    $token = (string)LoginAuth::getToken();
    if ($token==='' || !hash_equals($token,Input::postStrVar('token'))) {
        http_response_code(403);
        exit('请求已失效，请返回并刷新缓存面板。');
    }
    LoginAuth::checkToken();
    $operation = Input::postStrVar('operation');
    $kind = Input::postStrVar('kind');
    if ($operation==='warm' && ChirpyCatalog::enabled($kind)) {
        if ($kind==='tags') ChirpyCatalog::remember('tags','ch_tag_catalog');
        else {
            $db = Database::getInstance();
            $sorts = Cache::getInstance()->readCache('sort') ?: [];
            $query = $db->query('SELECT gid,sortid,tags FROM ' . DB_PREFIX . 'blog WHERE ' . ch_related_filter(0) .
                " AND LENGTH(COALESCE(password,''))=0 ORDER BY date DESC,gid DESC LIMIT 3");
            while ($row = $db->fetch_array($query)) {
                ch_related_ids((int)$row['gid'],ch_categories($sorts,$row['sortid']),ch_tag_ids($row['tags']));
            }
        }
        $status = ChirpyCatalog::inspect();
        $message = !empty($status['counts'][$kind]['live']) ? '预热完成。' : '未能写入缓存，页面仍可实时计算。';
    } elseif (in_array($operation,['expired','clear'],true) && ($kind==='all' || isset(ChirpyCatalog::KINDS[$kind]))) {
        $status = ChirpyCatalog::inspect($operation,$kind);
        $message = $status ? "清理了 {$status['removed']} 份数据，跳过 {$status['failed']} 份。" : '缓存未初始化或暂时不可用。';
    } else {
        http_response_code(400);
        exit('无效操作。');
    }
    $_SESSION['chirpy_notice'] = $message;
    header('Location: index.php?chirpy_cache=1',true,303);
    exit;
}
if ($method!=='GET') { http_response_code(405); exit; }
$token = LoginAuth::genToken();
$status = ChirpyCatalog::inspect();
$notice = $_SESSION['chirpy_notice'] ?? '';
unset($_SESSION['chirpy_notice']);
function chirpy_cache_buttons($kind,$token)
{
    ?>
    <form method="post" action="index.php?chirpy_cache=1">
        <input type="hidden" name="token" value="<?= ch_e($token) ?>">
        <input type="hidden" name="kind" value="<?= ch_e($kind) ?>">
        <?php if ($kind==='all'): ?>
            <button class="post-tag" name="operation" value="expired">清理过期和无效数据</button>
            <details><summary>清空全部缓存</summary>
                <p>下次访问会重新计算已开启的缓存。文章和设置保持不变。</p>
                <button class="post-tag" name="operation" value="clear">确认清空</button>
            </details>
        <?php else: ?>
            <?php if (ChirpyCatalog::enabled($kind)): ?>
                <button class="post-tag" name="operation" value="warm">预热</button>
            <?php endif; ?>
            <button class="post-tag" name="operation" value="clear">清理此类</button>
        <?php endif; ?>
    </form>
    <?php
}
?>
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>缓存管理 · Chirpy</title>
<link rel="stylesheet" href="<?= ch_e(TEMPLATE_URL) ?>assets/css/jekyll-theme-chirpy.css">
<style>
body{background:var(--main-bg);color:var(--text-color);font-variant-numeric:tabular-nums}
#cache{width:min(94%,58rem);margin:3rem auto;padding:0 .5rem 2rem}
#cache h1{margin:2rem 0 .5rem}#cache h2{font-size:1.25rem;margin:0 0 1rem}
#cache .groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,21rem),1fr));gap:1rem;margin:1.5rem 0}
#cache section{padding:1.3rem;border:1px solid var(--main-border-color);border-radius:.8rem;background:var(--card-bg)}
#cache form{display:flex;align-items:baseline;flex-wrap:wrap;gap:.8rem}
#cache small,#cache p{color:var(--text-muted-color)}#cache button{background:transparent;color:var(--link-color);padding:.35rem .85rem}
#cache button:hover{background:var(--tag-hover)}#cache :focus-visible{outline:2px solid var(--link-color);outline-offset:3px}
#cache summary{color:var(--link-color)}#cache [role=status]{padding:.8rem;border-left:3px solid var(--link-color)}
</style>
</head>
<body><main id="cache">
<a href="index.php">← 返回 EMLOG 后台</a>
<h1>缓存管理</h1>
<p>Chirpy · 在模板设置的「大型站点」中独立启用各项缓存。清理操作仅影响当前站点的主题缓存。</p>
<?php if ($notice): ?><div role="status"><?= ch_e($notice) ?></div><?php endif; ?>
<?php if (!$status): ?><p>尚未生成缓存或目录不可用。若预热失败，请检查站点密钥、目录权限和文件锁。</p>
<?php elseif ($status['failed']): ?><p>部分文件无法安全访问，已跳过。</p><?php endif; ?>
<div class="groups">
<?php foreach (ChirpyCatalog::KINDS as $kind=>$label):
    $summary = $status['counts'][$kind] ?? [];
?>
<section aria-label="<?= $label ?>">
    <h2><?= $label ?> <small>· <?= ChirpyCatalog::enabled($kind)?'已开启':'已关闭' ?></small></h2>
    <strong><?= $summary['live'] ?? 0 ?> / <?= ChirpyCatalog::slots($kind) ?> 有效</strong>
    · <?= $summary['stale'] ?? 0 ?> 待清理 · <?= number_format(($summary['bytes'] ?? 0)/1024,1) ?> KiB
    <p>最近生成 <?= empty($summary['last'])?'—':date('m-d H:i:s',$summary['last']) ?><br>
    最早到期 <?= empty($summary['until'])?'—':date('m-d H:i:s',$summary['until']) ?></p>
    <p><?= $kind==='tags'?'统计已发布文章的双向标签关联。':'预热最近三篇公开文章的推荐编号。' ?></p>
    <?php chirpy_cache_buttons($kind,$token); ?>
</section>
<?php endforeach; ?>
</div>
<p>面板只核对当前文件。不保存访问日志、正文或历史命中次数。</p>
<?php chirpy_cache_buttons('all',$token); ?>
</main></body></html>
