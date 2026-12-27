<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

// BLOG_URL is the installation directory. Never grant a scope above it, even
// when EMLOG rewrites other paths (or a subdirectory is served through a proxy).
$chScope = parse_url(BLOG_URL, PHP_URL_PATH) ?: '/';
$chEndpoint = Input::getStrVar('chirpy_pwa');
if (!in_array($chEndpoint, ['manifest','worker'], true)
    || ($_SERVER['REQUEST_URI'] ?? '') !== $chScope.'?chirpy_pwa='.$chEndpoint) return;
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
header('Cross-Origin-Resource-Policy: same-origin');
header("Content-Security-Policy: default-src 'none'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    header('Allow: GET', true, 405);
    exit;
}
$chMode = function_exists('_g') ? (string)_g('ch_pwa') : '';
$chAssets = parse_url(TEMPLATE_URL, PHP_URL_PATH).'assets/';
if (substr($chAssets, 0, strlen($chScope)) !== $chScope || strpos($chAssets, '//') !== false
    || strpos($chAssets, '\\') !== false || strpos($chAssets, '..') !== false) {
    http_response_code(404);
    exit;
}
if ($chEndpoint === 'worker') {
    header('Content-Type: application/javascript; charset=UTF-8');
    // Only a JSON string for the local template path. No titles, request data,
    // user identity or configurable CDN endpoints are inserted in the worker.
    echo 'const assetPath=', json_encode($chAssets, JSON_HEX_TAG | JSON_THROW_ON_ERROR), ";\n";
    readfile(View::getView($chMode === 'offline' ? 'views/worker' : 'views/retire', '.js'));
    exit;
}
if (!in_array($chMode, ['1','offline'], true)) {
    http_response_code(404);
    exit;
}
$chText = static function ($value) {
    return trim(html_entity_decode(strip_tags((string)$value), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
};
$chName = $chText(_g('ch_pwa_name'));
if ($chName === '') $chName = $chText(_g('ch_title'));
if ($chName === '') $chName = $chText(Option::get('blogname'));
if ($chName === '') $chName = 'Chirpy';
$chShort = $chText(_g('ch_pwa_short'));
$chColor = static function ($key,$fallback) {
    $color=trim((string)_g('ch_pwa_'.$key));
    return preg_match('/^#[0-9a-f]{6}$/iD',$color) ? $color : $fallback;
};
require_once View::getView('app_icon');
header('Content-Type: application/manifest+json; charset=UTF-8');
echo json_encode([
    'id'=>$chScope, 'scope'=>$chScope, 'start_url'=>$chScope, 'display'=>'standalone', 'lang'=>'zh-CN',
    'name'=>$chName, 'short_name'=>mb_substr($chShort !== '' ? $chShort : $chName, 0, 12, 'UTF-8'),
    'description'=>mb_substr($chText(_g('ch_pwa_desc')),0,200,'UTF-8'),
    'theme_color'=>$chColor('theme','#2a1e6b'), 'background_color'=>$chColor('bg','#ffffff'),
    'icons'=>array_map(static function ($size) use ($chAssets) {
        $dim = $size.'x'.$size;
        $icon=ch_app_icon($size);
        return ['src'=>$icon ?: $chAssets.'img/favicons/web-app-manifest-'.$dim.'.png',
            'sizes'=>$dim, 'type'=>'image/png', 'purpose'=>!$icon && $size === 512 ? 'any maskable' : 'any'];
    }, [192,512])
], JSON_INVALID_UTF8_SUBSTITUTE | JSON_HEX_TAG | JSON_UNESCAPED_UNICODE);
exit;
