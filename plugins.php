<?php
/**
 * 模板的系统调用文件
 * 模板启用后，该文件会被系统自动加载
 */
defined('EMLOG_ROOT') || exit('access denied!');



/**
 * 为正文的标题添加ID
 */
function content_replace($logData, &$result) {

    // 为 h1-h6 分别计数
    $counts = ['h1' => 0, 'h2' => 0, 'h3' => 0, 'h4' => 0, 'h5' => 0, 'h6' => 0];

    $result['log_content'] = preg_replace_callback(
        '/<h([1-6])(\s[^>]*)?>/i',  // 匹配 <h1> 到 <h6>，保留原有属性
        function ($matches) use (&$counts) {
            $level = $matches[1];           // 1, 2, 3...
            $existingAttrs = $matches[2] ?? '';  // 原有属性，如 ' class="title"'
            $tag = "h{$level}";
            
            $counts[$tag]++;                // 该级别计数 +1
            $id = "toc-{$tag}_{$counts[$tag]}";
            
            // 如果已有 id 属性，先移除，避免重复
            $existingAttrs = preg_replace('/\sid="[^"]*"/i', '', $existingAttrs);
            
            return "<{$tag}{$existingAttrs} id=\"{$id}\">";
        },
        $logData['log_content']
    );
}
addAction('article_content_echo', 'content_replace');