<?php
// CLI-only EMLOG controller fixture. No server-side routing or real site credentials.
if (PHP_SAPI !== 'cli') exit;
define('EMLOG_ROOT', __DIR__);
define('TEMPLATE_PATH', $argv[1] . '/');
define('BLOG_URL', '/blog/');
define('TEMPLATE_URL', BLOG_URL . 'content/templates/chirpy-emlog/');
define('ISLOGIN', false);
define('DB_PREFIX', 'test_');
date_default_timezone_set('Asia/Shanghai');
error_reporting(E_ALL);
set_error_handler(static function ($level, $message, $file, $line) {
    throw new ErrorException($message, 0, $level, $file, $line);
});
parse_str($argv[2] ?? '', $query);
class Input {
    public static function getStrVar($key) { return $GLOBALS['query'][$key] ?? ''; }
    public static function getIntVar($key) { return (int)self::getStrVar($key); }
}
class View {
    public static function getView($name, $ext = '.php') { return TEMPLATE_PATH . $name . $ext; }
}
class Option {
    public static function get($key) {
        return ['blogname'=>'Chirpy', 'bloginfo'=>'记录技术与生活', 'login_comment'=>'n'][$key] ?? '';
    }
}
class Url {
    public static function log($id) { return BLOG_URL . '?post=' . $id; }
    public static function sort($id) { return BLOG_URL . '?sort=' . $id; }
    public static function tag($name) { return BLOG_URL . '?tag=' . $name; }
    public static function author($id) { return BLOG_URL . '?author=' . $id; }
}
function _g($key) {
    return ['ch_github'=>'9jianxian','ch_email'=>'demo@example.org','ch_twitter'=>'example','ch_cc'=>'1'][$key] ?? '';
}
function doAction($name) { echo "<!--hook-$name-->"; }
function addAction($hook, $callback) { $GLOBALS['emHooks'][$hook][] = $callback; }
// Already loaded by EMLOG and potentially other plugins.
class Parsedown { const version = '1.7.4'; }
class ParsedownExtra extends Parsedown {}
addAction('article_content_echo', static function ($article, &$result) {
    $result['log_content'] .= '<!--plugin-preserved-->';
});
require View::getView('plugins');
class Output {
    public static function ok($data) { exit(json_encode(['code'=>0, 'data'=>$data])); }
}
class Cache {
    public static function getInstance() { return new self; }
    public function readCache($name) {
        return [
            'user'=>[1=>['name'=>'Chirpy', 'des_orig'=>'一本关于技术与生活的笔记。']],
            'tags'=>array_map(static function ($v) { return ['tagname'=>$v, 'usenum'=>2]; },
                ['写作','EMLOG','JavaScript','PHP','Markdown','设计','工具','Git','开源','MySQL']),
            'sort'=>[
                1=>['pid'=>0,'sortname'=>'技术笔记','lognum'=>2,'children'=>[2]],
                2=>['pid'=>1,'sortname'=>'开发','lognum'=>2,'children'=>[]],
                3=>['pid'=>0,'sortname'=>'随笔','lognum'=>1,'children'=>[]]
            ],
            'newlog'=>$GLOBALS['logs']
        ][$name] ?? [];
    }
}
class Tag_Model {
    public function getNamesFromIds($ids) { return [1=>'写作',2=>'Markdown']; }
    public function getTagsCount() { return 2; }
    public function getTags(...$params) { return [['tagname'=>'写作','gid'=>'1,2'], ['tagname'=>'Markdown','gid'=>'1']]; }
}
class Log_Model {
    public function getLogsForHome(...$params) { return array_slice($GLOBALS['logs'],1,3); }
}
class Database {
    public static function getInstance() { return new self; }
    public function query($statement) { return $GLOBALS['logs']; }
    public function fetch_array(&$rows) { return array_shift($rows); }
}

$logs = [];
foreach ([
    ['开始使用 Chirpy', '从第一篇文章开始，设置站点资料，整理分类与标签。这里记录了我搭建个人博客的过程。'],
    ['用 Markdown 写一篇技术笔记', '一段代码、一张表格和几行公式，就能把一个想法讲清楚。本文整理了常用的 Markdown 写法与示例。'],
    ['从一个简单的 Git 工作流说起', '把平时用到的 Git 命令串起来，从创建分支、查看变更到合并代码。'],
    ['为长文章设计清晰的目录', '标题层级决定了读者怎么找到自己感兴趣的段落。看看同一篇文章在桌面和手机上的阅读体验。'],
    ['周末，整理旧照片', '按拍摄日期重新整理照片，也给每段旅程留下一点文字。']
] as $i => $pair) {
    $id = $i + 1;
    $logs[] = ['gid'=>$id,'title'=>$pair[0],'log_title'=>$pair[0],'log_description'=>'legacy-summary',
        'excerpt'=>$pair[1],'content'=>'unused-body','password'=>'',
        'log_url'=>Url::log($id),'sortid'=>[2,1,2,1,3][$i],'top'=>$i ? 'n':'y','tags'=>'1,2',
        'date'=>strtotime('2026-02-18 10:00:00') - 86400 * $i * 23];
}
if (isset($query['fixture'])) exit(json_encode($logs));
if (isset($query['cover'])) $logs[0]['log_cover'] = TEMPLATE_URL . 'assets/img/favicons/web-app-manifest-512x512.png';
if (isset($query['empty'])) $logs = [];
if (isset($query['private'])) {
    $logs[0]['password'] = 'secret';
    $logs[0]['excerpt'] = 'protected-excerpt';
    $logs[0]['content'] = 'protected-body';
}
if (isset($query['summaries']) || ($query['keyword'] ?? '') === 'summaries') {
    $logs[0]['excerpt'] = '==手写摘要==与**重点**、[链接](https://example.org/) &amp; ~~旧字~~ [player id=7]';
    $logs[1]['excerpt'] = "  \n";
    $logs[1]['content'] = "- [x] ==正文回退==\n- [ ] `[code]` 与 **任务**\n\n<style>style-noise</style>\n\n<script>script-noise</script>";
    $logs[2]['password'] = '0';
    $logs[2]['excerpt'] = 'protected-excerpt';
    $logs[2]['content'] = 'protected-body';
    $logs[3]['excerpt'] = '0';
    $logs[4]['excerpt'] = '';
    $logs[4]['content'] = '**' . str_repeat('汉', 210) . '**';
}
if (isset($query['sources'])) {
    $logs[0]['excerpt_raw'] = '==原始摘要==';
    $logs[1]['excerpt_raw'] = '';
    $logs[1]['content_raw'] = '==原始正文==';
    unset($logs[2]['excerpt'], $logs[2]['content']);
}
$lognum = 47;
$page = (int)($query['page'] ?? 1);
$total_pages = 10;
$pageurl = BLOG_URL . '?page=';
if (isset($query['keyword'])) {
    $keyword = $query['keyword'];
    if ($keyword === 'none') $logs = [];
    if ($keyword === 'escape') {
        $logs[0]['log_title'] = '&lt;img src=x onerror=alert(1)&gt;';
        $logs[0]['excerpt'] = '`<img src=x onerror=alert(1)>`';
    }
}
if (isset($query['sort'])) $sortName = '技术笔记';
if (isset($query['tag'])) { $tag_detail = []; $tag = $query['tag']; }
if (isset($query['missing'])) { require View::getView('404'); exit; }
if (isset($query['uc'])) { $routerPath = $query['uc']; require View::getView('user'); exit; }
if (isset($query['pw'])) { $logid = 8; require View::getView('pw'); exit; }
require View::getView('header');
if (!isset($query['post'])) { require View::getView('log_list'); exit; }
$logid = $query['post'];
$log_title = '用 Markdown 写一篇技术笔记';
$author = 1;
$sortid = 2;
$tags = '1,2';
$date = $logs[1]['date'];
$views = 18;
$excerpt_raw = '代码、表格与公式的排版示例。';
$content_raw = <<<'MD'
## 准备工作

在编辑器中选择 `Markdown`，先写下文章的标题与摘要。

> [!TIP]
> 用简短的小标题组织内容，目录会自动更新。

## 代码示例

```js
const message = 'Hello, Chirpy!';
console.log(message);
```

### 整理数据

| 项目 | 说明 |
| --- | --- |
| 标题 | 描述主要内容 |

## 准备工作
MD;
if (isset($query['rich'])) {
    $content_raw .= <<<'MD'


$$x^2 + y^2 = z^2$$

```mermaid
graph LR; A-->B
```
MD;
    $content_raw .= "\n\n![Test](" . TEMPLATE_URL . "assets/img/favicons/web-app-manifest-192x192.png)";
}
if (isset($query['plain'])) $content_raw = '简单的一段话。';
if (isset($query['tasks'])) $content_raw = <<<'MD'
#### 4.5 任务列表

- [x] 已完成任务
- [x] 另一个已完成任务
- [ ] 未完成任务
- [ ] 另一个未完成任务
- [ ] ~~已取消任务~~（带删除线）

##### 混合列表

- [X] **加粗**
  - [ ] `code`
  - 普通
- 普通任务
- [x] [链接](https://example.org/)

##### 空行

- [ ] 第一行

- [x] 第二行

  追加段落

##### 普通列表

- `[x]` 示例
- [x]无分隔符
- 中间的 [ ] 标记
- <input type="checkbox"> 可编辑
- \[x] 转义
- [x](https://example.org/)

```
- [x] 保留代码示例
```

1. [ ] 待完成
2. [x] 已完成
MD;
if (isset($query['extended'])) $content_raw = <<<'MD'
<div class="plain">

**普通段落**

</div>

<div markdown="1">

**容器内段落**

</div>

==标记== 与脚注[^1]

[^1]: 脚注内容
MD;
$neighborLog = ['nextLog'=>$logs[0],'prevLog'=>$logs[2]];
$allow_remark = 'y';
$logData = compact('logid','content_raw','excerpt_raw') + ['log_content'=>'legacy-render', 'excerpt'=>'legacy-excerpt'];
foreach ($emHooks['article_content_echo'] as $callback) $callback($logData, $logData);
$log_content = $logData['log_content'];
$excerpt = $logData['excerpt'];
$comments = ['commentStacks'=>[1],'comments'=>[1=>['poster'=>'访客','date'=>'刚刚','content'=>'谢谢分享。','children'=>[]]]];
require View::getView($logid == 9 ? 'page' : 'echo_log');
