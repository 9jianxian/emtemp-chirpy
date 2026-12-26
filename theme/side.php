<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }
?>
<section data-widget="<?= ch_e($key) ?>"<?= $kind === 'newlog' ? ' id="access-lastmod"' : '' ?>>
    <?php if ($title !== ''): ?>
        <h2 class="panel-heading"><?= ch_e($title) ?></h2>
    <?php endif; ?>
    <?php if ($kind === 'blogger'): ?>
        <div class="content ch-profile">
            <a href="<?= ch_e(Url::author($uid)) ?>">
                <img src="<?= ch_e($photo) ?>" alt="" width="48" height="48" class="rounded-circle">
                <strong><?= ch_e($profile['name'] ?? Option::get('blogname')) ?></strong>
            </a>
            <p><?= nl2br(ch_e($profile['des_orig'] ?? '')) ?></p>
        </div>
    <?php elseif ($kind === 'search'): ?>
        <form class="ch-search" role="search" method="get" action="<?= ch_e(BLOG_URL) ?>">
            <button type="submit" aria-label="搜索"><i class="fas fa-search fa-fw" aria-hidden="true"></i></button>
            <input type="search" name="keyword" aria-label="站内搜索" placeholder="搜索..." required>
        </form>
    <?php elseif ($kind === 'calendar'): ?>
        <div class="ch-calendar content" data-month="<?= ch_e($month) ?>" data-today="<?= date('Ymd') ?>"
             data-days="<?= htmlspecialchars(json_encode($dates['days'], JSON_UNESCAPED_SLASHES), ENT_QUOTES, 'UTF-8') ?>">
            <div class="ch-month">
                <button type="button" data-step="-12" aria-label="上一年">«</button>
                <button type="button" data-step="-1" aria-label="上个月">‹</button>
                <strong aria-live="polite"><?= substr($month, 0, 4) ?> 年 <?= (int)substr($month, 4) ?> 月</strong>
                <button type="button" data-step="1" aria-label="下个月">›</button>
                <button type="button" data-step="12" aria-label="下一年">»</button>
            </div>
            <div class="ch-week" aria-hidden="true"><?php foreach (['一','二','三','四','五','六','日'] as $day): ?><span><?= $day ?></span><?php endforeach; ?></div>
            <div class="ch-days"></div>
            <noscript><a href="<?= ch_e(Url::record($month)) ?>">查看本月文章</a></noscript>
        </div>
    <?php elseif ($kind === 'tag'): ?>
        <div class="d-flex flex-wrap mt-3 mb-1 me-3">
            <?php foreach ($items as $item): ?>
                <a class="post-tag btn btn-outline-primary" href="<?= ch_e($item['url']) ?>" title="<?= $item['count'] ?> 篇文章"><?= ch_e($item['title']) ?></a>
            <?php endforeach; ?>
        </div>
    <?php elseif ($kind === 'sort' || $kind === 'archive'): ?>
        <ul class="content list-unstyled ps-0 pb-1 ms-1 mt-2 ch-counts">
            <?php if ($kind === 'sort'): ?>
                <?php foreach ($items as $group): ?>
                    <li>
                        <a href="<?= ch_e($group['url']) ?>"><span><?= ch_e($group['title']) ?></span><small><?= $group['count'] ?></small></a>
                        <?php if ($group['children']): ?>
                            <ul class="list-unstyled">
                                <?php foreach ($group['children'] as $child): ?>
                                    <li><a href="<?= ch_e($child['url']) ?>"><span><?= ch_e($child['title']) ?></span><small><?= $child['count'] ?></small></a></li>
                                <?php endforeach; ?>
                            </ul>
                        <?php endif; ?>
                    </li>
                <?php endforeach; ?>
            <?php else: ?>
                <?php foreach ($dates['months'] as $item): ?>
                    <li><a href="<?= ch_e($item['url']) ?>"><span><?= ch_e($item['name']) ?></span><small><?= $item['count'] ?></small></a></li>
                <?php endforeach; ?>
            <?php endif; ?>
        </ul>
    <?php elseif ($kind === 'twitter' || $kind === 'newcomm'): ?>
        <ul class="content list-unstyled ps-0 pb-1 ms-1 mt-2 ch-feed">
            <?php foreach ($items as $item):
                $user = $users[$item['uid']] ?? [];
                $person = $item['name'] ?? $user['name'] ?? '访客';
                $portrait = ch_widget_avatar($user);
                ?>
                <li>
                    <div class="ch-byline">
                        <?php if ($portrait): ?>
                            <img class="rounded-circle" src="<?= ch_e($portrait) ?>" alt="" loading="lazy" width="24" height="24">
                        <?php else: ?>
                            <i class="fas fa-user fa-fw" aria-hidden="true"></i>
                        <?php endif; ?>
                        <strong class="text-truncate"><?= ch_e($person) ?></strong>
                        <small><?= ch_e(is_numeric($item['date']) ? smartDate((int)$item['date']) : $item['date']) ?></small>
                    </div>
                    <?php if ($kind === 'newcomm'): ?>
                        <a href="<?= ch_e($item['url']) ?>"><?= ch_e($item['text']) ?></a>
                    <?php else: ?>
                        <div class="ch-note"><?= $item['html'] ?></div>
                    <?php endif; ?>
                </li>
            <?php endforeach; ?>
        </ul>
    <?php elseif ($kind === 'custom_text'): ?>
        <!-- EMLOG custom widgets are administrator-authored HTML, like the native template. -->
        <div class="content ch-custom"><?= $custom[$key]['content'] ?></div>
    <?php else: ?>
        <ul class="content list-unstyled ps-0 pb-1 ms-1 mt-2">
            <?php foreach ($items as $item): ?>
                <li class="text-truncate lh-lg">
                    <a href="<?= ch_e($item['url']) ?>" title="<?= ch_e(($item['description'] ?? '') ?: $item['title']) ?>"<?= $kind === 'link' ? ' target="_blank" rel="noopener noreferrer"' : '' ?>>
                        <?php if (!empty($item['icon'])): ?><img src="<?= ch_e($item['icon']) ?>" alt="" width="18" height="18" loading="lazy"><?php endif; ?>
                        <?= ch_e($item['title']) ?>
                    </a>
                </li>
            <?php endforeach; ?>
        </ul>
    <?php endif; ?>
</section>
