<?php
/**
 * 阅读文章页面
 */
defined('EMLOG_ROOT') || exit('access denied!');

?>

<article class="px-1">
  <header>
    <h1 data-toc-skip><?= $log_title ?></h1>
    <div class="post-meta text-muted">
      <span>
        发布于 <em data-bs-toggle="tooltip" data-bs-title="<?=date('Y-n-j G:i:s l', $date)?>"><?= chirpy_relative_time($date) ?></em>
      </span>
      <span>
        浏览 <em><?= $views ?></em>
      </span>
          <?php editflg($logid,$author)?>
      <div class="d-flex justify-content-between">
        <span>
          作者 <em><?= chirpy_echo_blog_author($author); ?></em>
        </span>
        <?php 
          $wordsCount = mb_strlen(strip_tags($log_content), 'UTF-8'); 
        ?>
        <div>
          <span class="readtime" data-bs-original-title="<?= $wordsCount ?> 字" data-bs-placement="bottom" data-bs-toggle="tooltip">
            <em><?= floor($wordsCount / 450) . '~' . floor($wordsCount / 350) ?> 分钟</em> 阅读
          </span>
        </div>
      </div>
    </div>
  </header>

  <div class="content" id="articleContent">
    <?= $log_content?>
  </div>

  <div class="post-tail-wrapper text-muted">
    	<!-- 分类 -->
    <div class="post-meta mb-3">
        <i class="far fa-folder-open fa-fw me-1"></i>
          <a href="<?= Url::tag($value['tagurl']) ?>" >
            <?= chirpy_echo_blog_sort($sortid)?>
          </a>
    </div>
    <!-- 标签 -->
    <div class="post-tags">
        <i class="fa fa-tags fa-fw me-1"></i>
        <?= chirpy_echo_blog_tag($logid)?>
    </div>
    
    <!-- License & Sharing -->
    <div class="post-tail-bottom d-flex justify-content-between align-items-center mt-3 pt-5 pb-2">
      <div class="license-wrapper">
        许可协议: <a href="<?= htmlspecialchars(_g('copr-url')) ?>"><?= htmlspecialchars(_g('copr-agmt')) ?></a>
      </div>
      <div class="share-wrapper">
        <span class="share-label text-muted me-1">分享</span>
        <span class="share-icons">
          <?= chirpy_echo_share($logid);?>
          <a href="javascript:void(0);" onclick="navigator.clipboard.writeText(window.location.href);" target="_blank" rel="noopener" data-bs-toggle="tooltip" data-bs-placement="top" aria-label="复制链接" data-bs-original-title="复制链接">
            <i id="copy-link" class="fa-fw fas fa-link small"></i>
          </a>
          
        </span>
      </div>
    </div>
  </div>
  <?php 
    //相关文章挂载点
    doAction('log_related', $logData); 
  ?>
  <!-- Further Reading (Related Posts) -->
  <div class="row">
    <div class="col-12 px-md-4">
      <aside id="related-posts" aria-labelledby="related-label">
        <h3 class="mb-4">相邻文章</h3>
      </aside>
      <!-- Post Navigation -->
      <nav class="post-navigation d-flex justify-content-between pt-0" aria-label="Post Navigation">
        <?php neighbor_log($neighborLog); ?>
      </nav>
    </div>
  </div>

  <!-- Comments -->
  <div id="comment">
    <div>
        <div class="comment-widget w-full">
              <?php blog_comments_post($logid, $ckname, $ckmail, $ckurl, $verifyCode, $allow_remark); ?>
              <?php blog_comments($comments,$comnum,$allow_remark); ?>
        </div>
    </div>
    
  </div>
</article>
</main>
<?php include View::getView('side'); ?>
