<?php if (!defined('EMLOG_ROOT')) { exit('error!'); }
foreach ([
    'wechat'=>['微信扫码分享','fab fa-weixin',''],
    'weibo'=>['微博','fab fa-weibo','https://service.weibo.com/share/share.php?url='.$shareUrl.'&title='.$shareTitle],
    'qq'=>['QQ','fab fa-qq','https://connect.qq.com/widget/shareqq/index.html?url='.$shareUrl.'&title='.$shareTitle],
    'qzone'=>['QQ 空间','fas fa-star','https://sns.qzone.qq.com/cgi-bin/qzshare/cgi_qzshare_onekey?url='.$shareUrl.'&title='.$shareTitle],
    'native'=>['系统分享','fas fa-share-nodes','']
] as $service=>[$label,$class,$href]):
    if (ch_option('share_'.$service) !== '1') continue;
    if ($href): ?>
        <a href="<?= ch_e($href) ?>" target="_blank" rel="noopener noreferrer" data-bs-toggle="tooltip" title="<?= $label ?>" aria-label="<?= $label ?>"><i class="fa-fw <?= $class ?>"></i></a>
    <?php else: ?>
        <button type="button" class="btn" data-ch-share="<?= $service ?>" data-url="<?= ch_e(Url::log($logid)) ?>"
            data-bs-toggle="tooltip" title="<?= $label ?>" aria-label="<?= $label ?>"<?= $service === 'native' ? ' hidden' : ' aria-haspopup="dialog"' ?>><i class="fa-fw <?= $class ?>"></i></button>
    <?php endif;
endforeach; ?>
