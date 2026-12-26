<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

function chirpy_render_markdown($article, &$result)
{
    // Older controllers expose only rendered HTML. Fetch the source only in that case.
    if (!isset($article['content_raw']) && !empty($article['logid'])) {
        $row = (new Log_Model())->getDetail((int)$article['logid']);
        $article['content_raw'] = $row['content'] ?? null;
        $article['excerpt_raw'] = $row['excerpt'] ?? '';
    }
    if (!isset($article['content_raw'])) return;
    require_once View::getView('markdown');
    $result['log_content'] = (new \Chirpy\Markdown\Renderer())->text($article['content_raw']);
    if (isset($article['excerpt_raw']) && $article['excerpt_raw'] !== '') {
        $result['excerpt'] = (new \Chirpy\Markdown\Renderer())->text($article['excerpt_raw']);
    }
}

// EMLOG loads the theme after plugins. Run before their shortcode/visibility
// filters so that replacing the original Markdown pass never undoes their edits.
global $emHooks;
if (empty($emHooks['article_content_echo'])) {
    addAction('article_content_echo', 'chirpy_render_markdown');
} else {
    array_unshift($emHooks['article_content_echo'], 'chirpy_render_markdown');
}
