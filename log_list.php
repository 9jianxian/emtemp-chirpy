<?php
/**
 * 首页模板
 */
defined('EMLOG_ROOT') || exit('access denied!');

?>


<!-- Articles List -->
<article class="px-1">
  <div id="post-list" class="flex-grow-1 pe-xl-2">
    <?php
    //首页文章列表顶部挂载点
    doAction('index_loglist_top');
    if (!empty($logs)):
      foreach ($logs as $value):
        ?>
        <article class="card-wrapper">
          <a href="<?= $value['log_url']; ?>" class="card post-preview flex-md-row-reverse">
            <?php if($value['cover']): ?>
              <div class="preview-img">
                <img alt="<?= $value['log_title'] ?>" data-lqip="true"
                  src="<?= $value['cover'] ?>">
              </div>
            <?php endif; ?>
            <div class="card-body d-flex flex-column">
              <h1 class="card-title my-2 mt-md-0"><?= $value['log_title'] ?></h1>
              <div class="card-text content mt-0 mb-2">
                <p><?php echo subContent($value['log_description'], 180, 1); ?></p>
              </div>
              <div class="post-meta flex-grow-1 d-flex align-items-end">
                <div class="me-auto">
                  <!-- posted date -->
                  <i class="far fa-calendar fa-fw me-1"></i>
                  <em><?= chirpy_relative_time($value['date']) ?></em>
                  <!-- categories -->
                  <i class="far fa-folder-open fa-fw me-1"></i>
                  <span class="categories"><?= chirpy_blog_sort($value['sortid']); ?></span>
                </div>
                <!-- 置顶 -->
                <?php topflg($value['top'], $value['sortop'], isset($sortid) ? $sortid : '') ?>
              </div>
            </div>
          </a>
        </article>
      <?php endforeach; ?>
    <?php endif; ?>
  </div>
  <!-- Pagination -->
  <nav aria-label="Page Navigation">
    <ul class="pagination align-items-center mt-4 mb-0">
      <?= chirpy_pagination($lognum, $index_lognum, $page, $pageurl) ?>
    </ul>
  </nav>
</article>
</main>
<?php require_once View::getView('side'); ?>