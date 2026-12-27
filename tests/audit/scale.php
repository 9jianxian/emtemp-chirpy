<?php
// CLI only, called from seed.php with its disposable database connection.
if (PHP_SAPI !== 'cli' || !isset($db,$matches) || !getenv('AUDIT_KEY')) exit(1);
$total = (int)$matches[1];
$count = (int)$db->query("SELECT COUNT(*) FROM audit_blog WHERE type='blog'")->fetch_row()[0];
$tags = [];
$date = 1262304000;
$distribution = ['empty'=>0,'sparse'=>0,'regular'=>0,'dense'=>0];
$db->begin_transaction();
$batch = [];
for ($i=0;$i<$total;$i++) {
    $gid = 1001+$i;
    // Keep even the largest hot tag under the native TEXT column limit.
    $ids = [1+$i%23, 24+$i%127, 151+$i%503, 654+(int)($i/40)];
    if ($i%10 === 1) $ids = [];
    if ($i%10 === 2) $ids = [$ids[0]];
    if ($i%10 === 3) for ($j=0;$j<8;$j++) $ids[] = 4000+$j*71+$i%71;
    $distribution[[0=>'empty',1=>'sparse',4=>'regular',12=>'dense'][count($ids)]]++;
    foreach ($ids as $id) $tags[$id][]=$gid;
    if ($i<$count) continue;
    $time=$date+$i*4400;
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
    if (strlen($list)>65535) throw new RuntimeException('Native tag list too long');
    $stmt->bind_param('isss',$tid,$name,$list,$list);
    $stmt->execute();
}
$db->commit();
file_put_contents('population.json',json_encode(['tags'=>count($tags),'links'=>array_sum(array_map('count',$tags)),
    'distribution'=>$distribution,'mysql'=>$db->server_info]));
echo "$total posts, ".count($tags)." tags, ".$db->server_info."\n";
