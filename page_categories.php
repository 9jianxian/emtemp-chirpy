<?php
/**
 * 归档页面
 */
defined('EMLOG_ROOT') || exit('access denied!');
?>

<article class="px-1">

    <h1 class="dynamic-title">分类</h1>
    <div class="content">
        <?php  
            global $CACHE;
            $sort_cache = $CACHE->readCache('sort');
            foreach ($sort_cache as $value):
                if ($value['pid'] != 0)
                continue;
        ?>
            <div class="card categories">
                <div class="card-header d-flex justify-content-between hide-border-bottom" id="h_<?=$value['sid']?>">
                    <span class="ms-2">
                        <i class="far fa-folder-open fa-fw"></i>
                        <a class="mx-2" href="<?= Url::sort($value['sid']) ?>"><?= $value['sortname']?></a>
                        <span class="text-muted small font-weight-light">
                            <?php if(!empty(count($value['children']))):?>
                                <?= count($value['children'])?> 个子分类 
                            <?php endif;?>
                            <?php if(!empty(chirpy_get_sorts_number($value['sid']))):?>
                                <?=chirpy_get_sorts_number($value['sid'])?> 篇文章
                            <?php endif;?>
                        </span>
                    </span>
                    <?php if(empty($value['children'])):?>
                        <span class="category-trigger hide-border-bottom disabled" data-bs-toggle="collapse">
                            <i class="fas fa-fw fa-angle-right"></i>
                        </span>
                    <?php else:?>
                        <a aria-expanded="true" class="category-trigger hide-border-bottom" data-bs-toggle="collapse"
                            aria-label="h_4-trigger" href="#<?=$value['sid'] . "_" . count($value['children'])?>">
                            <i class="fas fa-fw fa-angle-down"></i>
                        </a>
                    <?php endif;?>
                </div>
                <?php if (!empty($value['children'])): ?>
                    <div aria-expanded="true" class="collapse show" id="<?=$value['sid'] . "_" . count($value['children'])?>">
                        <?php
                            $children = $value['children'];
                            foreach ($children as $key):
                            $value = $sort_cache[$key];
                        ?>
                            <ul class="list-group">
                                <li class="list-group-item">
                                    <i class="far fa-folder fa-fw"></i>
                                    <a class="mx-2" href="<?= Url::sort($value['sid']) ?>"><?= $value['sortname'] ?></a>
                                    <span class="text-muted small font-weight-light">
                                        <?php if(!empty($value['lognum'])):?>
                                            <?= $value['lognum']?> 篇文章
                                        <?php endif;?>
                                    </span>
                                </li>
                            </ul>
                        <?php endforeach ?>
                    </div>
                <?php endif ?>
            </div>
        <?php endforeach;?>
    </div>

</article>

</main>
<?php include View::getView('side'); ?>