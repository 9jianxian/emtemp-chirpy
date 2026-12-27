<?php
// CLI only, called from seed.php with its disposable database connection.
if (PHP_SAPI !== 'cli' || !isset($db,$matches) || !getenv('AUDIT_KEY')) exit(1);
$total = (int)$matches[1];
$count = (int)$db->query("SELECT COUNT(*) FROM audit_blog WHERE type='blog'")->fetch_row()[0];
$tags = [];
$date = 1546300800;
$db->begin_transaction();
$batch = [];
for ($i=0;$i<$total;$i++) {
    $gid = 1001+$i;
    $ids = [1+$i%7, 8+$i%40, 48+$i%200, 248+(int)($i/10)];
    foreach ($ids as $id) $tags[$id][]=$gid;
    if ($i<$count) continue;
    $time=$date+$i*14400;
    $sort=2+$i%2;
    $csv=implode(',',$ids);
    $batch[]="($gid,'长文样本 $gid',$time,'## 第 $gid 篇\n\n".str_repeat('技术笔记，长文与媒体测试。',20)."','',1,$sort,'$csv')";
    if (count($batch)===100) {
        $db->query("INSERT INTO audit_blog (gid,title,date,content,excerpt,author,sortid,tags) VALUES ".implode(',',$batch));
        $batch=[];
    }
}
if ($batch) throw new RuntimeException('Unexpected scale batch');
$stmt=$db->prepare('INSERT INTO audit_tag (tid,tagname,gid) VALUES (?,?,?) ON DUPLICATE KEY UPDATE gid=?');
foreach ($tags as $tid=>$posts) {
    $name=sprintf('主题%04d',$tid);
    $list=implode(',',$posts);
    $stmt->bind_param('isss',$tid,$name,$list,$list);
    $stmt->execute();
}
$db->commit();
echo "$total posts, ".count($tags)." tags, ".$db->server_info."\n";
