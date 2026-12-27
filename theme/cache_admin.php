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
header('X-Content-Type-Options: nosniff');
$nonce=base64_encode(random_bytes(18));
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; style-src 'self' 'nonce-$nonce'; font-src 'self'; img-src 'self' data:", false);
$method = $_SERVER['REQUEST_METHOD'] ?? '';
$advice = [
    'ok'=>'目录、独占锁、写入、读取校验与清理均通过。',
    'key'=>'请检查站点 AUTH_KEY 是否已配置且至少 16 字节。',
    'directory'=>'请核对缓存目录的真实路径、所有者和写入权限，避免使用链接目录。',
    'lock'=>'独占锁不可用。请稍后重试，若持续失败请检查文件锁支持与锁文件权限。',
    'write'=>'写入失败。请检查磁盘配额和目录写入权限。',
    'read'=>'回读校验失败。请检查文件系统是否支持一致读取和原子替换。',
    'cleanup'=>'试写文件清理失败，请检查目录删除权限。',
    'pending'=>'已检测到待刷新标记。请执行一次预热，若仍失败请检查文件锁和目录权限。'
];
if ($method==='POST') {
    $token = (string)LoginAuth::getToken();
    if ($token==='' || !hash_equals($token,Input::postStrVar('token'))) {
        http_response_code(403);
        exit('请求已失效，请返回并刷新缓存面板。');
    }
    LoginAuth::checkToken();
    $operation = Input::postStrVar('operation');
    $kind = Input::postStrVar('kind');
    if ($operation==='diagnose' && $kind==='all') {
        $message = $advice[ChirpyCatalog::diagnose()];
    } elseif ($operation==='refresh' && $kind==='all' && (ChirpyCatalog::enabled('tags') || ChirpyCatalog::enabled('related'))) {
        $message=ChirpyCatalog::invalidate() ? '已刷新缓存版本。下次访问时重新计算。' : '尚未完成刷新，请检查缓存目录与文件锁。';
    } elseif ($operation==='export' && $kind==='all') {
        $status = ChirpyCatalog::inspect();
        $export = ['available'=>(bool)$status,'skipped'=>$status['failed'] ?? 0];
        foreach (ChirpyCatalog::KINDS as $type=>$_) {
            $export[$type] = ['enabled'=>ChirpyCatalog::enabled($type),'slots'=>ChirpyCatalog::slots($type)] +
                array_intersect_key($status['counts'][$type] ?? [],array_flip(['live','stale','bytes','last','until']));
        }
        header('Content-Type: application/json');
        header('Content-Disposition: attachment; filename="chirpy-cache.json"');
        echo json_encode($export,JSON_PRETTY_PRINT);
        exit;
    } elseif ($operation==='warm' && ChirpyCatalog::enabled($kind)) {
        $totals = ['hit'=>0,'build'=>0,'bypass'=>0,'skip'=>0];
        if ($kind==='tags') {
            ChirpyCatalog::remember('tags','ch_tag_catalog');
            ++$totals[ChirpyCatalog::events()[$kind] ?? 'bypass'];
        }
        else {
            $db = Database::getInstance();
            $sorts = Cache::getInstance()->readCache('sort') ?: [];
            $query = $db->query('SELECT gid,sortid,tags FROM ' . DB_PREFIX . 'blog WHERE ' . ch_related_filter(0) .
                " AND LENGTH(COALESCE(password,''))=0 ORDER BY date DESC,gid DESC LIMIT 3");
            while ($row = $db->fetch_array($query)) {
                $categories = ch_categories($sorts,$row['sortid']);
                $tags = ch_tag_ids($row['tags']);
                if (!$categories && !$tags) { ++$totals['skip']; continue; }
                ch_related_ids((int)$row['gid'],$categories,$tags);
                ++$totals[ChirpyCatalog::events()[$kind] ?? 'bypass'];
            }
        }
        $message = ChirpyCatalog::KINDS[$kind].'预热 · 新建 '.$totals['build'].'，已命中 '.$totals['hit'].'，未写入 '.$totals['bypass'].'。';
        if (!array_sum($totals)) $message .= '没有可预热的公开文章。';
        if ($totals['skip']) $message .= '跳过无分类和标签的文章 '.$totals['skip'].' 篇。';
        if ($totals['bypass']) $message .= '页面仍可实时计算，请运行读写自检。';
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
            <button class="post-tag" name="operation" value="diagnose">读写自检</button>
            <?php if (ChirpyCatalog::enabled('tags') || ChirpyCatalog::enabled('related')): ?>
            <button class="post-tag" name="operation" value="refresh">刷新缓存</button>
            <?php endif; ?>
            <button class="post-tag" name="operation" value="export">导出状态 JSON</button>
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
<style nonce="<?= ch_e($nonce) ?>">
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
<p><a href="template.php?setting=1#ch-scale">缓存与归档设置</a> · 有效期 <?= ChirpyCatalog::minutes() ?> 分钟</p>
<p>刷新后下次访问时重新计算。清理仅影响当前站点的主题缓存。</p>
<?php if ($notice): ?><div role="status"><?= ch_e($notice) ?></div><?php endif; ?>
<?php if (!ChirpyCatalog::enabled('tags') && !ChirpyCatalog::enabled('related')): ?><p>缓存均已关闭，当前访问实时计算。</p>
<?php elseif (!$status): ?><p>尚未生成缓存或目录不可用。若预热失败，请检查站点密钥、目录权限和文件锁。</p>
<?php elseif ($status['failed']): ?><p>部分文件无法安全访问，已跳过。</p><?php endif; ?>
<?php if ($status): ?><p>缓存目录可读取。使用读写自检可核对写入和锁定权限。</p><?php endif; ?>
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
<p>自检将创建并移除一份临时文件。导出仅包含开关、容量、数量、字节数与时间，不含目录和文章内容。</p>
<p>面板只核对当前文件。不保存访问日志、正文或历史命中次数。</p>
<?php chirpy_cache_buttons('all',$token); ?>
</main></body></html>
