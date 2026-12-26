<?php if (!defined('EMLOG_ROOT')) { exit('error!'); }
$menuLink = static function ($item) {
    ?>
    <a class="nav-link" href="<?= ch_e($item['url']) ?>"<?= $item['blank'] ? ' target="_blank" rel="noopener noreferrer"' : '' ?><?= $item['active'] ? ' aria-current="page"' : '' ?>>
        <i class="fa-fw <?= ch_e($item['icon']) ?>" aria-hidden="true"></i>
        <span><?= ch_e($item['title']) ?></span>
    </a>
    <?php
};
?>
<ul class="nav ch-menu">
    <?php foreach ($navigation as $index=>$item): ?>
        <li class="nav-item<?= $item['active'] ? ' active' : '' ?>">
            <?php if (!$item['children']): ?>
                <?php $menuLink($item); ?>
            <?php else: ?>
                <div class="ch-menu-row">
                    <?php $menuLink($item); ?>
                    <button type="button" aria-label="切换<?= ch_e($item['title']) ?>子菜单" aria-controls="ch-menu-<?= $index ?>"
                        aria-expanded="<?= $item['expanded'] ? 'true' : 'false' ?>"><i class="fas fa-angle-right" aria-hidden="true"></i></button>
                </div>
                <ul id="ch-menu-<?= $index ?>" class="ch-submenu"<?= $item['expanded'] ? '' : ' hidden' ?>>
                    <?php foreach ($item['children'] as $child): ?>
                        <li><?php $menuLink($child); ?></li>
                    <?php endforeach; ?>
                </ul>
            <?php endif; ?>
        </li>
    <?php endforeach; ?>
</ul>
