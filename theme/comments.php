<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }
if (!$isArticle) return;
if ($kind === 'post') doAction('log_related', $logData);
$list = $data['comments'] ?? [];
$open = ($data['allow_remark'] ?? 'n') === 'y';
if (!$open && empty($list['commentStacks'])) return;
$canPost = $open && (ISLOGIN || Option::get('login_comment') !== 'y');
$show = static function ($ids, $depth = 0) use (&$show, $list, $canPost) {
    foreach ($ids as $id):
        $row = $list['comments'][$id];
        ?>
        <div class="py-3 border-top" id="<?= (int)$id ?>">
            <strong><?= ch_e($row['poster']) ?></strong>
            <small class="text-muted ms-2"><?= ch_e($row['date']) ?></small>
            <div class="mt-2"><?= $row['content'] ?></div>
            <?php if ($canPost && $depth < 4): ?>
                <button type="button" class="btn btn-link btn-sm ps-0" data-reply="<?= (int)$id ?>">回复</button>
            <?php endif; ?>
            <?php if ($depth < 5 && $row['children']): ?>
                <div class="ms-3"><?php $show($row['children'], $depth + 1); ?></div>
            <?php endif; ?>
        </div>
    <?php endforeach;
};
?>
<section id="comments" class="pt-3 pb-4">
    <h2 class="mb-3">评论</h2>
    <?php $show($list['commentStacks'] ?? []); ?>
    <?= $list['commentPageUrl'] ?? '' ?>
    <?php if ($canPost): ?>
        <form method="post" action="<?= ch_e(BLOG_URL) ?>index.php?action=addcom" id="commentform">
            <input type="hidden" name="gid" value="<?= $logid ?>">
            <input type="hidden" name="pid" value="0">
            <button type="button" class="btn btn-link ps-0" id="cancel-reply" hidden>取消回复</button>
            <textarea class="form-control mb-3" rows="4" name="comment" placeholder="写下评论" required></textarea>
            <?php if (!ISLOGIN): ?>
                <div class="row">
                    <?php foreach (['name'=>'昵称 *', 'mail'=>'邮箱', 'url'=>'网址'] as $key=>$hint): ?>
                        <div class="col-md-4 mb-3">
                            <input class="form-control" name="com<?= $key ?>" type="<?= ['name'=>'text','mail'=>'email','url'=>'url'][$key] ?>"
                                value="<?= ch_e($data['ck' . $key] ?? '') ?>" placeholder="<?= $hint ?>" <?= $key === 'name' ? 'required' : '' ?>>
                        </div>
                    <?php endforeach; ?>
                </div>
                <?= $data['verifyCode'] ?? '' ?>
            <?php endif; ?>
            <button type="submit" class="btn btn-outline-primary">发表评论</button>
        </form>
    <?php elseif ($open): ?>
        <a href="<?= ch_e(BLOG_URL) ?>admin/">登录后发表评论</a>
    <?php endif; ?>
</section>
