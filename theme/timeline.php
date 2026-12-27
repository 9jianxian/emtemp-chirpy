<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

// Use the same timezone as the upstream year labels. Find adjacent nonempty
// years with range queries instead of building a PHP array of every date.
function ch_timeline($mode, $logid)
{
    $db = Database::getInstance();
    $sql = ' FROM ' . DB_PREFIX . "blog WHERE type='blog' AND hide='n' AND checked='y' AND date<=" . time();
    $row = $db->once_fetch_array('SELECT MAX(date) AS n' . $sql);
    $latest = $row['n'] ?? null;
    if ($latest === null) return null;
    $latestYear = (int)date('Y', (int)$latest);
    $year = (int)Input::getIntVar('ch_year');
    if ($year < 1900 || $year > $latestYear) $year = $latestYear;
    $start = mktime(0, 0, 0, 1, 1, $year);
    $end = mktime(0, 0, 0, 1, 1, $year + 1);
    $condition = " AND date>=$start AND date<$end";
    // One pass for the count and both nonempty neighbours. Keep local year
    // boundaries in PHP so MySQL's session timezone cannot shift an article.
    $stats = $db->once_fetch_array("SELECT SUM(date>=$start AND date<$end) AS n,
        MAX(CASE WHEN date<$start THEN date END) AS older,
        MIN(CASE WHEN date>=$end THEN date END) AS newer" . $sql);
    $count = (int)($stats['n'] ?? 0);
    $pages = $mode === 'batch' ? max(1, (int)ceil($count / 100)) : 1;
    $part = min($pages, max(1, (int)Input::getIntVar('ch_part')));
    $limit = $mode === 'batch' ? ' LIMIT ' . (($part - 1) * 100) . ',100' : '';
    $before = $stats['older'] ?? null;
    $after = $stats['newer'] ?? null;
    $root = $logid && !Input::getStrVar('chirpy') ? Url::log($logid) : BLOG_URL . '?chirpy=archives';
    $base = $root . (strpos($root, '?') === false ? '?' : '&') . 'ch_year=';
    $links = [];
    if ($after !== null) $links[] = [$base . date('Y', $after), '← ' . date('Y', $after)];
    if ($part > 1) $links[] = [$base . $year . '&ch_part=' . ($part - 1), '上一页'];
    $links[] = ['', $year . ' 年 · ' . $count . ' 篇' . ($pages > 1 ? " · $part/$pages" : '')];
    if ($part < $pages) $links[] = [$base . $year . '&ch_part=' . ($part + 1), '下一页'];
    if ($before !== null) $links[] = [$base . date('Y', $before), date('Y', $before) . ' →'];
    return compact('condition','limit','links','pages');
}

function ch_timeline_links($window)
{
    ?>
    <nav class="ch-timeline d-flex flex-wrap align-items-center justify-content-center gap-2 my-3" aria-label="归档年份和分页">
        <?php foreach ($window['links'] as [$url,$label]): ?>
            <?php if ($url): ?><a class="post-tag" href="<?= ch_e($url) ?>"><?= ch_e($label) ?></a>
            <?php else: ?><span class="text-muted small" aria-current="page"><?= ch_e($label) ?></span><?php endif; ?>
        <?php endforeach; ?>
    </nav>
    <?php
}
