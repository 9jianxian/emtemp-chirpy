<?php
// Restrict the temporary PHP server to the front controller and theme assets.
if (PHP_SAPI !== 'cli-server') exit;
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
