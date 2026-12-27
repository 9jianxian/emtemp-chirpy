<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

$police = trim(ch_option('police'));
$footerText = trim(ch_option('footnote'));
$icp = trim((string)Option::get('icp'));
$footerHtml = (string)Option::get('footer_info');
if ($icp !== '' || trim($footerHtml) !== '' || $police !== '' || $footerText !== ''): ?>
<div class="ch-site-notes">
    <?php if ($icp !== ''): ?>
        <a href="https://beian.miit.gov.cn/" rel="noopener"><?= ch_e($icp) ?></a>
    <?php endif; ?>
    <?php if ($police): ?>
        <?php if (preg_match('/[0-9]{14,20}/', $police, $number)): ?>
            <a class="ms-1" href="https://beian.mps.gov.cn/#/query/webSearch?code=<?= $number[0] ?>" target="_blank" rel="noopener noreferrer"><?= ch_e($police) ?></a>
        <?php else: ?><?= ch_e($police) ?><?php endif; ?>
    <?php endif; ?>
    <?php if ($footerText !== ''): ?><div><?= nl2br(ch_e($footerText)) ?></div><?php endif; ?>
    <?= $footerHtml ?>
</div>
<?php endif; ?>
