<?php
// Restrict the temporary PHP server to the front controller and theme assets.
if (PHP_SAPI !== 'cli-server') exit;
// Keep visual reference comparisons independent of the public network.
if (getenv('AUDIT_CDN')!=='1') define('CHIRPY_LOCAL_ASSETS',true);
if (getenv('AUDIT_SCALE') === '1' && parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) === '/') {
    $started = hrtime(true);
    $GLOBALS['auditSql'] = [0,0,0];
    $GLOBALS['auditParts'] = $GLOBALS['auditPlans'] = [];
    register_shutdown_function(static function () use ($started) {
        [$queries,$ns,$rows] = $GLOBALS['auditSql'];
        $metrics = ['ms'=>(hrtime(true)-$started)/1e6, 'php'=>PHP_VERSION,'queries'=>$queries,
            'sqlMs'=>$ns/1e6,'rows'=>$rows,'peak'=>memory_get_peak_usage(false)];
        $source=(new ReflectionFunction('ch_archive'))->getFileName();
        preg_match('/^Version: ([\d.]+)/m',file_get_contents(dirname($source).'/header.php'),$version);
        $metrics['template']=$version[1];
        $metrics['parts']=$GLOBALS['auditParts'];
        $metrics['cache']=is_callable(['ChirpyCatalog','events']) ? ChirpyCatalog::events() : [];
        $metrics['batches']=$GLOBALS['auditBatches'] ?? 0;
        $metrics['plans']=$GLOBALS['auditPlans'];
        $metrics['pid']=getmypid();
        $metrics['start']=$started;
        $metrics['end']=hrtime(true);
        $name=getcwd().'/timing'.(int)getenv('AUDIT_WORKER').'.json';
        file_put_contents($name.'.tmp',json_encode($metrics));
        rename($name.'.tmp',$name);
    });
}
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
// Serve the two missing sample images locally. Playwright route interception
// disables normal browser caching, including the worker's static cache path.
if (getenv('AUDIT_PWA')==='1' && in_array(basename($path), ['devices-mockup.png','pages-source-light.png'],true)) {
    header('Content-Type: image/png');
    readfile('./content/templates/chirpy-emlog/assets/img/favicons/web-app-manifest-192x192.png');
    exit;
}
if (getenv('AUDIT_PWA')==='1' && $path==='/content/uploadfile/202612/app.png') return false;
if (getenv('AUDIT_PWA')==='1' && $path==='/other-worker.js') {
    header('Content-Type: application/javascript');
    echo 'self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));';
    exit;
}
if (getenv('AUDIT_SCALE')==='1' && $path==='/prime-options' && $_SERVER['REQUEST_METHOD']==='POST') {
    $GLOBALS['auditSql'] = [0,0,0];
    $GLOBALS['auditParts'] = $GLOBALS['auditPlans'] = [];
    require getcwd().'/init.php';
    $options=Cache::getInstance()->readCache('options');
    if (!empty($options['active_plugins']) && !class_exists('ChirpyCatalog',false)) echo 'options-ready';
    exit;
}
// Only in the private panel tests, using disposable identities.
if (getenv('AUDIT_CACHE')==='1' && getenv('AUDIT_EDIT_KEY')) {
    if ($path==='/favicon.ico' && is_file('./favicon.ico')) return false;
    if (preg_match('~^/admin/(?:views|editor\.md)/[a-zA-Z0-9_/.-]+\.(?:css|js|woff2?|ttf|svg|png|jpg)$~D',$path)
        && strpos($path,'..')===false && is_file('.'.$path)) return false;
    if (getenv('AUDIT_SETTINGS')==='1' && strpos($path,'..')===false) {
        // Use EMLOG's offline mode so the admin UI does not contact the store.
        define('OFFLINE_MODE',true);
        $readOnly=['index','article','page','comment','sort','tag','data','link','navbar','plugin','user','widgets','setting','media'];
        if ($_SERVER['REQUEST_METHOD']==='GET' && isset($_SERVER['HTTP_X_AUDIT_READ'])
            && hash_equals(getenv('AUDIT_EDIT_KEY'),$_SERVER['HTTP_X_AUDIT_READ'])
            && preg_match('~^/admin/([a-z]+)\.php$~D',$path,$match) && in_array($match[1],$readOnly,true)
            && ($_SERVER['REQUEST_URI']===$path || $_SERVER['REQUEST_URI']==='/admin/data.php?action=credits')) {
            $_SERVER['SCRIPT_FILENAME']=getcwd().$path;
            $_SERVER['SCRIPT_NAME']=$path;
            chdir(getcwd().'/admin');
            require '../init.php';
            if (!ISLOGIN || ROLE!=='admin' || DB_NAME!=='chirpy_test' || DB_PREFIX!=='audit_') {
                http_response_code(403);
                exit;
            }
            require $match[1].'.php';
            exit;
        }
        if (in_array($path,['/content/plugins/tips/preview.jpg','/content/plugins/tpl_options/preview.jpg'],true)
            && is_file('.'.$path)) return false;
        if (preg_match('~^/(?:admin/views|admin/editor\.md|content/plugins/tpl_options/assets|content/templates)/[a-zA-Z0-9_/.-]+\.(?:css|js|woff2?|ttf|svg|png|jpg|gif|webp)$~D',$path)
            && is_file('.'.$path)) return false;
        if (($path==='/admin/template.php' && $_SERVER['REQUEST_METHOD']==='GET') || $path==='/admin/plugin.php') {
            $_SERVER['SCRIPT_FILENAME']=getcwd().$path;
            $_SERVER['SCRIPT_NAME']=$path;
            chdir(getcwd().'/admin');
            require '../init.php';
            if (!ISLOGIN || ROLE!=='admin' || Input::getStrVar('action')!==''
                || ($path==='/admin/plugin.php' && (Input::getStrVar('plugin')!=='tpl_options'
                    || Input::getStrVar('template')!=='chirpy-emlog'))) { http_response_code(403); exit; }
            require $path==='/admin/template.php' ? 'template.php' : 'plugin.php';
            exit;
        }
    }
    if ($path==='/sample-user' && $_SERVER['REQUEST_METHOD']==='POST'
        && hash_equals(getenv('AUDIT_EDIT_KEY'),$_SERVER['HTTP_X_AUDIT_KEY'] ?? '')) {
        require getcwd().'/init.php';
        $user=['fixture','sampleeditor','samplewriter'][Input::postIntVar('sample')] ?? '';
        if (!$user || DB_NAME!=='chirpy_test' || DB_PREFIX!=='audit_') exit;
        LoginAuth::setAuthCookie($user);
        http_response_code(204);
        exit;
    }
    if ($path==='/admin/index.php') {
        $_SERVER['SCRIPT_FILENAME']=getcwd().'/admin/index.php';
        $_SERVER['SCRIPT_NAME']=$path;
        chdir(getcwd().'/admin');
        require '../init.php';
        header('X-Fixture-Role: '.ROLE);
        if (Input::getIntVar('chirpy_cache')===1 || Input::getIntVar('chirpy_performance')===1 ||
            Input::getIntVar('chirpy_health')===1) { http_response_code(403); exit; }
        doAction('adm_menu_data');
        exit;
    }
    if ($path==='/sample-filter') {
        require getcwd().'/init.php';
        $sample=(new Log_Model())->getOneLogForHome(302);
        function sample_filter($article,&$output) { $output['log_content'].='|filtered-once'; }
        addAction('article_content_echo','sample_filter');
        doMultiAction('article_content_echo',$sample,$sample);
        echo substr_count($sample['log_content'],'|filtered-once');
        exit;
    }
}
// Exercise real hooks without exposing an admin session or accepting article text.
if ($path === '/test-edit' && $_SERVER['REQUEST_METHOD'] === 'POST' && getenv('AUDIT_EDIT_KEY')
    && hash_equals(getenv('AUDIT_EDIT_KEY'), $_SERVER['HTTP_X_AUDIT_KEY'] ?? '')) {
    require getcwd().'/init.php';
    if (DB_NAME !== 'chirpy_test' || DB_PREFIX !== 'audit_' || Input::postIntVar('as_logid') !== 301) exit;
    $row = ['title'=>'旧文已编辑'];
    doMultiAction('pre_save_log', $row, $row);
    Database::getInstance()->query("UPDATE audit_blog SET title='旧文已编辑' WHERE gid=301");
    doAction('save_log', 301, '', $row);
    Output::ok((int)Storage::getInstance('chirpy_edits')->getValue('edit_301'));
}
if (preg_match('~^/content/templates/chirpy-emlog/assets/[\w./@+-]+$~', $path)
    && strpos($path, '..') === false && is_file('.'.$path)) return false;
if ($path === '/' || (getenv('AUDIT_COMMENTS') === '1' && $_SERVER['REQUEST_METHOD'] === 'POST'
    && $_SERVER['REQUEST_URI'] === '/index.php?action=addcom')) {
    require getcwd().'/index.php';
    return true;
}
http_response_code(404);
