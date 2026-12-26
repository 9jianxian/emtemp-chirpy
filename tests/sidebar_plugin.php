<?php
// Plugin Name: Sidebar fixture (only loaded by the isolated test runners)
defined('EMLOG_ROOT') || exit('access denied!');
if (PHP_SAPI !== 'cli' && PHP_SAPI !== 'cli-server') exit;

addAction('diff_side', 'reader_sidebar');

function reader_sidebar()
{
    // Some plugins define widgets only when diff_side is called.
    function widget_reader_books($title)
    {
        ?>
        <div class="widget shadow-theme" id="reader-books">
            <div class="widget-title m"><h3><?= $title ?></h3></div>
            <ul class="widget-list unstyle-li">
                <li><a href="#book-1">设计中的设计</a></li>
                <li><a href="#book-2">写给大家看的设计书</a></li>
            </ul>
        </div>
        <?php
    }
    ?>
    <div class="card" id="reader-pick">
        <div class="card-header">今日摘录</div>
        <div class="card-body">风吹一片叶，万物已惊秋。</div>
    </div>
    <?php
}

function widget_reader_notes($title)
{
    ?>
    <h3><?= $title ?></h3>
    <form id="reader-notes">
        <input name="note" aria-label="随手记" placeholder="写下读书心得…" size="48">
        <button type="button">收藏</button>
    </form>
    <script>
      document.querySelector('#reader-notes button').addEventListener('click', function () {
        this.textContent = '已收藏';
      });
    </script>
    <?php
}

function widget_reader_hidden($title)
{
    // No content for the current visitor.
    echo " \n";
}

function widget_reader_disabled($title)
{
    echo 'unexpected-widget';
}
