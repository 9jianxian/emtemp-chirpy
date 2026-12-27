<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }
if (!$isArticle) return;
if ($kind === 'post') doAction('log_related', $logData);

$list = $data['comments'] ?? [];
$open = ($data['allow_remark'] ?? 'n') === 'y' && Option::get('iscomment') !== 'n';
if (!$open && empty($list['commentStacks'])) return;
$canPost = $open && (ISLOGIN || Option::get('login_comment') !== 'y');
$count = count($list['comments'] ?? []);

// The controller supplies public rows, their tree and the native page links.
// Use the existing user cache. Never send a visitor's email to an avatar service.
$show = static function ($ids, $depth = 0) use (&$show, $list, $canPost, $users, $author, $avatar) {
    foreach ($ids as $id):
        if (!isset($list['comments'][$id])) continue;
        $row = $list['comments'][$id];
        $uid = (int)($row['uid'] ?? 0);
        $poster = $row['poster'] ?: '访客';
        $initial = mb_substr(html_entity_decode($poster, ENT_QUOTES, 'UTF-8'), 0, 1, 'UTF-8');
        $photo = $uid === 1 ? $avatar : ($users[$uid]['avatar'] ?? '');
        if ($photo && !preg_match('~^(?:https?://|/)~i', $photo)) $photo = BLOG_URL . ltrim($photo, './');
        if ($photo && ch_option('privacy')==='1' && !ch_local_resource($photo)) $photo='';
        $url = $row['url'] ?? '';
        ?>
        <li class="ch-comment" id="<?= (int)$id ?>">
            <div class="ch-comment-head">
                <span class="ch-comment-avatar" aria-hidden="true">
                    <?php if ($photo): ?>
                        <img src="<?= ch_e($photo) ?>" alt="" loading="lazy" width="36" height="36">
                    <?php else: ?>
                        <?= ch_e($initial) ?>
                    <?php endif; ?>
                </span>
                <div class="ch-comment-meta">
                    <strong class="ch-poster"><?php if (preg_match('~^https?://~i', $url)): ?><a href="<?= ch_e($url) ?>" target="_blank" rel="ugc nofollow noopener noreferrer"><?= ch_e($poster) ?></a><?php else: ?><?= ch_e($poster) ?><?php endif; ?></strong>
                    <?php if ($uid === 1): ?><span class="ch-role">博主</span>
                    <?php elseif ($uid > 0 && $uid === $author): ?><span class="ch-role">作者</span><?php endif; ?>
                    <a class="ch-comment-time" href="#<?= (int)$id ?>"><?= ch_e($row['date']) ?></a>
                </div>
                <?php if ($canPost && $depth < 4): ?>
                    <button type="button" class="ch-reply" data-reply="<?= (int)$id ?>" aria-controls="commentform" aria-label="回复 <?= ch_e($poster) ?>"><i class="fas fa-reply" aria-hidden="true"></i> 回复</button>
                <?php endif; ?>
            </div>
            <div class="ch-comment-body"><?= $row['content'] ?></div>
            <?php if ($depth < 5 && !empty($row['children'])): ?>
                <ol class="ch-thread"><?php $show($row['children'], $depth + 1); ?></ol>
            <?php endif; ?>
        </li>
    <?php endforeach;
};
?>
<?php $fold = $kind === 'page' && ch_option('fold_comments') === '1'; ?>
<?php if ($fold): ?><details class="ch-comment-fold"<?= (int)($data['comment_page'] ?? 1) > 1 ? ' open' : '' ?>>
    <summary class="text-muted">评论<?= $count ? ' · ' . $count : '' ?></summary>
<?php endif; ?>
<section id="comments" aria-labelledby="ch-comments-title">
    <h2 id="ch-comments-title">评论<?php if ($count): ?> <span><?= $count ?></span><?php endif; ?></h2>
    <?php if (!empty($list['commentStacks'])): ?>
        <ol class="ch-thread"><?php $show($list['commentStacks']); ?></ol>
    <?php endif; ?>
    <?php if (!empty($list['commentPageUrl'])): ?>
        <nav class="ch-comment-pages" aria-label="评论分页"><?= $list['commentPageUrl'] ?></nav>
    <?php endif; ?>
    <?php if ($canPost): ?>
        <form method="post" action="<?= ch_e(BLOG_URL) ?>index.php?action=addcom" id="commentform" name="commentform">
            <input type="hidden" name="gid" value="<?= (int)$logid ?>">
            <input type="hidden" name="pid" id="comment-pid" value="0">
            <div class="ch-reply-context" aria-live="polite">
                <span id="reply-to"></span>
                <button type="button" class="ch-reply" id="cancel-reply" hidden>取消回复</button>
            </div>
            <label for="comment">评论内容</label>
            <textarea id="comment" rows="4" name="comment" placeholder="写下你的评论…" required></textarea>
            <?php if (!ISLOGIN): ?>
                <div class="ch-guest">
                    <?php foreach (['name'=>['昵称 *','text'], 'mail'=>['邮箱','email'], 'url'=>['网址','url']] as $key=>$field): ?>
                        <label><?= $field[0] ?>
                            <input name="com<?= $key ?>" type="<?= $field[1] ?>" autocomplete="<?= $key === 'name' ? 'nickname' : $field[1] ?>"
                                value="<?= ch_e($data['ck' . $key] ?? '') ?>" <?= $key === 'name' ? 'required' : '' ?>>
                        </label>
                    <?php endforeach; ?>
                </div>
                <?php if (!empty($data['verifyCode'])): ?>
                    <div class="ch-captcha">
                        <label>验证码 <?= $data['verifyCode'] ?></label>
                        <button type="button" class="ch-reply" id="refresh-captcha" hidden>换一张</button>
                    </div>
                <?php endif; ?>
            <?php endif; ?>
            <div class="ch-comment-actions">
                <?php if (Option::get('ischkcomment') === 'y' && !(ISLOGIN && User::haveEditPermission())): ?>
                    <small>评论审核通过后显示</small>
                <?php endif; ?>
                <button type="submit" id="comment_submit">发表评论</button>
            </div>
        </form>
    <?php elseif ($open): ?>
        <p class="ch-comment-notice"><a href="<?= ch_e(BLOG_URL) ?>admin/">登录后发表评论</a></p>
    <?php else: ?>
        <p class="ch-comment-notice">评论已关闭</p>
    <?php endif; ?>
</section>
<?php if ($fold): ?></details><?php endif; ?>
