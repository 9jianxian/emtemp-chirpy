<?php if (!defined('EMLOG_ROOT')) { exit('error!'); } ?>
<div class="ch-empty text-muted">
    <i class="<?= ch_e($listIcon ?: 'far fa-folder-open') ?> fa-fw" aria-hidden="true"></i>
    <p><?= $section === '搜索结果' ? '没有找到相关文章，请尝试其他关键词。' : '暂时没有可显示的内容。' ?></p>
    <a href="<?= ch_e(BLOG_URL) ?>">返回首页</a>
</div>
