<?php
/**
 * 侧边栏
 * 
 */
defined('EMLOG_ROOT') || exit('access denied!');

?>

<!-- Panel -->
<aside aria-label="Panel" id="panel-wrapper" class="col-xl-3 ps-2 text-muted">
    
    <div class="access">
        
        <?php
        $widgets = !empty($options_cache['widgets1']) ? unserialize($options_cache['widgets1']) : array();
        doAction('diff_side');
        foreach ($widgets as $val) {
            $widget_title = @unserialize($options_cache['widget_title']);
            $custom_widget = @unserialize($options_cache['custom_widget']);
            if (strpos($val, 'custom_wg_') === 0) {
                $callback = 'widget_custom_text';
                if (function_exists($callback)) {
                    call_user_func($callback, htmlspecialchars($custom_widget[$val]['title']), $custom_widget[$val]['content']);
                }
            } else {
                $callback = 'widget_' . $val;
                if (function_exists($callback)) {
                    preg_match("/^.*\s\((.*)\)/", $widget_title[$val], $matchs);
                    $wgTitle = isset($matchs[1]) ? $matchs[1] : $widget_title[$val];
                    call_user_func($callback, htmlspecialchars($wgTitle));
                }
            }
        }?>

    </div>
    <!-- TOC ment -->
    <div class="access-sticky">
    <?php
        // TOC目录
        widget_toc();
        // 站点信息
        widget_info();
    ?>
    </div>
</aside>
</div>

<!-- 标签 -->
<div id="search-result-wrapper" class="d-flex justify-content-center d-none">
    <div class="col-11 content">
        <div id="search-hints">
            <section>
                <h2 class="panel-heading">
                    <font dir="auto" style="vertical-align: inherit;">
                        <font dir="auto" style="vertical-align: inherit;">热门标签</font>
                    </font>
                </h2>
                <?php 
                    global $CACHE;
                    $tag_cache = $CACHE->readCache('tags');
                
                ?>
                <div class="d-flex flex-wrap mt-3 mb-1 me-3"> 
                    <?php foreach ($tag_cache as $value): ?>
                        <a class="post-tag btn btn-outline-primary" href="<?= Url::tag($value['tagurl']) ?>">
                            <font dir="auto" style="vertical-align: inherit;">
                                <font dir="auto" style="vertical-align: inherit;"><?= $value['tagname'] ?></font>
                            </font>
                        </a> 
                    <?php endforeach ?>
                </div>
            </section>
        </div>
        <div id="search-results" class="d-flex flex-wrap justify-content-center text-muted mt-3"></div>
    </div>
</div>
<?php include View::getView('footer'); ?>