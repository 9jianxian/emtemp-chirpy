<?php
/*@support tpl_options*/
if (!defined('EMLOG_ROOT')) { exit('error!'); }

// Keep storage keys stable. The native form, local defaults and reset UI share this schema.
$options = ['TplOptionsNavi'=>['type'=>'radio','name'=>'Chirpy','values'=>[
    'ch-profile'=>'基础设置',
    'ch-nav'=>'导航与边栏',
    'ch-article'=>'文章与评论',
    'ch-read'=>'阅读体验',
    'ch-media'=>'图片与媒体',
    'ch-social'=>'社交与分享',
    'ch-cdn'=>'CDN 与资源',
    'ch-speed'=>'性能优化',
    'ch-scale'=>'缓存与归档',
    'ch-security'=>'安全与隐私',
    'ch-pwa'=>'PWA 应用',
    'ch-footer'=>'页脚',
]]];
$add = static function ($key, $name, $type, $default, $description='', $extra=[]) use (&$options, &$group) {
    if ($type==='checkon') $extra['values']=[1=>''];
    $options['ch_'.$key]=compact('type','name','default','description') + ['labels'=>'ch-'.$group] + $extra;
};

$group='profile';
$add('title', '侧栏站点名', 'text', '', '留空使用 EMLOG 站点名称。');
$add('subtitle', '侧栏副标题', 'text', '', '留空使用 EMLOG 站点描述。');
$add('avatar', '侧栏头像', 'image', '');
$add('favicon', '网站图标', 'image', '', '可填写本站路径或完整 HTTPS 图片地址，留空保持原版。');
$add('touch_icon', 'Apple Touch Icon', 'image', '', '可填写本站路径或完整 HTTPS 图片地址，留空保持原版。');
$add('about', '关于页面', 'radio', '0', '默认使用下方简介。绑定页面删除或隐藏后恢复简介。', ['values'=>['0'=>'不绑定，使用简介']]);
$add('intro', '关于页简介', 'text', '', '未绑定页面时优先显示这段纯文本，留空沿用站长简介或站点副标题。', ['multi'=>true]);

$group='nav';
$add('navigation', '左侧导航', 'radio', '0', '开启后使用「外观 → 导航」中的菜单、分类子项和自定义子菜单。没有有效菜单时恢复原版导航。', ['values'=>['0'=>'Chirpy 默认','1'=>'EMLOG 导航']]);
$add('icons', '导航图标', 'text', '', '仅用于 EMLOG 导航。每行填写 菜单名|图标，例如 笔记|fas fa-book。留空自动匹配。', ['multi'=>true]);
$add('sidebar', '右侧边栏', 'radio', '0', '开启后在「外观 → 边栏」中排列内置组件和插件注册的组件。直接输出到边栏的插件请在插件中设置。手机和平板可从顶部打开边栏。', ['values'=>['0'=>'Chirpy 默认','1'=>'EMLOG 边栏组件']]);

$group='article';
$add('updates', '记录文章编辑时间', 'checkon', '0', '开启后记录后台修改已发布文章的时间，用于文章页与 Chirpy 最近更新。旧文无记录时使用发布日期。');
$add('views', '显示浏览量', 'checkon', '0');
$add('default_cover', '缺省文章封面', 'image', '', '可填写本站路径或完整 HTTPS 图片地址，留空保持原版。');
$add('first_image', '缺少封面时使用正文首图', 'checkon', '0', '仅用于未加密文章。可单独填写 chirpy_cover_dark、chirpy_cover_lqip 和 chirpy_cover_focus（如 30% 50%）。');
$add('share_image', '分享预览图', 'image', '', '可填写本站路径或完整 HTTPS 图片地址，留空保持原版。');
$add('fold_comments', '独立页面折叠评论', 'checkon', '0');
$add('cc', '文章版权声明', 'radio', '0', '适用于全站文章。请只选择有权授予的许可。', ['values'=>['0'=>'不声明','1'=>'CC BY 4.0','custom'=>'自定义']]);
$add('notice', '文末声明', 'text', '', '支持多行纯文本，留空不显示。', ['multi'=>true]);
$add('notice_url', '声明链接', 'text', '', '可选。填写 HTTPS 地址后，声明文字会链接到此处。');
$add('notice_footer', '页脚版权短句', 'text', '', '可选。仅在页脚显示，留空不附加短句。');

$group='read';
$add('toc_depth', '目录层级', 'radio', '4', '单篇文章自定义字段 chirpy_toc 可填 2 至 6 或 off。', ['values'=>['2'=>'仅 H2','3'=>'H2–H3','4'=>'Chirpy 默认 H2–H4','5'=>'H2–H5','6'=>'H2–H6','off'=>'关闭']]);
$add('progress', '正文阅读进度条', 'checkon', '0');
$add('resume', '记住阅读位置', 'checkon', '0', '仅保存在当前浏览器。打开带锚点的链接时优先定位锚点。加密文章不记录。');
$add('github_alerts', 'GitHub 风格提示块', 'checkon', '0', '文章和独立页面中的 NOTE、TIP、IMPORTANT、WARNING、CAUTION 使用彩色左边线、图标和英文标题。关闭后恢复 Chirpy 原版样式。');

$group='media';
$add('viewer', '图片查看器', 'radio', 'enhanced', '增强模式支持滚轮、双指缩放、拖动和切图。关闭后保留原图链接。', ['values'=>['enhanced'=>'增强查看器','legacy'=>'原版 GLightbox','off'=>'关闭']]);
$add('viewer_caption', '显示图片说明', 'checkon', '1', '增强查看器中优先显示图注，没有图注时使用替代文字。');
$add('viewer_download', '允许下载原图或图表', 'checkon', '0', '仅在公开页面的增强查看器提供本站原图和 Mermaid SVG 下载入口。');
$add('viewer_max', '最大放大倍数', 'radio', '8', '相对适应窗口的大小。图片和图表共用。', ['values'=>['4'=>'4 倍','8'=>'8 倍','12'=>'12 倍','16'=>'16 倍']]);
$add('image_retry', '显示图片重试按钮', 'checkon', '1', '仅在图片加载失败后显示，点击才重新请求。');
$add('image_size', '自动读取本地附件尺寸', 'checkon', '0', '为正文 Markdown 和 HTML 图片批量匹配已登记的本站尺寸，保留作者属性。');
$add('image_ratio', '未知尺寸图片占位', 'radio', '0', '仅在正文图片没有宽高时预留空间。加载或失败后恢复原比例。', ['values'=>['0'=>'关闭','1'=>'横图 16∶9','2'=>'横图 4∶3','3'=>'正方形','4'=>'竖图 3∶4']]);
$add('steady', '稳定长文章阅读位置', 'checkon', '0', '图片或图表改变高度时尽量保持当前段落。仅在本页内存生效，独立于记住阅读位置。');
$add('card_thumbs', '列表封面使用已有缩略图', 'checkon', '0', '仅对能核对尺寸的本地附件提供多分辨率候选。文章详情和灯箱保留原图。');
$add('header_thumbs', '文章头图按需选图', 'checkon', '0');
$add('responsive', '正文响应式图片', 'checkon', '0', '按屏幕尺寸和像素密度选取已有附件缩略图或原图，优先于低清预览。');
$add('image_preview', '正文图片低清预览', 'checkon', '0', '接近正文图片时，使用 EMLOG 已有缩略图过渡。没有缩略图时沿用原版占位。 有合适的响应式图片时优先使用响应式图片。');
$add('lazy_diagrams', '接近图表时加载 Mermaid', 'checkon', '0', '图表接近屏幕时再加载和绘制。适合长文章。');
$add('click_diagrams', '点击后加载图表', 'checkon', '0');
$add('diagram_zoom', 'Mermaid 图表放大', 'checkon', '0', '独立于图片查看器。使用滚轮、捏合、拖动或键盘查看已渲染的矢量图表。');
$add('lazy_math', '接近公式时加载 MathJax', 'checkon', '0', '按需排版公式。使用跨段编号、宏或交叉引用的文章建议保持关闭。');
$add('click_math', '点击后加载公式', 'checkon', '0');
$add('playback', '音视频倍速选择', 'checkon', '0', '在正文及独立页面的原生音视频控件下方提供倍速选择。仅调整当前播放器，不自动播放。');

$group='social';
$add('rss', 'RSS 入口', 'checkon', '1');
$add('github', 'GitHub 用户名', 'text', '', '只填写用户名，无需 @ 或完整网址。');
$add('twitter', 'X 用户名', 'text', '', '只填写用户名，无需 @ 或完整网址。');
$add('email', '公开联系邮箱', 'text', '');
$add('wechat', '侧栏微信二维码', 'image', '');
$add('gitee', 'Gitee 完整网址', 'text', '');
$add('gitlab', 'GitLab 完整网址', 'text', '');
$add('bilibili', '哔哩哔哩 完整网址', 'text', '');
$add('zhihu', '知乎 完整网址', 'text', '');
$add('weibo', '微博 完整网址', 'text', '');
$add('telegram', 'Telegram 完整网址', 'text', '');
$add('discord', 'Discord 完整网址', 'text', '');
$add('links', '自定义社交链接', 'text', '', '每行填写 名称|完整网址|图标，例如 作品集|https://example.org|fas fa-camera。图标可省略。', ['multi'=>true]);
$add('share_twitter', '文末分享 · X', 'checkon', '1');
$add('share_facebook', '文末分享 · Facebook', 'checkon', '1');
$add('share_telegram', '文末分享 · Telegram', 'checkon', '1');
$add('share_wechat', '文末分享 · 微信二维码', 'checkon', '0');
$add('share_weibo', '文末分享 · 微博', 'checkon', '0');
$add('share_qq', '文末分享 · QQ', 'checkon', '0');
$add('share_qzone', '文末分享 · QQ 空间', 'checkon', '0');
$add('share_native', '文末分享 · 系统分享（支持时显示）', 'checkon', '0');

$group='cdn';
$add('assets', '公共资源', 'radio', 'cdn', '公共 CDN 默认使用 jsDelivr。访客会连接第三方，失败时回本站。登录、预览和密码内容仅使用本站。', ['values'=>['cdn'=>'自动（兼容旧配置）','public'=>'公共 CDN','hosted'=>'完整静态托管','local'=>'仅本站']]);
$add('mirror', '公共 CDN 地址', 'text', '', '留空跟随默认 jsDelivr。可填 HTTPS 目录，需与 assets/lib/ 结构及文件内容一致。{commit} 自动替换为锁定版本。');
$add('static_host', '完整静态资源 CDN', 'text', '', '填写完整静态包中 release.json 所在的 HTTPS 目录。与上传图片的路径无关。');
$add('cdn_memory', '记住 CDN 故障', 'checkon', '0', '同一标签页连续两次访问故障后，五分钟内优先使用本站文件。原版字体加载停滞三秒时尝试本站回退。');
$add('font_mode', '字体与图标', 'radio', 'original', '智能模式从本站加载常用字符与图标，其他字符保留完整字体回退。极简模式会改变文字外观。', ['values'=>['original'=>'原版','smart'=>'智能精简','minimal'=>'系统字体与精简图标']]);

$group='speed';
$add('perf_panel', '显示性能优化入口', 'checkon', '0', '保存后管理员可在「数据 → Chirpy 性能优化」预览、导入导出、应用或恢复六种方案。资源来源需单独选择。');
$add('low_cpu', '低性能设备优化', 'checkon', '0', '降低阅读进度刷新频率，分批处理远处代码块，保留复制和锚点访问。');

$group='scale';
$add('cache_panel', '显示缓存管理入口', 'checkon', '0', '开启后由管理员在后台数据菜单进入 Chirpy 缓存，查看状态、按类型清理或预热。');
$add('tag_cache', '全站标签缓存', 'checkon', '0', '缓存公开标签的名称和计数。文章详情和实时搜索始终核对本页关联。');
$add('related_cache', '相关文章缓存', 'checkon', '0', '只缓存候选文章编号，显示前仍校验发布状态和密码。');
$add('related_slots', '推荐缓存容量', 'number', '256', '使用双槽存储，请输入 64 至 1024 的偶数，常用 64、256 或 1024。', ['min'=>64,'max'=>1024,'step'=>2,'unit'=>'篇']);
$add('cache_ttl', '缓存有效期', 'number', '30', '常用值为 5、30 和 120 分钟。', ['min'=>1,'max'=>1440,'unit'=>'分钟','step'=>1]);
$add('cache_epoch', '缓存版本号（高级）', 'text', '', '批量导入后可在缓存管理页刷新。修改版本号也会使全部主题缓存失效。');
$add('private_tags', '隐藏密码文章的标签和推荐', 'checkon', '0', '从主题标签计数、实时搜索标签和相关推荐中排除密码文章。原生归档、搜索标题和访问权限不变。');
$add('archive_mode', '归档显示方式', 'radio', 'all', '', ['values'=>['all'=>'完整时间线','year'=>'按年浏览','batch'=>'按年分批，每页 100 篇']]);
$add('tag_filter', '标签快速筛选', 'checkon', '0');

$group='security';
$add('safe_content', '投稿正文安全模式', 'checkon', '0', '所有作者的文章和页面原文均启用 Parsedown 安全模式，原始 HTML 显示为文字。可信插件后续输出仍由插件负责。');
$add('click_media', '外部媒体点击加载', 'checkon', '0', '常规正文外部图片、音视频、嵌入框点击确认后才加载。第三方脚本不在此范围内。');
$add('privacy', '外部资源隐私模式', 'checkon', '0', '强制主题资源使用本站，限制外部头像和封面，并启用正文外部媒体点击加载。保留原 CDN 配置。');
$add('csp', '前台内容安全策略', 'radio', '0', '先用观察模式在控制台检查插件。限制模式仅允许本站脚本，会切换为本站资源，可能阻止自定义脚本。', ['values'=>['0'=>'关闭','1'=>'仅观察','2'=>'限制执行']]);
$add('health', '站点健康检查', 'checkon', '0', '仅管理员可从后台数据菜单进入，手动检查文件和配置、管理本机 PWA，支持脱敏导出。');

$group='pwa';
$add('pwa', '安装为应用（PWA）', 'radio', '0', '使用 HTTPS。访客和已登录用户均可在公开前台页面安装。离线模式自动注册服务，断网时提供重试页。只缓存指定主题样式和脚本，不保存登录数据、后台页面或正文。已有其他 PWA 时请选仅安装。', ['values'=>['0'=>'关闭','1'=>'仅安装','offline'=>'安装与离线提示']]);
$add('pwa_short', '应用短名称', 'text', '', '用于手机主屏幕，最多显示 12 个字符。留空使用侧栏站点名或 EMLOG 站点名称。');
$add('pwa_name', '应用名称', 'text', '', '留空沿用侧栏站点名或 EMLOG 站点名称。');
$add('pwa_desc', '应用简介', 'text', '', '纯文本，最多 200 个字符。', ['multi'=>true]);
$add('pwa_icon_192', '应用图标 192 × 192', 'image', '', '选择本站上传目录中的同尺寸 PNG。不可验证时使用原版图标。');
$add('pwa_icon_512', '应用图标 512 × 512', 'image', '', '选择本站上传目录中的同尺寸 PNG。不可验证时使用原版图标。');
$add('pwa_theme', '应用主题色', 'text', '', '六位十六进制色值，如 #2a1e6b。留空沿用原版。');
$add('pwa_bg', '启动背景色', 'text', '', '六位十六进制色值，如 #ffffff。留空沿用原版。');
$add('pwa_follow', '窗口颜色跟随明暗模式', 'checkon', '0', '仅对支持主题色的浏览器窗口生效。');
$add('pwa_ios', 'iOS 主屏幕安装提示', 'checkon', '0', '在支持的 iPhone 或 iPad 上提供页脚说明。');

$group='footer';
$add('owner', '页脚署名', 'text', '');
$add('since', '版权起始年份', 'number', '', '留空只显示当年。', ['min'=>1000,'max'=>(int)date('Y'),'step'=>1,'placeholder'=>'例如 2021']);
$add('police', '公安联网备案号', 'text', '', '填写完整备案号。ICP备案及自定义页脚继续读取站点设置。');
$add('footnote', '附加页脚文字', 'text', '', '', ['multi'=>true]);

unset($add, $group);
// tpl_options' page type silently selects the first page. Keep an explicit 0 instead.
// Populate choices only for the administrator's native form, never for public requests.
if (defined('ROLE') && ROLE==='admin' && basename($_SERVER['SCRIPT_NAME'] ?? '')==='plugin.php'
    && Input::getStrVar('plugin')==='tpl_options') {
    $chDb = Database::getInstance();
    $chPages = $chDb->query("SELECT gid,title FROM ".DB_PREFIX."blog WHERE type='page' AND hide='n' ORDER BY gid");
    while ($chPage=$chDb->fetch_array($chPages)) {
        $options['ch_about']['values'][(int)$chPage['gid']] = htmlspecialchars($chPage['title'], ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
    unset($chPage, $chPages, $chDb);
}
