<?php
defined('EMLOG_ROOT') || exit('access denied!');

$manifestPath = TEMPLATE_PATH . '/images/favicons/site.webmanifest';
$cacheTime = 86400; // 缓存时间，单位为秒（这里设置为一天）

$needRebuild = true;
if (file_exists($manifestPath)) {
    if (time() - filemtime($manifestPath) < $cacheTime) {
        $needRebuild = false;
    }
}

if ($needRebuild) {
    $blogname = Option::get('blogname');
    $bloginfo = Option::get('bloginfo');
    $siteRoot = BLOG_URL;
    $iconBase = TEMPLATE_URL . "images/favicons/";

    $manifest = [
        "name" => $blogname,
        "short_name" => mb_substr($blogname, 0, 6),
        "description" => $bloginfo,
        "id" => "/",
        "scope" => $siteRoot,
        "start_url" => $siteRoot,
        "display" => "standalone",
        "theme_color" => "#f7f7f7",
        "background_color" => "#ffffff",
        "icons" => [
            [
                "src" => $iconBase . "android-chrome-192x192.png",
                "sizes" => "192x192",
                "type" => "image/png",
                "purpose" => "maskable any",
            ],
            [
                "src" => $iconBase . "android-chrome-512x512.png",
                "sizes" => "512x512",
                "type" => "image/png",
                "purpose" => "maskable any",
            ],
        ]
    ];

    $jsonContent = json_encode($manifest, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    file_put_contents($manifestPath, $jsonContent);
}
?>