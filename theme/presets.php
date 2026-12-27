<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

// Keys and defaults are fixed here. This exact set also describes the 1.14 backup.
function ch_performance_plan()
{
    return [
        'font_mode'=>['字体与图标','精简字体减少总下载量。系统字体会改变字形和换行。',['original','smart','minimal']],
        'cdn_memory'=>['记住 CDN 故障','同一标签页连续失败后暂停五分钟。'],
        'card_thumbs'=>['列表缩略图','复用尺寸合适的本站缩略图。'],
        'responsive'=>['正文响应式图片','按显示宽度和像素密度选图，优先于低清预览。'],
        'image_size'=>['附件尺寸预留','按批读取图片尺寸，减轻布局跳动。'],
        'lazy_diagrams'=>['延迟加载图表','图表靠近视口时加载 Mermaid。'],
        'lazy_math'=>['延迟加载公式','复杂宏、编号或跨段公式可单独关闭。'],
        'low_cpu'=>['低性能设备优化','降低进度刷新频率，推迟远处代码着色。']
    ];
}

function ch_profiles($defaults)
{
    $origin=array_replace($defaults,array_fill_keys(['cdn_memory','card_thumbs','responsive','image_size',
        'lazy_diagrams','lazy_math'],'1'));
    $visitor=array_replace($origin,['font_mode'=>'smart','low_cpu'=>'1']);
    return [
        'original'=>['原版外观','原版字体和加载方式，保留现有资源来源。',$defaults],
        'origin'=>['低带宽源站','适合 1–3 Mbps 主机。保留原版字体，优先减少本站传输。',$origin],
        'visitor'=>['低带宽访客','精简字体、按需选图，适合手机和慢速网络。',$visitor],
        'cpu'=>['低性能主机','沿用原版字体，跳过可选附件查询和缩略图探测。推迟远处代码高亮。无需新建缓存。',array_replace($defaults,['cdn_memory'=>'1','low_cpu'=>'1','lazy_diagrams'=>'1','lazy_math'=>'1'])],
        'minimal'=>['极简省流','系统字体和延迟加载。手动加载图表与公式可在模板设置中单独开启。',array_replace($visitor,['font_mode'=>'minimal'])],
        'local'=>['本站优化','精简字体和延迟加载，关闭故障记忆。纯本地站点请在模板设置的公共资源中单独选择「仅本站」。',array_replace($visitor,['cdn_memory'=>'0'])]
    ];
}

function ch_valid_plan($items,$plan)
{
    if (!is_array($items) || count($items)!==count($plan)) return false;
    foreach ($plan as $key=>$row) {
        if (!in_array($items[$key] ?? null,$row[2] ?? ['0','1'],true)) return false;
    }
    return true;
}

function ch_plan_estimate($values)
{
    // Rounded cold-load samples, not a live reading or a prediction for user media.
    $local=ch_option('assets')==='local';
    if (!$local && ch_mirror(ch_option('static_host'))) return '完整镜像 · 以镜像命中和实际回退为准';
    $sample=['original'=>[81,583],'smart'=>[175,179],'minimal'=>[90,95]][$values['font_mode']];
    return '首页源站约 '.($local?$sample[1]:$sample[0]).' KB，访客合计约 '.$sample[1].' KB';
}
