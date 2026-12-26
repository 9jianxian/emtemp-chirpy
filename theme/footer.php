<?php if (!defined('EMLOG_ROOT')) { exit('error!'); } ?>
<?php if (Option::get('icp') || Option::get('footer_info')): ?>
<div class="text-center text-muted small mb-3">
    <?php if (Option::get('icp')): ?>
        <a href="https://beian.miit.gov.cn/" rel="noopener"><?= ch_e(Option::get('icp')) ?></a>
    <?php endif; ?>
    <?= Option::get('footer_info') ?>
</div>
<?php endif; ?>
