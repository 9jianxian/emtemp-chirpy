<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }
if (!ISLOGIN || !defined('ROLE') || ROLE!=='admin') { http_response_code(403); exit; }

// This controller runs during init.php, before admin/globals.php has filled
// the view context. Never include globals.php recursively or wrap API responses.
function ch_admin_headers()
{
    // EMLOG starts the session lazily when reading the form token. Let PHP
    // apply its session cache limiter before setting the final panel policy.
    LoginAuth::getToken();
    $nonce=base64_encode(random_bytes(18));
    header('Cache-Control: private, no-store');
    header('Referrer-Policy: no-referrer');
    header('X-Frame-Options: DENY');
    header('X-Content-Type-Options: nosniff');
    // EMLOG Pro 2.6.41 injects two fixed <style> blocks. Hash the exact CSS
    // text from layer/layer.js and message.min.js, including whitespace.
    $nativeStyles="'sha256-vYpLWKPkhc4MiwJ5+rFOVCi+QhckCPKkmujn2a13gNU=' "
        ."'sha256-xh4vrD1zJ2YHpxXS452WGVNAKoCPaof6GqR+7lkuS38='";
    header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; "
        ."script-src 'nonce-$nonce' 'self'; connect-src 'self'; "
        ."style-src 'self'; style-src-elem 'self' $nativeStyles; style-src-attr 'unsafe-inline'; "
        ."font-src 'self' data:; img-src 'self' data: blob:", false);
    return $nonce;
}

function ch_admin_shell($part,$nonce)
{
    global $CACHE;
    $sta_cache=$CACHE->readCache('sta');
    $user_cache=$CACHE->readCache('user');
    $currentUser=User::getCurrentUser();
    $shortcuts=is_callable(['Shortcut','getActive']) ? Shortcut::getActive() : [];
    $action='';
    ob_start();
    if ($part==='header') include View::getAdmView('header');
    else include View::getAdmView('footer');
    $html=ob_get_clean();
    // Authorize the native bootstrap blocks only. Do not add a nonce to
    // arbitrary inline scripts supplied by admin hooks or enable unsafe-eval.
    if ($part==='header') {
        $html=preg_replace('~<script>(?=\s*var _langJS\s*=)~','<script nonce="'.$nonce.'">',$html,1);
        $html=str_replace('</head>','<link rel="stylesheet" href="'.ch_e(TEMPLATE_URL).'assets/css/admin.css?v=119"></head>',$html);
    } else {
        $html=preg_replace('~<script>(?=\s*\$\(document\)\.ready\(function\(\)\s*\{\s*AIChat\.init\(\);)~','<script nonce="'.$nonce.'">',$html,1);
        $html=preg_replace('~(<script src="\./views/js/ai-chat\.js[^"]*"></script>\s*)<script>~','$1<script nonce="'.$nonce.'">',$html,1);
    }
    echo $html;
}

function ch_admin_start($id,$title,$nonce)
{
    ob_start();
    ch_admin_shell('header',$nonce);
    ?>
    <main class="ch-admin pb-4" id="<?= $id ?>" data-ch-panel="<?= $id ?>">
        <div class="d-sm-flex align-items-center justify-content-between mb-4">
            <h1 class="h4 mb-0 text-gray-800"><?= ch_e($title) ?></h1>
            <div class="ch-links">
            <?php foreach (chirpy_admin_panels() as $key=>$name): if ($key===$id) continue; ?>
                <a href="index.php?chirpy_<?= $key ?>=1"><?= $name ?></a>
            <?php endforeach; ?>
            </div>
        </div>
    <?php
}

function ch_admin_end($nonce)
{
    echo '</main><script src="'.ch_e(TEMPLATE_URL).'assets/js/admin.js?v=119"></script>';
    ch_admin_shell('footer',$nonce);
    View::output();
}
