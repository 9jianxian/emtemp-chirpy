<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

// A cover can be used on both the list and the article. Never run article
// filters or fetch a missing row to obtain a card image.
function ch_first_image($source, $rendered = null)
{
    if ($source === '' || (strpos($source, '![') === false && stripos($source, '<img') === false)) return '';
    if ($rendered === null) {
        require_once View::getView('markdown');
        $rendered = (new \Chirpy\Markdown\Renderer())->text($source);
    }
    $html = $rendered;
    if (stripos($html, '<img') === false) return '';
    $doc = new DOMDocument();
    $doc->loadHTML('<meta charset="UTF-8">' . $html, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
    foreach ($doc->getElementsByTagName('img') as $img) {
        if ($img->hasAttribute('data-no-cover')) continue;
        $url = ch_link_url($img->getAttribute('src'), true);
        if ($url !== '' && $url[0] !== '#') return $url;
    }
    return '';
}

function ch_cover($row, $rendered = null)
{
    $src = ch_link_url($row['log_cover'] ?? '', true);
    $privateAssets=ch_option('privacy')==='1';
    if ($privateAssets && !ch_local_resource($src)) $src='';
    if (isset($src[0]) && $src[0] === '#') $src = '';
    $fields = $row['fields'] ?? [];
    if ((string)($row['password'] ?? '') !== '') return [$src, '', ''];
    if ($src === '' && ch_option('first_image') === '1') {
        $src = ch_first_image($row['content_raw'] ?? $row['content'] ?? '', $rendered);
        if (ch_option('click_media')==='1' && !ch_local_resource($src)) $src='';
    }
    if ($src === '') $src=ch_link_url(ch_option('default_cover'),true);
    if ($src === '' || ($privateAssets && !ch_local_resource($src))) return ['', '', ''];
    $attrs = '';
    foreach (['dark','lqip'] as $key) {
        $url = ch_link_url($fields['chirpy_cover_'.$key] ?? '', true);
        if ($privateAssets && !ch_local_resource($url)) continue;
        if ($url !== '' && $url[0] !== '#' && $url !== $src) $attrs .= ' data-ch-' . $key . '="' . ch_e($url) . '"';
    }
    $focus = trim((string)($fields['chirpy_cover_focus'] ?? ''));
    if (preg_match('/^(?:100|[0-9]{1,2})% (?:100|[0-9]{1,2})%$/D', $focus)) {
        $attrs .= ' style="object-position:' . $focus . '"';
    }
    return [$src, trim((string)($fields['chirpy_cover_caption'] ?? '')), $attrs];
}

function ch_toc_depth($body, $fields)
{
    $depth = $fields['chirpy_toc'] ?? '';
    $allowed = ['2','3','4','5','6','off'];
    if (!in_array($depth, $allowed, true)) $depth = ch_option('toc_depth');
    if ($depth === 'off') return 0;
    if (!in_array($depth, $allowed, true)) $depth = '4';
    // Keep the upstream H2/H3 trigger, exclude explicitly skipped headings.
    $headings = $depth === '2' ? '2' : '23';
    return preg_match('~<h['.$headings.']\b(?![^>]*\sdata-toc-skip\b)~i', $body) ? (int)$depth : 0;
}
