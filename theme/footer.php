<?php if (!defined('EMLOG_ROOT')) { exit('error!'); } ?>
<?php if ($pwa): ?><div id="ch-install" class="small mb-3" hidden>
    <button type="button" class="btn btn-link btn-sm p-0">安装此站点为应用</button>
    <span hidden>在 Safari 的共享菜单中选择「添加到主屏幕」。</span>
    <a hidden href="<?= ch_e(BLOG_URL) ?>">返回首页</a>
</div><?php endif; ?>
<?php
$police = trim(ch_option('police'));
$footerText = trim(ch_option('footnote'));
if (Option::get('icp') || Option::get('footer_info') || $police || $footerText): ?>
<div class="ch-site-notes small mb-3">
    <?php if (Option::get('icp')): ?>
        <a href="https://beian.miit.gov.cn/" rel="noopener"><?= ch_e(Option::get('icp')) ?></a>
    <?php endif; ?>
    <?php if ($police): ?>
        <?php if (preg_match('/[0-9]{14,20}/', $police, $number)): ?>
            <a class="ms-1" href="https://beian.mps.gov.cn/#/query/webSearch?code=<?= $number[0] ?>" target="_blank" rel="noopener noreferrer"><?= ch_e($police) ?></a>
        <?php else: ?><?= ch_e($police) ?><?php endif; ?>
    <?php endif; ?>
    <?php if ($footerText !== ''): ?><div><?= nl2br(ch_e($footerText)) ?></div><?php endif; ?>
    <?= Option::get('footer_info') ?>
</div>
<?php endif; ?>
