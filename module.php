<?php
/**
 * Chirpy Theme Functions
 */
defined('EMLOG_ROOT') || exit('access denied!');


//======================================================================================

// 侧边栏

//======================================================================================

/**
 * 侧边栏：TOC目录
 * 
 */
function widget_toc(){
    if (!chirpy_is_post()) {
        return;
    }
    ?>
    <section id="toc-wrapper" class="ps-0 pe-4 mb-5">
        <h2 class="panel-heading ps-3 pt-2 mb-2">文章目录</h2>
        <nav id="toc" data-toc-start-level="<?= htmlspecialchars(_g('toc-data_start')) ?>" data-toc-end-level="<?= htmlspecialchars(_g('toc-data_end')) ?>" data-toc-collapse-depth="<?= htmlspecialchars(_g('toc-data_depth')) ?>">
        </nav>
    </section>
<?php
}
/**
 * 侧边栏：站点信息
 * 
 */
function widget_info(){
    if(empty(_g('info-switch'))){
        return;
    }
    ?>
    <section class="access-links" >
        <h2 class="panel-heading">站点信息</h2>
        <ul class="post-content pl-0 pb-1 ml-1 mt-2">
            <?= _g('info-data')?>
        </ul>
    </section>
<?php }
/**
 * 侧边栏：时间倒计时
 */
function widget_time_countdown(){
    if (chirpy_is_post()) {
        //return;
    }
    ?>
    <section>
        <h2 class="panel-heading">倒计时</h2>
        <div post-content ps-0 pb-1 ms-1 mt-2>
            <section class="joe_aside__item timelife">
                <div class="joe_aside__item-contain"></div>
            </section> 
        </div>
    </section>
<?php }
/**
 * 侧边栏：个人资料
 */
function widget_blogger($title){

    $userModel = new User_Model();
    $Log_Model = new Log_Model();
    $Comment_Model = new Comment_Model();

    $uid = UID ?: 0;
    $name = '';
    $bio = '';
    $avatar = BLOG_URL . "admin/views/images/avatar.svg";
    $article_amount = 0;
    $comment_amount = 0;
    $tag_count = 0;
    $user = $userModel->getOneUser($uid);
    if ($user) {
        $name = $user['nickname'];
        $bio = $user['description'];
        $avatar = $user['photo'] ?: BLOG_URL . "admin/views/images/avatar.svg";
        $article_amount = $Log_Model->getCount();//总文章数
        $comment_amount = $Comment_Model->getCommentNum(); //总评论数
        //$email = $user['email'];
        $user_comments = $Log_Model->getList($uid);
        $arr=[];
        foreach ($user_comments as $v) {
            if(!empty($v["tags"])){
                $arr1 = array_map('trim', explode(',', $v["tags"]));
                $arr = array_unique(array_merge($arr,$arr1));
            }
        } 
        $tag_count = count($arr);//总标签数

    }
    ?>
    <section>
        <h2 class="panel-heading"><?= $title ?></h2>
        <div class="post-content ps-0 pb-1 ms-1 mt-2 text-center">
            <a href="<?= Url::author($uid) ?>">
            <img src="<?= $avatar ?>" 
                    alt="avatar" 
                    class="rounded-circle mb-2" 
                    style="width: 80px; height: 80px; object-fit: cover;"></a>

            <?php if (!empty(UID)): ?>
            <!-- 已登录：显示管理后台和退出登录 -->
                <h5 class="mb-1"><?= $name ?></h5>
                <p class="text-muted small mb-2"><?= $bio ?></p>
                <div class="d-flex justify-content-center gap-2 flex-wrap">
                    <span class="badge bg-primary"><?= $article_amount ?> 文章</span>
                    <span class="badge bg-success"><?= $comment_amount ?> 评论</span>
                    <span class="badge bg-info"><?= $tag_count ?> 标签</span>
                </div>
                <hr class="my-3" style="border-color: var(--bs-border-color);">
                <a href="<?= Option::get('blogurl')?>admin/" class="btn btn-outline-primary btn-sm">
                    <i class="fas fa-user-cog"></i> 管理后台
                </a>
                <a href="<?= Option::get('blogurl')?>admin/account.php?action=logout" class="btn btn-outline-danger btn-sm">
                    <i class="fas fa-sign-out-alt"></i> 退出登录
                </a>
            <?php else: ?>
            <!-- 未登录：显示登录按钮 -->
                <hr class="my-3" style="border-color: var(--bs-border-color);">
                <a href="<?= Option::get('blogurl')?>admin/account.php?action=signin" class="btn btn-outline-success btn-sm">
                    <i class="fas fa-sign-in-alt"></i> 登录
                </a>
            <?php endif; ?>
        </div>
    </section>
<?php } 
/**
 * 侧边栏：日历
 */
function widget_calendar($title){ 
    if (chirpy_is_post()) {
        return;
    }
    ?>
    <section id="calendar-widget">
        <h2 class="panel-heading"><?= $title ?></h2>
        <div class="post-content ps-0 pb-1 ms-1 mt-2">
            <div class="text-center fw-semibold mb-2" style="color: var(--bs-body-color);">           
            </div>
            <table class="table table-sm table-borderless text-center" 
                style="font-size: 0.85rem; background-color: var(--bs-body-bg); border-radius: 0.5rem; overflow: hidden;">
                <thead>
                    <tr>
                        <th class="text-primary fw-semibold">日</th>
                        <th class="text-primary fw-semibold">一</th>
                        <th class="text-primary fw-semibold">二</th>
                        <th class="text-primary fw-semibold">三</th>
                        <th class="text-primary fw-semibold">四</th>
                        <th class="text-primary fw-semibold">五</th>
                        <th class="text-primary fw-semibold">六</th>
                    </tr>
                </thead>
                <tbody>
                </tbody>
            </table>
        </div>
    </section>
<?php }
/**
 * 侧边栏：最新微语
 */
function widget_twitter($title){
    $index_newtwnum = Option::get('index_newtwnum') ?: 10;
    $Twitter_Model = new Twitter_Model();
    $ts = $Twitter_Model->getTwitters('', 1, $index_newtwnum);
?>
        
    <section>
        <h2 class="panel-heading"><?= $title ?></h2>
        <ul class="post-content list-unstyled ps-0 pb-1 ms-1 mt-2">
            <?php foreach ($ts as $value):
                $authorInfo = User::getUserByUid($value['author']);
                $author = !empty($authorInfo['nickname']) ? $authorInfo['nickname'] : _lang('unknown_author');
                $avatar = getEmUserAvatar($value['author'], '');
                $timeText = is_numeric($value['date']) ? smartDate((int)$value['date']) : $value['date'];
            ?>
                <li class="d-flex gap-2 mb-3" style="border-bottom: 1px solid var(--bs-border-color); padding-bottom: 0.75rem;">
                    <img src="<?= $avatar ?>" 
                        alt="avatar" 
                        class="rounded-circle flex-shrink-0" 
                        style="width: 36px; height: 36px; object-fit: cover; margin-top: 2px;">
                    <div class="flex-grow-1">
                        <div class="d-flex justify-content-between align-items-center">
                            <span class="fw-semibold small"><?= $author ?></span>
                            <span class="text-muted small"><?= $timeText ?></span>
                        </div>
                        <div class="mt-1">
                            <?= $value['t']; ?>
                        </div>
                    </div>
                </li>
            <?php endforeach; ?>
            
        </ul>
    </section>
<?php }
/**
 * 侧边栏：最新评论
 */
function widget_newcomm($title){
    global $CACHE;
    $com_cache = $CACHE->readCache('comment');
?>
        
    <section id="access-lastmod" class="post">
        <h2 class="panel-heading"><?= $title ?></h2>
        <ul class="post-content list-unstyled ps-0 pb-1 ms-1 mt-2">
            <?php
            foreach ($com_cache as $value):
                $url = Url::comment($value['gid'], $value['page'], $value['cid']);
                $avatar = getEmUserAvatar($value['uid'], $value['mail']);
            ?>
                <li class="d-flex gap-2 mb-3" style="border-bottom: 1px solid var(--bs-border-color); padding-bottom: 0.5rem;">
                    <!-- 头像（小尺寸） -->
                    <img src="<?= $avatar ?>" 
                        alt="avatar" 
                        class="rounded-circle flex-shrink-0" 
                        style="width: 32px; height: 32px; object-fit: cover; margin-top: 2px;">
                    <div class="flex-grow-1">
                        <!-- 作者 + 时间 -->
                        <div class="d-flex justify-content-between">
                            <span class="fw-semibold small"><?= $value['name'] ?></span>
                            <span class="text-muted small"><?= smartDate($value['date']) ?></span>
                        </div>
                        <!-- 评论内容摘要 -->
                        <div class="text-truncate small">
                            <a href="<?= $url ?>" class="text-body">
                                <?= $value['content'] ?>
                            </a>
                        </div>
                    </div>
                </li>
            <?php endforeach ?>

        </ul>
    </section>
<?php } 

/**
 * 侧边栏：最新文章
 */
function widget_newlog($title){
    global $CACHE;
    $newLogs_cache = $CACHE->readCache('newlog');
?>
    <section id="access-lastmod" class="post">
        <h2 class="panel-heading"><?= $title ?></h2>
        <ul class="post-content list-unstyled ps-0 pb-1 ms-1 mt-2">
            <?php foreach ($newLogs_cache as $value): ?>
                <li class="text-truncate lh-lg"><a href="<?= Url::log($value['gid']) ?>"><?= $value['title'] ?></a></li>
            <?php endforeach ?>
        </ul>
    </section>
<?php }
/**
 * 侧边栏：热门文章
 */
function widget_hotlog($title){
    $index_hotlognum = Option::get('index_hotlognum');
    $Log_Model = new Log_Model();
    $hotLogs = $Log_Model->getHotLog($index_hotlognum) ?>
    <section id="access-lastmod" class="post">
        <h2 class="panel-heading"><?= $title ?></h2>
        <ul class="post-content list-unstyled ps-0 pb-1 ms-1 mt-2">
            <?php foreach ($hotLogs as $value): ?>
                <li class="text-truncate lh-lg"><a href="<?= Url::log($value['gid']) ?>"><?= $value['title'] ?></a></li>
            <?php endforeach ?>
        </ul>
    </section>
<?php } 
/**
 * 侧边栏：链接
 */
function widget_link($title){
    global $CACHE;
    $link_cache = $CACHE->readCache('link');
    if (!chirpy_is_home()) return;#只在首页显示友链去掉双斜杠注释即可
?>
<section>
    <h2 class="panel-heading"><?= $title ?></h2>
    <div class="post-content ps-0 pb-1 ms-1 mt-2">
        <div class="d-flex flex-wrap gap-1">
            <?php
            foreach ($link_cache as $value):
                $icon = isset($value['icon']) ? $value['icon'] : '';
            ?>
                <a href="<?= $value['url'] ?>" class="post-tag btn btn-outline-primary" 
                arget="_blank" 
                data-bs-toggle="tooltip" data-bs-placement="bottom" aria-label="<?= $value['des'] ?>" data-bs-original-title="<?= $value['des'] ?>"
                ><?= $value['link'] ?></a>
            <?php endforeach ?>
        </div>
    </div>
</section>
<?php }
/**
 * 侧边栏：标签
 */
function widget_tag($title){
    global $CACHE;
    $tag_cache = $CACHE->readCache('tags');
    ?>
    <section>
        <h2 class="panel-heading"><?= $title ?></h2>
        <div class="d-flex flex-wrap mt-3 mb-1 me-3">
            <?php foreach ($tag_cache as $value): ?>
                <a class="post-tag btn btn-outline-primary" href="<?= Url::tag($value['tagurl']) ?>" title="<?= $value['usenum'] ?> 篇文章" class='tags-side'><?= $value['tagname'] ?></a>
            <?php endforeach ?>
        </div>
    </section>
<?php }
/**
 * 侧边栏：归档
 */
function widget_archive($title){
    //$bar_id = "36";
    global $CACHE;
    $record_cache = $CACHE->readCache('record');
?>
<section>
    <h2 class="panel-heading"><?= $title ?></h2>
    <div class="post-content ps-0 pb-1 ms-1 mt-2">
        <select name="archive" class="form-select" 
                onchange="if(this.value) window.location.href='?archive='+this.value;"
                style="background-color: var(--bs-body-bg); border-color: var(--bs-border-color); color: var(--bs-body-color); border-radius: 0.5rem; padding: 0.375rem 2rem 0.375rem 0.75rem; font-size: 0.9rem; cursor: pointer; transition: border-color 0.15s;">
            <option value="">选择</option>
            <?php foreach ($record_cache as $value): ?>
                <option value="<?= Url::record($value['date']) ?>"><?= $value['record'] ?>&nbsp;(<?= $value['lognum'] ?>)</option>
            <?php endforeach ?>
        </select>
    </div>
</section>
<?php } 

/**
 * 侧边栏：搜索
 */
function widget_search($title){ 
    ?>

    <section>
        <h2 class="panel-heading"><?= $title ?></h2>
        <div class="post-content ps-0 pb-1 ms-1 mt-2">
            <search class="d-flex align-items-center" style="border: 1px solid var(--bs-border-color); border-radius: 1rem; padding: 0 0.5rem; background: var(--bs-body-bg);">
                <i class="fas fa-search fa-fw" style="color: var(--bs-secondary-color);"></i>
                <form action="<?= BLOG_URL ?>index.php" method="get" style="flex: 1;">
                    <input class="form-control" id="search-input" name="keyword" type="search" 
                        aria-label="search" autocomplete="off" placeholder="搜索…" 
                        style="border: 0; background: transparent; padding: 0.18rem 0.3rem; color: var(--bs-body-color);">
                </form>
            </search>
        </div>
    </section>

<?php } 


/**
 * 侧边栏：分类
 */
function widget_sort($title){
    global $CACHE;
    $sort_cache = $CACHE->readCache('sort') ?>

    <section>
        <h2 class="panel-heading"><?= $title ?></h2>
        <ul class="post-content list-unstyled ps-0 pb-1 ms-1 mt-2">
            <?php
                foreach ($sort_cache as $value):
                    if ($value['pid'] != 0)
                    continue;
            ?>
            <li>
                <div class="d-flex justify-content-between align-items-center" style="padding: 0.25rem 0;">
                    <a href="<?= Url::sort($value['sid']) ?>" class="text-decoration-none"><?= $value['sortname'] ?></a>
                    <div class="d-flex align-items-center gap-1">
                        <span class="badge bg-secondary rounded-pill"><?= (($value['lognum']) > 0) ? ($value['lognum']) : '' ?></span>
                        <?php if (!empty($value['children'])): ?>
                            <button class="btn btn-sm btn-link text-decoration-none p-0" 
                                    type="button" 
                                    data-bs-toggle="collapse" 
                                    data-bs-target="#cat-1" 
                                    aria-expanded="false" 
                                    aria-controls="cat-1">
                                <i class="fas fa-chevron-down" style="font-size: 0.65rem;"></i>
                            </button>
                        <?php endif ?>
                    </div>
                </div>
                <?php if (!empty($value['children'])): ?>
                    <ul class="collapse list-unstyled ps-3" id="cat-1">
                        <?php
                            $children = $value['children'];
                            foreach ($children as $key):
                            $value = $sort_cache[$key];
                        ?>
                            <li>
                                <div class="d-flex justify-content-between align-items-center" style="padding: 0.2rem 0;">
                                    <a href="<?= Url::sort($value['sid']) ?>" class="text-decoration-none"><?= $value['sortname'] ?></a>
                                    <span class="badge bg-secondary rounded-pill"><?= (($value['lognum']) > 0) ? ($value['lognum']) : '' ?></span>
                                </div>
                            </li>
                        
                        <?php endforeach ?>
                    </ul>
                <?php endif ?>
            </li>
            <?php endforeach ?>
        </ul>
    </section>
<?php } 
/**
 * 侧边栏：自定义组件
 **/
function widget_custom_text($title, $content){ 
    ?>
    <section>
        <h2 class="panel-heading"><?= $title ?></h2>
        <div>
            <?= $content ?>
        </div>
    </section>
<?php }

//======================================================================================

// 文章底部

//======================================================================================

/**
 * 文章详情页：相邻文章
 */
function neighbor_log($neighborLog){
    extract($neighborLog) ?>
    <?php if ($prevLog): ?>
        <a class="btn btn-outline-primary" href="<?= Url::log($prevLog['gid']) ?>"><span style="color: #a4a4a4; font-size: 8px">上一篇</span><p><?= htmlspecialchars($prevLog['title']) ?></p></a>
    <?php else: ?>
        <a class="btn btn-outline-primary disabled" href="#"><span style="color: #a4a4a4; font-size: 8px">上一篇</span><p>没有了</p></a>
    <?php endif ?>
    <?php if ($nextLog): ?>
        <a class="btn btn-outline-primary" href="<?= Url::log($nextLog['gid']) ?>"><span style="color: #a4a4a4; font-size: 8px">下一篇</span><p><?= htmlspecialchars($nextLog['title']) ?></p></a>
    <?php else: ?>
        <a class="btn btn-outline-primary disabled" href="#"><span style="color: #a4a4a4; font-size: 8px">下一篇</span><p>没有了</p></a>
    <?php endif ?>
<?php } 

/**
 * 文章详情页：评论列表
 */
function blog_comments($comments, $comnum,$allow_remark){
    extract($comments);
    ?>
    <div id="comments">
        <?php if ($commentStacks): ?>
            <div class="mb-4">
                <h5 class="fw-bold">共 <span class="text-primary"><?= $comnum ?></span> 条评论</h5>
            </div>
        <?php endif ?>
        <?php foreach ($commentStacks as $cid):
            $comment = $comments[$cid];
            $avatar = getEmUserAvatar($comment['uid'], $comment['mail']);
        ?>
            <!-- 主评论 -->
            <div class="comment d-flex gap-3 mb-3 pb-2 border-bottom" id="<?= $comment['cid'] ?>" style="border-color: var(--bs-border-color);">
                <div class="avatar flex-shrink-0">
                    <img src="<?= $avatar ?>" alt="avatar" class="rounded-circle" style="width: 48px; height: 48px; object-fit: cover;">
                </div>
                <div class="comment-infos flex-grow-1">
                    <div class="d-flex align-items-center gap-2 mb-1 post-meta">
                        <a href="<?= $comment['url'] ?>">
                            <b class="comment-author text-muted"><?= $comment['poster'] ?></b>
                        </a>
                        <span class="comment-time text-muted small"><?= $comment['date'] ?></span>
                    </div>
                    <div class="comment-content mb-2">
                        <?= $comment['content'] ?>
                    </div>
                    <?php if ($allow_remark == 'y'): ?>
                        <div class="comment-reply d-flex justify-content-end">
                            <button type="button" class="com-reply btn btn-sm btn-outline-primary com-reply">
                                <i class="fas fa-reply"></i>
                                回复
                            </button>
                        </div>
                    <?php endif; ?>
                    
                </div>
                
            </div>
            <?php blog_comments_children($comments, $comment['children'], $allow_remark); ?>
        <?php endforeach; ?>
        <!-- 评论分页 -->
        <div id="pagenavi" class="d-flex justify-content-center mt-4">
            <nav aria-label="评论分页">
                <ul class="pagination pagination-sm">
                    <?= chirpy_comment_pagination($commentPageUrl)?>
                </ul>
            </nav>
        </div>
    </div>
<?php }


/**
 * 文章详情页：子评论
 */
function blog_comments_children($comments, $children, $allow_remark){
    if (empty($children)) return;
    ?>
    <!-- 子评论容器 -->
    <div class="child-comments ps-3 border-2 border-light-subtle my-2" style="border-color: var(--bs-border-color);">
        <?php foreach ($children as $child):
            $comment = $comments[$child];
            $avatar = getEmUserAvatar($comment['uid'], $comment['mail']);
        ?>
            <!-- 每条子评论独立成行 -->
            <div class="comment d-flex gap-2 mb-2 pb-1 border-bottom" id="<?= $comment['cid'] ?>" style="border-color: var(--bs-border-color);">
                <div class="avatar flex-shrink-0">
                    <img src="<?= $avatar ?>" alt="commentator" class="rounded-circle" style="width: 36px; height: 36px; object-fit: cover;">
                </div>
                <div class="comment-infos flex-grow-1">
                    <div class="d-flex align-items-center gap-2 mb-1">
                        <b class="comment-author"><?= $comment['poster'] ?></b>
                        <span class="comment-time text-muted small"><?= $comment['date'] ?></span>
                    </div>
                    <div class="comment-content mb-1">
                        <?= $comment['content'] ?>
                    </div>
                    <?php if ($comment['level'] < 4 && $allow_remark == 'y'): ?>
                        <div class="comment-reply d-flex justify-content-end">
                            <button type="button" class="com-reply btn btn-sm btn-outline-primary com-reply comment-replay-btn">
                                <i class="fas fa-reply-all"></i>
                                回复
                            </button>
                        </div>
                    <?php endif; ?>
                    
                </div>
            </div>
            <!-- 更深一层子评论递归 -->
            <?php blog_comments_children($comments, $comment['children'], $allow_remark); ?>
        <?php endforeach; ?>
    </div>
<?php }
/**
 * 文章详情页：评论表单
 */
function blog_comments_post($logid, $ckname, $ckmail, $ckurl, $verifyCode, $allow_remark){
    $isLoginComment = Option::get('login_comment');
    //如果后台设置允许评论
    if ($allow_remark == 'y'): 
    ?>

        <div id="comment-form-container">
            <div class="comment-post" id="comment-post">

                <h4 class="mb-3">编写评论</h4>

                <form class="commentform" method="post" name="commentform" action="<?= BLOG_URL ?>index.php?action=addcom" id="commentform">
                    <input type="hidden" name="gid" value="<?= $logid ?>" />

                    <div class="ubb-toolbar mb-2 d-flex flex-wrap gap-1 align-items-center">
                        <button type="button" class="btn btn-outline-secondary btn-sm ubb-btn" data-tag="b" title="粗体"><b>B</b></button>
                        <div class="dropdown d-inline-block">
                            <button class="btn btn-outline-secondary btn-sm dropdown-toggle" type="button" id="colorToggle" data-bs-toggle="dropdown" aria-expanded="false" title="颜色">
                                <i class="fas fa-palette"></i>
                            </button>
                            <ul class="dropdown-menu p-2" id="colorMenu" style="min-width: 160px; max-height: 300px; overflow-y: auto;">
                            </ul>
                        </div>
                        <span class="text-muted mx-1">|</span>
                        <button type="button" class="btn btn-outline-secondary btn-sm ubb-btn" data-tag="url" title="链接"><i class="fas fa-link"></i></button>
                        <button type="button" class="btn btn-outline-secondary btn-sm ubb-btn" data-tag="img" title="图片"><i class="fas fa-image"></i></button>
                        <button type="button" class="btn btn-outline-info btn-sm ms-auto" id="preview-toggle-btn">
                            <i class="fas fa-eye"></i> 预览
                        </button>
                    </div>
                    <div class="mb-3 position-relative" style="min-height: 160px;">
                        <textarea class="form-control log_comment" name="comment" id="comment" rows="6" placeholder="写下你的评论…" required></textarea>
                        <div id="preview-content" class="form-control" style="display:none; position:absolute; top:0; left:0; width:100%; height:100%; overflow-y:auto; background:var(--bs-body-bg); color:var(--bs-body-color); border-color:var(--bs-border-color); padding:0.375rem 0.75rem;"></div>
                    </div>
                    <?php if (User::isVisitor() && $isLoginComment === 'n'): ?>
                        <div class="row g-3 comment-info">
                            <div class="col-md-4">
                                <input value="<?= $ckname ?>" class="form-control com_control comment-name" id="info_n" type="text" name="comname" maxlength="49" placeholder="昵称 *" required />
                            </div>
                            <div class="col-md-4">
                                <input value="<?= $ckmail ?>" class="form-control com_control comment-mail" id="info_m" type="email" name="commail" maxlength="128" placeholder="电子邮件（选填）" />
                            </div>
                            <div class="col-md-4">
                                <input value="<?= $ckurl ?>" class="form-control com_control comment-url" id="info_u" type="url" name="comurl" maxlength="255" placeholder="网站（选填）" />
                            </div>
                        </div>
                        <?php if (!empty($verifyCode)): ?>
                        <div class="col-12 captcha-container mt-2">
                            <div class="d-flex align-items-center gap-3 flex-wrap">
                                <label for="captcha-input" class="form-label mb-0 fw-semibold">验证码</label>
                                <?= $verifyCode ?>
                            </div>
                        </div>
                        <?php endif;?>
                    <?php endif; ?>
                    <div class="d-flex justify-content-between align-items-center mt-2">
                        <?php if (User::isVisitor() && $isLoginComment === 'y'): ?>
                            <div class="text-muted small">
                                请先 <a href="javascript:void(0);" data-auth-open="signin">登录</a> 再评论
                            </div>
                        <?php else: ?>
                            <div class="text-muted small">
                            <?php if (!empty(UID)): ?>
                                登录身份：<strong><?=chirpy_get_user_name(UID) ?></strong> <a href="<?= BLOG_URL ?>admin/account.php?action=logout" class="ms-2">退出登录</a>
                            <?php endif; ?> 
                            </div>
                            <div class="d-flex gap-2">
                                <input class="btn btn-primary fs fa-share" type="submit" id="comment_submit" value="提交评论" />
                                <input class="btn btn-outline-secondary cancel-reply" type="button" id="cancel-reply" value="取消" style="display:none;" />
                            </div>
                        <?php endif; ?>
                    </div>
                    <input type="hidden" name="pid" id="comment-pid" value="0" tabindex="1" />
                </form>
            </div>
        </div>
        <!-- ============================================================ -->
        <!-- 模态框（用于链接和图片输入）                                 -->
        <!-- ============================================================ -->
        <div class="modal fade" id="inputModal" tabindex="-1" aria-hidden="true">
            <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title" id="inputModalLabel">输入</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="关闭"></button>
                    </div>
                    <div class="modal-body">
                        <label for="modalInput" class="form-label" id="inputModalLabelText">请输入内容：</label>
                        <input type="text" class="form-control" id="modalInput" placeholder="">
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">取消</button>
                        <button type="button" class="btn btn-primary" id="modalConfirmBtn">确定</button>
                    </div>
                </div>
            </div>
        </div>

    <?php endif ?>
<?php }


//======================================================================================

// 导航栏

//======================================================================================
/**
 * 输出导航菜单
 */
function blog_navi() {
    global $CACHE;
    $navi_cache = $CACHE->readCache('navi');
    foreach ($navi_cache as $value) {
        if ($value['pid'] != 0) {
            continue;
        }
        $class = "fa-fw fas fa-bars-staggered";
        if($value['url'] == ""){
            $class = "fa-fw fa-solid fa-home";
        }else if($value['url'] == "/?uc=categories"){
            $class = 'fa-fw fa-solid fa-folder';
        }else if ($value['url'] == "/?uc=archives"){
            $class = 'fa-fw fas fa-inbox';
        }else if (in_array($value['naviname'],['关于','我','关于我','me','Me','ME','About','about'])){
            $class = 'fa-fw fa-solid fa-user';
        }
        $newtab = $value['newtab'] == 'y' ? 'target="_blank"' : '';
        $value['url'] = $value['isdefault'] == 'y' ? BLOG_URL . $value['url'] : trim($value['url'], '/');
        ?>
        <li class="nav-item">
            <a class="nav-link" href="<?= $value['url'] ?>" <?= $newtab ?>>
                
                <i class="<?= $class?>"></i>
                <span><?= $value['naviname'] ?></span>
            </a>
        </li>
        <?php
    } 
    
    if (!empty(UID)): ?>     
        <li class="nav-item">
            <a class="nav-link" href="<?= Option::get('blogurl')?>admin">
                <i class="fas fa-user-cog"></i>  
                <span>管理后台</span>
            </a>
        </li>
        <li class="nav-item">
            <a class="nav-link" href="<?= Option::get('blogurl')?>admin/account.php?action=logout">
                <i class="fas fa-sign-out-alt"></i>  
                <span>退出登录
        </a></span>
            </a>
        </li>
    <?php else: ?>
        <li class="nav-item">
            <a class="nav-link" href="<?= Option::get('blogurl')?>admin/account.php?action=signin">
                <i class="fas fa-sign-in-alt"></i>  
                <span>登录</span>
            </a>
        </li>
    <?php endif; ?>

<?php }

//======================================================================================

// 公共方法

//======================================================================================

/**
 * 判断函数：是否是首页
 *  @return boolean
 */
function chirpy_is_home(){
    if (BLOG_URL . trim(Dispatcher::setPath(), '/') == BLOG_URL) {
        return true;
    } else {
        return false;
    }
}
/**
 * 判断函数：是否在分页
 *  @return boolean
 */
function chirpy_is_page(){
    if (preg_match('#^/\?page=#',Dispatcher::getInstance()->_path)){
        return true;
    } else {
        return false;
    }
}
/**
 * 判断函数：是否在分类页
 *  @return boolean
 */
function chirpy_is_sort(){
    if (preg_match('#^/\?sort=#',Dispatcher::getInstance()->_path)){
        return true;
    } else {
        return false;
    }
}
/**
 * 判断函数：是否在文章页
 *  @return boolean
 */
function chirpy_is_post(){
    if (preg_match('#^/\?post=#',Dispatcher::getInstance()->_path)){
        return true;
    } else {
        return false;
    }
}
/**
 * 判断函数：是否在标签页
 *  @return boolean
 */
function chirpy_is_tag(){
    if (preg_match('#^/\?tag=#',Dispatcher::getInstance()->_path)){
        return true;
    } else {
        return false;
    }
}
/**
 * 获取用户头像
 * @param mixed $uid
 * @param mixed $mail
 */
function getEmUserAvatar($uid, $mail){
    $avatar = '';
    if ($uid) {
        $userModel = new User_Model();
        $user = $userModel->getOneUser($uid);
        $avatar = User::getAvatar($user['photo']);
    } elseif ($mail) {
        $avatar = getGravatar($mail);
    }
    return $avatar ?: BLOG_URL . "admin/views/images/avatar.svg";
}


/**
 * 计算相对时间
 *
 * @param int $timestamp 时间戳
 * @return string 返回相对时间字符串
 */
function chirpy_relative_time($timestamp) {
    $diff = time() - $timestamp;
    $days = floor($diff / 86400);
    if ($days > 30) return date('Y-m-d', $timestamp);
    if ($days > 1) return $days . ' 天前';
    if ($days == 1) return '昨天';
    return '最近';
}



/**
 * 获取当前文章ID
 */
function chirpy_get_logid(){
    if (chirpy_is_post()){
        return Dispatcher::getInstance()->_params[2];
    } 
    return "";
}

/**
 * 获取文章分类名称
 *
 */
function chirpy_blog_sort($sortID){
    $Sort_Model = new Sort_Model();
    $r = $Sort_Model->getOneSortById($sortID);
    $sortName = isset($r['sortname']) ? $r['sortname'] : '未分类';
    return $sortName;
    
}
/**
 * 打印文章所属的分类
 */
function chirpy_echo_blog_sort($sortID){
    $Sort_Model = new Sort_Model();
    $r = $Sort_Model->getOneSortById($sortID);
    $sortName = isset($r['sortname']) ? $r['sortname'] : '';

    if (!empty($sortName)) { 
        echo "<a href='" . Url::sort($sortID) . "'>$sortName</a>";
    }else {
        echo "<a href='#'>未分类</a>";
    }
} 
/**
 * 打印文章所属的标签
 */
function chirpy_echo_blog_tag($blogid){
    $tag_model = new Tag_Model();
    $tag_ids = $tag_model->getTagIdsFromBlogId($blogid);
    $tag_names = $tag_model->getNamesFromIds($tag_ids);
    if (!empty($tag_names)) {
        $tag = '';
        foreach ($tag_names as $value) {
            $tag .= "    <a href=\"" . Url::tag(rawurlencode($value)) . "\" class='post-tag no-text-decoration' title='" . _langTpl('tag') . "' >" . htmlspecialchars($value) . '</a>';
        }
        echo $tag;
    }else{
        echo '<a class="post-tag no-text-decoration" href="#">无标签</a>';
    }
    
}
/**

/**
 * 打印文章的作者
 */
function chirpy_echo_blog_author($uid){
    $User_Model = new User_Model();
    $user_info = $User_Model->getOneUser($uid);
    $author = $user_info['nickname'];
    echo '<a href="' . Url::author($uid) . "\">$author</a>";
}
/**
 * 获取某个文章的所有标签
 */
function chirpy_get_blog_tag($blogid){
    if(!empty($blogid)) {
        $tag_model = new Tag_Model();
        $tag_ids = $tag_model->getTagIdsFromBlogId($blogid);
        $tag_names = $tag_model->getNamesFromIds($tag_ids);
        if (!empty($tag_names)){
            return $tag_names;
        }
    }
    return "";
}
/**
 * 文章列出卡片：置顶标志
 */
function topflg($top, $sortop = 'n', $sortid = null){
    $ishome_flg = '<div class="pin ms-1">
                        <i class="fas fa-thumbtack fa-fw"></i>
                    </div>';
    $issort_flg = '<div class="pin ms-1">
                        <i class="fas fa-thumbtack fa-fw"></i>
                    </div>';
    if (chirpy_is_home()) {
        echo $top == 'y' ? $ishome_flg : '';
    } elseif ($sortid) {
        echo $sortop == 'y' ? $issort_flg : '';
    }
}
/**
 * 文章详情页：编辑链接
 */
function editflg($logid, $author){
    $editflg = User::haveEditPermission() || $author == UID ? '<span><i class="fas fa-edit text-muted"></i>
           <em><a href="' . BLOG_URL . 'admin/article.php?action=edit&gid=' . $logid . '" target="_blank">编辑</a></em></span>' : '';
    echo $editflg;
}
/**
 * 生成chirpy分页导航条
 *
 * @param int $count 总记录数
 * @param int $perlogs 每页显示记录数
 * @param int $page 当前页码
 * @param string $url 页码的地址
 * @param int $showPages 显示页码的数量，默认为5
 * @return string 返回分页导航HTML代码
 */
function chirpy_pagination($count, $perlogs, $page, $url, $showPages = 5){
    // 计算总页数
    $totalPage = @ceil($count / $perlogs);
    $html = '';

    // 清除URL中原有的page相关参数，生成首页链接基础地址
    $urlHome = preg_replace("|[\?&/][^\./\?&=]*page[=/\-]|", "", $url);

    // 页码循环区间：起始页码、结束页码
    $rangeStart = 1;
    $rangeEnd = $totalPage;

    $neighborNum = 1;        // 当前页码左右两侧展示邻近页码数量
    $minDisplayKey = 4;      // 分页至少展示多少个连续页码

    $prevHref = '';          // 上一页链接地址
    $nextHref = '';          // 下一页链接地址
    $prevDisabled = '';      // 上一页按钮禁用class
    $nextDisabled = '';      // 下一页按钮禁用class
    $pageListHtml = '';      // 中间数字页码HTML片段
    $prevArrowHtml = '';     // 上一页按钮HTML片段
    $nextArrowHtml = '';     // 下一页按钮HTML片段

    // 根据展示页码数量调整基础参数
    if ($showPages >= 5) {
        $minDisplayKey = $showPages;
        $neighborNum = floor(($showPages - 3) / 2);
    }

    // 当总页数大于设定展示数量，动态收缩页码显示区间
    if ($page >= 1 && $totalPage >= $showPages) {
        if ($totalPage >= ($showPages * 2)) {
            $neighborNum = floor($showPages / 2);
        }

        if ($page < $minDisplayKey) {
            // 当前页靠前，区间固定从1开始向后展示
            $rangeEnd = $minDisplayKey;
        } elseif ($page > ($totalPage - $minDisplayKey + 1)) {
            // 当前页靠后，区间固定向前截取末尾页码
            $rangeStart = $totalPage - $minDisplayKey + 1;
        } else {
            // 当前页在中间，左右各展示邻近页码
            $rangeStart = $page - $neighborNum;
            $rangeEnd = $page + $neighborNum;
        }
    }

    // 上一页按钮处理
    if ($page == 1) {
        $prevDisabled = 'disabled';
    } else {
        $prevHref = $url . ($page - 1);
    }

    // 下一页按钮处理
    if ($page == $totalPage) {
        $nextDisabled = 'disabled';
    } else {
        $nextHref = $url . ($page + 1);
    }

    // 是否需要左侧省略号（区间起始 > 2 说明1和区间之间有空隙）
    $needLeftEllipsis = ($rangeStart > 2);
    // 是否需要右侧省略号（区间结束 < 总页数-1 说明区间和末页之间有空隙）
    $needRightEllipsis = ($rangeEnd < $totalPage - 1);

    // 左侧省略号
    if ($needLeftEllipsis) {
        $pageListHtml .=  "<li class='page-item'><a class='page-link' href=\"{$urlHome}\">1</a></li>";
        $pageListHtml .= '<li class="page-item disabled"><span class="page-link">…</span></li>';
    }

    // 循环输出区间内数字页码条目
    for ($i = $rangeStart; $i <= $rangeEnd; $i++) {
        $activeClass = '';
        if ($i == $page) {
            $activeClass = 'active';
        }

        // 第1页使用清理后的首页地址，不带page后缀
        if ($i == 1) {
            $linkUrl = $urlHome;
        } else {
            $linkUrl = $url . $i;
        }

        $pageListHtml .= "<li class='page-item {$activeClass}'> <a class='page-link' href=\"{$linkUrl}\">{$i}</a> </li>";
    }

    // 右侧省略号
    if ($needRightEllipsis) {
        $linkUrl = $url . $totalPage;
        $pageListHtml .= '<li class="page-item disabled"><span class="page-link">…</span></li>';
        $pageListHtml .=  "<li class='page-item'><a class='page-link' href=\"{$linkUrl}\">{$totalPage}</a> </li>";
    }
    if ($page >= 1){
        // 上一页箭头HTML
        $prevArrowHtml = '<!-- left arrow -->
        <li class="page-item ' . $prevDisabled . '">
            <a aria-label="previous-page" class="page-link" href="' . $prevHref . '">
            <i class="fas fa-angle-left"></i>
            </a>
        </li>';

        // 下一页箭头HTML
        $nextArrowHtml = '<!-- right arrow -->
        <li class="page-item '. $nextDisabled . '">
            <a aria-label="next-page" class="page-link" href="' . $nextHref . '">
                <i class="fas fa-angle-right"></i>
            </a>
        </li>';

    } 
    

    $html = $prevArrowHtml . $pageListHtml . $nextArrowHtml;

    return $html;
}
/**
 * 输出评论列表的分页
 * 
 */
function chirpy_comment_pagination($inputString){
    $inputString = preg_replace('/<a/', '<li class="page-item"><a class="page-link" ', $inputString);
    $inputString = preg_replace('/a>/', 'a></li>', $inputString);

    $inputString = str_replace('<span>', '<li class="page-item disabled active "><a class="page-link">', $inputString);
    $inputString = str_replace('</span>', '</a></li>', $inputString);

    echo $inputString;

}

/**
 * 获取用户信息
 *
 * @param int $uid 用户ID
 * @return array 返回用户信息数组
 */
function chirpy_get_user($uid){
    if (!empty($uid)){
        $User_Model = new User_Model();
        return $User_Model->getOneUser($uid);
    }
    return [];
}
/**
 * 获取用户头像
 *  
 */
function chirpy_get_user_photo($uid){
    return chirpy_get_user($uid)['photo'];
}
/**
 * 获取用户名字
 *  
 */
function chirpy_get_user_name($uid){
    return chirpy_get_user($uid)['nickname'];
}
/**
 * 获取用户邮箱
 */
function chirpy_get_user_email($uid){
    return chirpy_get_user($uid)['email'];
}
/**
 * 打印社交链接
 * 
 */
function chirpy_echo_link(){
    if(!empty(_g('link-data.title'))){
        $links = array_combine(_g('link-data.title'),_g('link-data.content'));
        foreach($links as $k => $v){
            if(!empty($k)){
                echo '<a href="' . $v . '"><i class="' . $k . '"></i></a>';
            }
            
        }
    }
    
}
/**
 * 打印分享链接
 * 
 */
function chirpy_echo_share($logid){
    if(!empty(_g('share-data.title'))){
        $links = array_combine(_g('share-data.title'),_g('share-data.content'));
        $url = urlencode(BLOG_URL . '?post=' . $logid);
        
        foreach($links as $k => $v){
            if(!empty($k)){
                $name =  chirpy_extract_icon_name($k);
                echo '<a href="' . $v . $url .'"  target="_blank" rel="noopener" 
                data-bs-toggle="tooltip" data-bs-placement="top" aria-label="'.$name.'" data-bs-original-title="'.$name.'">
                <i class="fa-fw ' . $k . '"></i></a>';
            }
            
        }
    }
    
}
/**
 * 提取FS图标的名字
 * 提取第一个 - 之后，第二个 - 之前的内容
 * @param string $str
 * @return string
 */
function chirpy_extract_icon_name(string $str): string{
    if (preg_match('/-(.*?)(?=-|$)/', $str, $m)) {
        return $m[1];
    }
    return '';
}
/**
 * 获取一个分类下的所有文章数量
 * @param int $sid 分类的sid 
 * @return int 该分类下的所有文章数量，包括子分类的
 */
function chirpy_get_sorts_number(int $sid): int{
    global $CACHE;
    $sort_cache = $CACHE->readCache('sort');
    $number = $sort_cache[$sid]['lognum'];
    if(empty($sort_cache[$sid]['children'])){
        return $number;
    }
    foreach ($sort_cache[$sid]['children'] as $v) {
        $number += $sort_cache[$v]['lognum'];

    }
    return $number;
}