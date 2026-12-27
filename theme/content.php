<?php
if (!defined('EMLOG_ROOT')) { exit('error!'); }

// Inspect individual start tags without serializing the entire document. Code,
// scripts and comments are opaque. This adapter is not an HTML sanitizer.
function ch_tags($html, $names, $visit, $groups = '')
{
    $attrs = '(?:"[^"]*"|\'[^\']*\'|[^\'">]++)*';
    $pattern = '~<!--.*?-->|<(pre|code|script|style|textarea|template)\b'.$attrs.'>.*?</\1\s*>';
    if ($groups !== '') $pattern .= '|<('.$groups.')\b'.$attrs.'>.*?</\2\s*>';
    $pattern .= '|<(?:'.$names.')\b'.$attrs.'>~si';
    return preg_replace_callback($pattern, static function ($m) use ($visit) {
        if (!empty($m[1]) || substr($m[0],0,4)==='<!--') return $m[0];
        return $visit($m[0]);
    }, $html) ?? $html;
}

function ch_attributes($tag)
{
    $values=[];
    preg_match_all('~\s([:\w-]+)(?:\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+))?~', $tag,$matches,PREG_SET_ORDER);
    foreach ($matches as $a) {
        $key=strtolower($a[1]);
        $values[$key]=html_entity_decode(trim($a[2] ?? '', "\"'"), ENT_QUOTES | ENT_HTML5,'UTF-8');
    }
    return $values;
}

function ch_local_resource($raw)
{
    $url=trim($raw);
    if ($url==='' || preg_match('~[\x00-\x20\\\\]~',$url)) return false;
    if (substr($url,0,2)!=='//' && !preg_match('~^[a-z][a-z0-9+.-]*:~i',$url)) return true;
    $site=parse_url(BLOG_URL);
    if (empty($site['host'])) return false;
    $part=parse_url(substr($url,0,2)==='//' ? $site['scheme'].':'.$url : $url);
    return isset($part['host'],$part['scheme']) && !isset($part['user']) &&
        strtolower($part['scheme'])===strtolower($site['scheme']) &&
        strtolower($part['host'])===strtolower($site['host']) && ($part['port'] ?? null)===($site['port'] ?? null);
}

function ch_article_html($html, $ratio, $consent)
{
    if (strpos($html,'<')===false) return $html;
    if (preg_match('~<a\s~i',$html)) {
        $html=ch_tags($html,'a',static function ($tag) {
            $attrs=ch_attributes($tag);
            if (!isset($attrs['href'])) return $tag;
            $url=preg_replace('/[\x00-\x20]+/','',$attrs['href']);
            if (preg_match('~^(?:javascript|vbscript|data|file):~i',$url)) {
                return '<a>';
            }
            if (strtolower($attrs['target'] ?? '')!=='_blank') return $tag;
            $rel=preg_split('/\s+/',strtolower($attrs['rel'] ?? ''),-1,PREG_SPLIT_NO_EMPTY);
            $rel=array_diff($rel,['opener']);
            $rel=implode(' ',array_unique(array_merge($rel,['noopener','noreferrer'])));
            $tag=preg_replace('~("[^"]*"|\'[^\']*\')(*SKIP)(*F)|\srel\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>]+)~i','',$tag);
            return substr($tag,0,-1).' rel="'.ch_e($rel).'">';
        });
    }
    if (in_array($ratio,['1','2','3','4'],true)) {
        $html=ch_tags($html,'img',static function ($tag) use ($ratio) {
            $a=ch_attributes($tag);
            if (array_intersect_key($a,array_flip(['width','height','style','srcset','data-ch-ratio','data-ch-space','hidden'])) ||
                empty($a['src']) || !empty($a['class'])) return $tag;
            return '<img data-ch-space="'.$ratio.'"'.substr($tag,4);
        });
    }
    if (!$consent) return $html;
    return ch_tags($html,'img',static function ($block) {
        preg_match_all('~<(?:img|source|track|iframe|video|audio|picture)\b(?:"[^"]*"|\'[^\']*\'|[^\'">]++)*>~i',$block,$tags);
        foreach ($tags[0] as $tag) {
            $a=ch_attributes($tag);
            $local=true;
            foreach (explode(',', $a['srcset'] ?? '') as $candidate) {
                if (trim($candidate)!=='' && !ch_local_resource(preg_split('/\s+/',trim($candidate))[0])) $local=false;
            }
            if (!isset($a['srcdoc']) && $local &&
                (!isset($a['src']) || ch_local_resource($a['src'])) &&
                (!isset($a['poster']) || ch_local_resource($a['poster']))) continue;
            // Firefox can speculatively request a video poster even inside a
            // template. Do not expose fetch attributes before explicit consent.
            $block=preg_replace_callback('~<(?:img|source|track|iframe|video|audio)\b(?:"[^"]*"|\'[^\']*\'|[^\'">]++)*>~i',
                static function ($m) {
                    return preg_replace('~("[^"]*"|\'[^\']*\')(*SKIP)(*F)|(\s)(poster|srcset|src|srcdoc)(?=\s*=)~i',
                        '$2data-ch-wait-$3',$m[0]);
                },$block);
            return '<button type="button" class="post-tag ch-consent">点击加载外部媒体</button><template data-ch-media>'.$block.'</template>';
        }
        return $block;
    },'picture|iframe|video|audio');
}
