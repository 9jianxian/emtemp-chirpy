<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

// Only read small PNGs under a known EMLOG upload path. No URL operations.
function ch_app_icon($size)
{
    if (!in_array($size,[192,512],true) || !function_exists('getimagesize')) return '';
    $src=trim((string)_g('ch_pwa_icon_'.$size));
    if ($src==='' || !defined('TEMPLATE_PATH')) return '';
    $base=parse_url(BLOG_URL,PHP_URL_PATH) ?: '/';
    if (strpos($src,BLOG_URL)===0) $src=substr($src,strlen(BLOG_URL));
    if (strpos($src,$base)===0) $src=substr($src,strlen($base));
    if (!preg_match('~^content/uploadfile/[0-9]{6}/[a-z0-9_-]+\.png$~iD',$src)) return '';
    $file=str_replace('\\','/',EMLOG_ROOT).'/'.$src;
    if (str_replace('\\','/',(string)realpath($file))!==$file || !is_file($file) || @filesize($file)>2097152) return '';
    $info=@getimagesize($file);
    return $info && $info[0]===$size && $info[1]===$size && $info[2]===IMAGETYPE_PNG ? $base.$src : '';
}
