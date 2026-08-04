<?php 
/**
 * 底部
 * 
 */
defined('EMLOG_ROOT') || exit('access denied!'); 

?>

<div class="row">
  <!-- tail -->
  <div id="tail-wrapper" class="col-12 col-lg-11 col-xl-9 px-md-4">
    <footer aria-label="Site Info" class="d-flex flex-column justify-content-center text-muted flex-lg-row justify-content-lg-between align-items-lg-center pb-lg-3">
      <p>
        &copy; <?= date('Y') ?>
        <a href="<?= BLOG_URL ?>"><?= $blogname ?></a>.
        <span data-bs-toggle="tooltip" data-bs-placement="top" title="<?=htmlspecialchars(_g('copr-note'))?>">保留部分权利。</span>
      </p>
      <p>
        使用 <a href="https://www.emlog.net/?ic=LFR4vc1y" target="_blank" rel="noopener">Emlog</a>
        主题 <a href="https://github.com/9jianxian/emtemp-chirpy" target="_blank" rel="noopener" data-bs-original-title="<?=$v?>" data-bs-toggle="tooltip" data-bs-placement="top">Chirpy</a>
      </p>
    </footer>
  </div>
  <?php 
    // 页脚底部挂载点
    doAction('index_footer') 
  ?>
</div>

<aside aria-label="Scroll to Top">
  <button id="back-to-top" type="button" class="btn btn-lg btn-box-shadow">
    <i class="fas fa-angle-up"></i>
  </button>
</aside>



</div>
<div id="mask"></div>
</div>
</body>
</html>


