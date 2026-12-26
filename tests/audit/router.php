<?php
// Restrict the temporary PHP server to the front controller and theme assets.
if (PHP_SAPI !== 'cli-server') exit;
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (preg_match('~^/content/templates/chirpy-emlog/assets/[\w./@+-]+$~', $path)
    && strpos($path, '..') === false && is_file('.'.$path)) return false;
if ($path === '/') {
    require getcwd().'/index.php';
    return true;
}
http_response_code(404);
