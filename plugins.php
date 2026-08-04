<?php

use BenjaminHoegh\ParsedownExtended\ParsedownExtended;
/**
 * 模板的系统调用文件
 * 模板启用后，该文件会被系统自动加载
 */
defined('EMLOG_ROOT') || exit('access denied!');



/**
 * 替换正文内容
 */
function content_replace($logData, &$result) {
    // 使用 ParsedownExtended 解析 Markdown 内容
    require View::getView('assets/lib/parsedown');
    require View::getView('assets/lib/ParsedownExtra');
    require View::getView('assets/lib/ParsedownExtended');

    $Parsedown = new ParsedownExtended();
    // 数学支持
    $Parsedown->config()->set('math', true);
    // 标题添加ID，默认开启
    //$Parsedown->config()->set('headings', true);
    // 警报提示框，默认开启,但是框内的MD文档不会解析。
    $Parsedown->config()->set('alerts', false);
    // 任务列表样式，默认挨得太近了。
    $Parsedown->config()->set('lists.tasks', false);
    // mermaid 渲染
    $Parsedown->config()->set('diagrams', false);
    // 目录功能
    $Parsedown->config()->set('toc', false);
    // 替换原有标题的锚点 ID生成逻辑，仿Github
    $Parsedown->setCreateAnchorIDCallback(function (string $text): string {
        return markdownSlugify($text);
    });

    $Log_Model = new Log_Model();
    $logContent = $Log_Model->getDetail($logData['logid'])['content'];
    $result['log_content'] = $Parsedown->text($logContent);

    // 为正文空白语言的代码块添加默认语言类
    $result['log_content'] = preg_replace_callback(
        '/<pre><code(.*?)>(.*?)<\/code><\/pre>/is',
        function ($matches) {
            $class = $matches[1];
            $content = $matches[2];

            // 如果没有指定语言，则添加默认语言类
            if (!preg_match('/class="language-/', $class)) {
                $class .= ' class="language-plaintext"';

            }

            return "<pre><code{$class}>{$content}</code></pre>";
        },
        $result['log_content']
    );
    
    // 为正文的提示框添加样式,这个可以解析
    $result['log_content'] = preg_replace_callback(
        '/<blockquote(.*?)>(.*?)<\/blockquote>/is',
        function ($matches) {
            $attrs = $matches[1];
            $content = $matches[2];

            // 找第一个 [!xxx] 标记（同时捕获类型）
            if (preg_match('/<p>(\[!(.*?)\])/',$content,$m)){
                $type = strtolower($m[2]);
                $attrs .= "class='markdown-alert markdown-alert-{$type}'";
                $type = ucfirst($type);
                $content = preg_replace('/<p>(\[!.*?\])/',"<p class='markdown-alert-title'> &nbsp; $type</p><p>",$content,1);

            }
            
            return "<blockquote {$attrs}>{$content}</blockquote>";
        },
        $result['log_content']
    );
    // 为正文的任务列表添加样式，ParsedownExtended 的任务列表会粘的太近
    $result['log_content'] = preg_replace_callback(
        '/(<li>)\s*\[(.?)\]\s*/i',
        function ($matches) {
            $checked = $matches[2] === 'x' ? ' checked' : '';
            return "{$matches[1]}<input type='checkbox' disabled{$checked}> ";
        },
        $result['log_content']
    );
    

}

addAction('article_content_echo', 'content_replace');


/**
 * 将 Markdown 标题内容转换为锚点 ID（GitHub 风格）
 *
 * @param string $content  标题纯文本（不含 # 标记，如 "1. 标题测试"）
 * @return string
 */
function markdownSlugify(string $content): string
{
    // 1. 转小写（UTF-8 安全）
    $slug = mb_strtolower($content, 'UTF-8');

    // 2. 移除 HTML 标签
    $slug = strip_tags($slug);

    // 3. 解码 HTML 实体（如 &amp; → &）
    $slug = html_entity_decode($slug, ENT_QUOTES | ENT_HTML5, 'UTF-8');

    // 4. 逐字符处理
    $result = '';
    $length  = mb_strlen($slug, 'UTF-8');
    $prevWasSpace = false;  // 上一个输出是否为连字符（或跳过的是空白）

    for ($i = 0; $i < $length; $i++) {
        $char = mb_substr($slug, $i, 1, 'UTF-8');

        // A. 空白字符（空格、制表符、换行、全角空格等）→ 转为连字符
        //    连续的空白只产生一个连字符
        if (preg_match('/^\s$/u', $char)) {
            if (!$prevWasSpace) {
                $result .= '-';
                $prevWasSpace = true;
            }
            continue;
        }

        // B. 连字符保留原样
        if ($char === '-') {
            $result .= $char;
            $prevWasSpace = false;
            continue;
        }

        // C. 标点符号（包括中文标点、括号、斜杠、下划线 _ 等）→ 丢弃
        //    注意：下划线属于 \p{P} (Pc)，GitHub 会移除
        //    丢弃后重置 prevWasSpace，使得"空格+标点+空格"产生两个连字符
        if (preg_match('/^\p{P}$/u', $char)) {
            $prevWasSpace = false;
            continue;
        }

        // D. 其他符号（数学符号、货币符号、Emoji 等）→ 丢弃
        if (preg_match('/^\p{S}$/u', $char)) {
            $prevWasSpace = false;
            continue;
        }

        // E. 保留：字母、数字、中文、日文、韩文等所有文字
        $result .= $char;
        $prevWasSpace = false;
    }

    // 5. 移除首尾连字符
    return trim($result, '-');
}


/**
 * 带重复标题去重的版本
 *
 * @param string $content      标题纯文本
 * @param array  &$usedSlugs   引用传递，记录已生成的 slug（键为 slug，值为出现次数）
 * @return string
 */
function markdownSlugifyUnique(string $content, array &$usedSlugs): string
{
    $slug = markdownSlugify($content);

    if (isset($usedSlugs[$slug])) {
        $usedSlugs[$slug]++;
        return $slug . '-' . $usedSlugs[$slug];
    }

    $usedSlugs[$slug] = 0;
    return $slug;
}

