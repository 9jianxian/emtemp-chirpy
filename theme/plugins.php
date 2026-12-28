<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

// Only the two canonical front-controller URLs may serve PWA resources.
if (in_array(Input::getStrVar('chirpy_pwa'), ['manifest','worker'], true)) {
    require View::getView('pwa');
}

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
    $githubAlerts = function_exists('_g') && (string)_g('ch_github_alerts') === '1';
    $renderer = new \Chirpy\Markdown\Renderer($githubAlerts);
    $safe = function_exists('_g') && (string)_g('ch_safe_content') === '1';
    if ($safe) $renderer->setSafeMode(true);
    $public = (string)($article['password'] ?? '') === '' && function_exists('_g');
    $result['log_content'] = $renderer->article($article['content_raw'],
        $public && (string)_g('ch_image_size') === '1',
        $public && (string)_g('ch_image_preview') === '1',
        $public && (string)_g('ch_responsive') === '1');
    if (isset($article['excerpt_raw']) && $article['excerpt_raw'] !== '') {
        $excerpt=new \Chirpy\Markdown\Renderer();
        if ($safe) $excerpt->setSafeMode(true);
        $result['excerpt'] = $excerpt->text($article['excerpt_raw']);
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

// Read settings only on editor actions. Normal visits never write edit history.
function chirpy_watch_edit()
{
    if (!function_exists('_g') || (string)_g('ch_updates') !== '1') return;
    require_once View::getView('updates');
    ChirpyUpdates::before((int)Input::postIntVar('as_logid'));
}

function chirpy_save_edit($id)
{
    if (class_exists('ChirpyUpdates', false)) ChirpyUpdates::after((int)$id);
}

function chirpy_remove_edit($id)
{
    if (!function_exists('_g') || (string)_g('ch_updates') !== '1') return;
    require_once View::getView('updates');
    ChirpyUpdates::forget((int)$id);
}

addAction('pre_save_log', 'chirpy_watch_edit');
addAction('save_log', 'chirpy_save_edit');
addAction('del_log', 'chirpy_remove_edit');

function chirpy_expire_catalog()
{
    if (!function_exists('_g') || ((string)_g('ch_tag_cache') !== '1' && (string)_g('ch_related_cache') !== '1')) return;
    require_once View::getView('catalog');
    ChirpyCatalog::invalidate();
}

foreach (['save_log', 'del_log', 'approved_log', 'rejected_log'] as $chirpyHook) {
    addAction($chirpyHook, 'chirpy_expire_catalog');
}
// EMLOG's native tag edits and some bulk operations have no per-item hook.
if (ISLOGIN && defined('ROLE') && in_array(ROLE, ['admin','editor','writer'], true)) {
    $chirpyAdmin = str_replace('\\', '/', $_SERVER['SCRIPT_FILENAME'] ?? '');
    // Manual ZIP replacement bypasses EMLOG's upgrade callback. Migrate only
    // from the active theme's native management pages, never a public visit.
    if (ROLE==='admin' && dirname($chirpyAdmin)===str_replace('\\','/',EMLOG_ROOT.'/admin')
        && in_array(basename($chirpyAdmin), ['template.php','navbar.php'], true)
        && Input::getStrVar('action')==='' && realpath(TEMPLATE_PATH)===__DIR__) {
        addAction('adm_head','chirpy_migrate_menu');
    }
    if (ROLE==='admin' && function_exists('_g') && basename($chirpyAdmin)==='template.php') {
        addAction('adm_footer','chirpy_settings_editor');
    }
    if (ROLE==='admin' && function_exists('_g') && dirname($chirpyAdmin)===str_replace('\\','/',EMLOG_ROOT.'/admin')) {
        $chirpyPanels=chirpy_admin_panels();
        if ($chirpyPanels) addAction('adm_menu_data','chirpy_panel_links');
        if (basename($chirpyAdmin)==='index.php' && Input::getStrVar('action')==='') {
            $chirpyRequested=[];
            foreach (['cache','performance','health'] as $panelKey) {
                if (Input::getIntVar('chirpy_'.$panelKey)===1) $chirpyRequested[]=$panelKey;
            }
            if ($chirpyRequested) {
                if (count($chirpyRequested)!==1 || !isset($chirpyPanels[$chirpyRequested[0]])) {
                    http_response_code(403);
                    exit;
                }
                LoginAuth::checkLogin();
                User::checkRolePermission();
                require_once View::getView('admin_frame');
                if ($chirpyRequested[0]==='health') require View::getView('health_admin');
                elseif ($chirpyRequested[0]==='performance') require View::getView('performance_admin');
                else require View::getView('cache_admin');
                exit;
            }
        }
    }
    // Do not evict on opening the editor, author lookup, or update checks.
    $chirpyChanges = [
        'tag'=>['add_tag','update_tag','del_tag','operate_tag'],
        'article'=>['del','tag','pub','operate_log'],
        'sort'=>['save','del','taxis'], 'data'=>['import','Cache'],
        'template'=>['use','upgrade_done'], 'plugin'=>['active','inactive','inactive_all','save_setting'],
    ];
    if (preg_match('~/admin/([a-z]+)\.php$~D', $chirpyAdmin,$chirpyMatch)
        && in_array(Input::getStrVar('action') ?: Input::postStrVar('action'),$chirpyChanges[$chirpyMatch[1]] ?? [],true)) {
        register_shutdown_function('chirpy_expire_catalog');
    }
}

function chirpy_admin_panels()
{
    $items=[];
    if ((string)_g('ch_cache_panel')==='1') $items['cache']='缓存';
    if ((string)_g('ch_perf_panel')==='1' && is_callable(['TplOptions','getInstance'])) $items['performance']='性能优化';
    if ((string)_g('ch_health')==='1') $items['health']='站点检查';
    return $items;
}

function chirpy_panel_links()
{
    foreach (chirpy_admin_panels() as $key=>$title) {
        echo '<a class="collapse-item" id="menu_chirpy_'.$key.'" href="index.php?chirpy_'.$key.'=1">Chirpy '.$title.'</a>';
    }
}

function chirpy_migrate_menu()
{
    require_once View::getView('callback');
    ChirpyMenuRegistration::reconcile(false, true);
}

function chirpy_settings_editor()
{
    require View::getView('options');
    $config=json_decode(file_get_contents(View::getView('views/config','.json')),true);
    $settings=['commit'=>$config['assetsCommit'],'site'=>BLOG_URL,'template'=>Template::getCurrentTemplate(),
        'local'=>defined('CHIRPY_LOCAL_ASSETS') && CHIRPY_LOCAL_ASSETS];
    foreach ($options as $key=>$spec) {
        if ($key==='TplOptionsNavi') continue;
        $settings['defaults'][$key]=$spec['default'];
    }
    $base=htmlspecialchars(TEMPLATE_URL,ENT_QUOTES,'UTF-8').'assets/';
    echo '<link rel="stylesheet" href="'.$base.'css/settings.css?v=119">',
        '<script defer data-ch-settings="',htmlspecialchars(json_encode($settings),ENT_QUOTES,'UTF-8'),
        '" src="'.$base.'js/settings.js?v=1191"></script>';
}
