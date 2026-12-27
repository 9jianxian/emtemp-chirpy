<?php
if (PHP_SAPI !== 'cli') exit(1);
define('EMLOG_ROOT', str_replace('\\','/',realpath(sys_get_temp_dir())) . '/chirpy-test-' . bin2hex(random_bytes(12)));
define('DB_PREFIX','fixture_');
define('DB_NAME','fixture');
define('AUTH_KEY',random_bytes(32));
define('BLOG_URL','https://example.invalid/blog/');
require $argv[1] . '/catalog.php';
function ch_option($name) { return $GLOBALS['settings'][$name] ?? ''; }
class Database {
    public static function getInstance() { return new self; }
    public function once_fetch_array($sql) {
        if (strpos($sql,"hide='n' AND checked='y' AND date>")===false) throw new Exception($sql);
        return ['publication'=>$GLOBALS['future'] ?? null];
    }
}
function check_catalog($name,$ok) {
    if (!$ok) throw new RuntimeException($name);
    $GLOBALS['checks'][]=$name;
}
$path = EMLOG_ROOT.'/content/cache';
$settings = ['tag_cache'=>'1','related_cache'=>'1'];
foreach ([['45','330',45,330],['0','65',30,256],['1441','1026',30,256],['5x','100x',30,256],['1440','1024',1440,1024]] as $case) {
    [$settings['cache_ttl'],$settings['related_slots'],$ttl,$slots]=$case;
    check_catalog('缓存有效期与双槽容量边界 '.implode('/',$case),ChirpyCatalog::minutes()===$ttl && ChirpyCatalog::slots('related')===$slots);
}
unset($settings['cache_ttl'],$settings['related_slots']);
$builds = 0;
$get = static function () use (&$builds) {
    return ChirpyCatalog::remember('tags', static function () use (&$builds) {
        return [9=>['count'=>++$builds,'name'=>'真实 & <标签>','posts'=>[]]];
    })[9]['count'];
};
check_catalog('目录缺失时实时计算',$get()===1);
mkdir($path,0700,true);
try {
    $settings['tag_cache']='0';
    check_catalog('关闭后不建目录',$get()===2 && !glob("$path/chirpy*"));
    $settings['tag_cache']='1';
    check_catalog('缓存命中与中文保真',$get()===3 && $get()===3);
    $dir=glob("$path/chirpy12-*")[0];
    $slot="$dir/tags-0.php";
    $raw=file_get_contents($slot);
    check_catalog('直接执行保护与标签编码',strpos($raw,'<?php exit; ?>')===0 && strpos($raw,'<标签>')===false);
    check_catalog('默认不写统计',!file_exists("$dir/stats.php") && ChirpyCatalog::events()['tags']==='hit');
    file_put_contents($slot,str_replace('"count":3','"count":9',$raw));
    check_catalog('摘要签名不符后重建',$get()===4);
    file_put_contents($slot,substr($raw,0,20));
    check_catalog('截断文件后重建',$get()===5);
    file_put_contents($slot,str_repeat('x',8388609));
    check_catalog('过大文件拒读',$get()===6);
    $settings['cache_epoch']='next';
    check_catalog('刷新版本号即时生效',$get()===7);
    $future=time()+3;
    ChirpyCatalog::invalidate();
    check_catalog('定时发布前到期',$get()===8 && ChirpyCatalog::inspect()['counts']['tags']['until']===$future);
    unset($future);
    ChirpyCatalog::invalidate();
    ChirpyCatalog::remember('tags',static function () {
        ChirpyCatalog::invalidate();
        return [9=>['count'=>41,'name'=>'过期','posts'=>[]]];
    });
    check_catalog('重建途中发布不会写回旧值',$get()===9);
    check_catalog('正文与归档请求不写入缓存',ChirpyCatalog::remember('md-1',static function () { return 'raw'; })==='raw'
        && ChirpyCatalog::remember('years',static function () { return [2025=>17]; })===[2025=>17]
        && !glob("$dir/markdown*") && !glob("$dir/years*"));
    $negative=static function () { return []; };
    ChirpyCatalog::remember('post-0',$negative);
    check_catalog('空推荐短期复用',ChirpyCatalog::remember('post-0',static function () { return [1]; })===[]
        && ChirpyCatalog::inspect()['counts']['related']['until']<=time()+60);
    $settings['related_slots']='64';
    for ($i=1;$i<=120;$i++) ChirpyCatalog::remember('post-'.$i,static function () use ($i) { return [$i]; });
    check_catalog('容量限制与槽位冲突',count(glob("$dir/related-*.php"))<=64 &&
        ChirpyCatalog::remember('post-120',$negative)===[120]);
    ChirpyCatalog::remember('post-invalid',static function () { return ['title'=>'非法结构']; });
    check_catalog('不存储错误类型',ChirpyCatalog::remember('post-invalid',$negative)===[]);
    $other=glob("$dir/related-*.php")[0];
    copy($slot,$other);
    check_catalog('签名绑定文件类型',ChirpyCatalog::inspect()['counts']['related']['stale']>0);
    $foreign="$dir/foreign.php";
    file_put_contents($foreign,'unchanged');
    file_put_contents("$dir/tags-000.php",'unrelated');
    $tmp=$slot.'.tmp.php';
    file_put_contents($tmp,'partial');
    chmod($tmp,0600);
    ChirpyCatalog::inspect('expired');
    check_catalog('回收中断写入并保留有效数据',!file_exists($tmp) && $get()===9);
    ChirpyCatalog::inspect('clear','related');
    check_catalog('按类型清理',!glob("$dir/related-*.php") && $get()===9);
    check_catalog('拒绝未知清理类型',ChirpyCatalog::inspect('clear','unknown')===null && $get()===9);
    $settings['private_tags']='1';
    check_catalog('权限变化不复用旧计数',$get()===10);
    ChirpyCatalog::invalidate();
    check_catalog('清理失效数据',ChirpyCatalog::inspect('expired')['removed']>0 && !file_exists($slot));
    if (@symlink($foreign,$slot)) {
        check_catalog('跳过符号链接',$get()===11 && is_link($slot) && file_get_contents($foreign)==='unchanged');
        unlink($slot);
    } else $skipped[]='宿主无法创建符号链接';
    if (@link($foreign,$slot)) {
        check_catalog('跳过硬链接',$get()>10 && file_get_contents($foreign)==='unchanged');
        unlink($slot);
    } else $skipped[]='宿主无法创建硬链接';
    $lock=fopen("$dir/build-tags-0.lock",'c+b');
    if (!flock($lock,LOCK_EX)) throw new RuntimeException('test lock');
    $t=microtime(true);
    $get();
    fclose($lock);
    check_catalog('重建锁超时仍返回实时结果',!file_exists($slot) && microtime(true)-$t<4);
    $get();
    $before=file_get_contents($slot);
    mkdir($tmp);
    ChirpyCatalog::invalidate();
    $get();
    check_catalog('临时写入失败保留原文件',file_get_contents($slot)===$before);
    rmdir($tmp);
    $get();
    $before=$builds;
    $gate=fopen("$dir/gate.lock",'r+b');
    if (!flock($gate,LOCK_EX)) throw new RuntimeException('gate lock');
    check_catalog('自检报告锁忙',ChirpyCatalog::diagnose()==='lock');
    check_catalog('失效超时标记待刷新',!ChirpyCatalog::invalidate() && file_exists("$dir/pending.lock"));
    fclose($gate);
    check_catalog('标记存在时不复用旧数据',ChirpyCatalog::inspect()['counts']['tags']['live']===0);
    check_catalog('下次访问恢复并命中新一代',$get()===$before+1 && $get()===$before+1 && !file_exists("$dir/pending.lock"));
    check_catalog('读写自检保留有效缓存',ChirpyCatalog::diagnose()==='ok' && !glob("$dir/probe-*") && $get()===$before+1);
    if (DIRECTORY_SEPARATOR!=='\\') {
        chmod($dir,0755);
        check_catalog('拒绝开放的站点子目录',ChirpyCatalog::diagnose()==='directory');
        chmod($dir,0700);
        chmod($slot,0644);
        check_catalog('拒绝公开可读数据文件',ChirpyCatalog::inspect()['failed']>0);
        chmod($slot,0600);
    }
    ChirpyCatalog::inspect('clear');
    check_catalog('全清仅移除本站数据',!file_exists($slot) && file_get_contents($foreign)==='unchanged' &&
        file_get_contents("$dir/tags-000.php")==='unrelated');
    echo in_array('--report',$argv,true) ? json_encode(['checks'=>$checks,'skipped'=>$skipped ?? []],JSON_UNESCAPED_UNICODE) :
        count($checks)." cache isolation, integrity, deadline and fallback checks passed.\n";
} finally {
    foreach (glob("$path/chirpy12-*") as $d) {
        foreach (array_diff(scandir($d),['.','..']) as $name) {
            $file="$d/$name";
            if (!is_link($file) && is_dir($file)) rmdir($file);
            else unlink($file);
        }
        rmdir($d);
    }
    rmdir($path);
    rmdir(dirname($path));
    rmdir(EMLOG_ROOT);
}
