<?php
/**
 * 归档页面
 */
defined('EMLOG_ROOT') || exit('access denied!');
  
  $logs = new Log_Model();
  $year = '';
  $i = 0;
  $total = count($logs->getList());

?>
<article class="px-1">
  <div class="pl-xl-3" id="archives">
    <?php foreach ($logs->getList() as $v):
      if (++$i == 1){
        $year = date('Y',$v['date']);
      }
      if ($v['type'] == 'page' ||$v['hide'] == 'y'){
          continue;
      }
      $y =  date('Y',$v['date']);
      if ($y == $year):
        if ($i == 1):
      ?>
        <div class="year lead"><?=$y?></div>
          <ul class="list-unstyled">
        <?php endif;?>
            <li>
              <span class="date day"><?= date('d',$v['date'])?></span>
              <span class="date month small text-muted ms-1"><?= date('m',$v['date'])?>月</span>
              <a href="<?= Url::log($v['gid']) ?>"><?=$v['title']?></a>
            </li>
      <?php else:?>
          </ul>
          <div class="year lead"><?=$y?></div>
          <ul class="list-unstyled">
            <li>
              <span class="date day"><?= date('d',$v['date'])?></span>
              <span class="date month small text-muted ms-1"><?= date('m',$v['date'])?>月</span>
              <a href="<?= Url::log($v['gid']) ?>"><?=$v['title']?></a>
            </li>
          <?php if($i == $total):?>
            </ul>
          <?php endif;?>
        <?php 
          $year = date('Y',$v['date']);
        ?>
      <?php endif;?>
    <?php endforeach;?>
    
  </div>
</article>
</main>
<?php include View::getView('side'); ?>