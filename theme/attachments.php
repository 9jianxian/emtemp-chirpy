<?php
namespace Chirpy\Markdown;

if (!defined('EMLOG_ROOT')) { exit('error!'); }

// Only responsive mode reads local thumbnail headers. Never fetch a URL.
final class Attachments
{
    private $sizes;
    private $previews;
    private $prefix;
    private $paths = [];
    private $markers = [];
    private $responsive;
    private $originals = [];
    private $probes = 0;

    public function __construct($sizes, $previews, $responsive=false)
    {
        $this->sizes = $sizes;
        $this->previews = $previews;
        $this->responsive = $responsive;
        $this->prefix = bin2hex(random_bytes(8));
    }

    public function collect(&$attrs)
    {
        if (isset($attrs['width']) || isset($attrs['height']) || isset($attrs['srcset'])) return;
        $src = $attrs['src'];
        $base = BLOG_URL;
        if (strpos($src, $base) === 0) {
            $src = substr($src, strlen($base));
        } elseif (substr($src, 0, 1) === '/') {
            $path = parse_url($base, PHP_URL_PATH) ?: '/';
            if (strpos($src, $path) !== 0) return;
            $src = substr($src, strlen($path));
        }
        // Restrict both the relative directory and the SQL literal alphabet.
        $src = preg_split('/[?#]/', $src, 2)[0];
        if (strlen($src) > 235 || !preg_match('~^content/uploadfile/([0-9]{6}/)([a-zA-Z0-9_-]+\.(?:png|jpe?g|gif|webp|avif|bmp))$~iD', $src, $m)) return;
        if (stripos($m[2], 'thum-') === 0) return;
        $file = '../' . $src;
        $thumb = '../content/uploadfile/' . $m[1] . 'thum-' . $m[2];
        if (!isset($this->markers[$file])) {
            $this->paths[$file] = $this->paths[$thumb] = $file;
            $this->markers[$file] = $this->prefix . '-' . count($this->markers);
        }
        $marker=$this->markers[$file];
        if (!isset($attrs['sizes']) && !preg_match('~[\s,#]|[?](?!v=[\w.-]+$)~',$attrs['src'])) {
            $source=$attrs['src'];
        } else $source='';
        if (!isset($this->originals[$file][$source])) {
            $this->originals[$file][$source]=$marker.'-'.count($this->originals[$file] ?? []);
        }
        $attrs['data-ch-attachment']=$this->originals[$file][$source];
    }

    // The row containing thum-* stores the ORIGINAL width. Only advertise a
    // smaller candidate after checking the actual file and its aspect ratio.
    private function candidate($path,$w,$h,$card)
    {
        if (!$this->responsive || $this->probes>=32 || !function_exists('getimagesize')) return '';
        ++$this->probes;
        $abs=str_replace('\\','/',EMLOG_ROOT).'/'.substr($path,3);
        $real=realpath($abs);
        if (!$real || str_replace('\\','/',$real)!==$abs || !is_file($real)) return '';
        $info=@getimagesize($real);
        if (!$info || $info[0]<120 || $info[0]>=$w || $info[1]<1 ||
            abs(($info[0]*$h)/($info[1]*$w)-1)>.025) return '';
        $small=htmlspecialchars(BLOG_URL.substr($path,3),ENT_QUOTES | ENT_SUBSTITUTE,'UTF-8');
        $sizes=$card ? '(min-width: 1200px) 320px, (min-width: 768px) 36vw, calc(100vw - 32px)' :
            '(min-width: 992px) 760px, calc(100vw - 32px)';
        return ' data-ch-responsive="1" sizes="'.$sizes.'" srcset="'.$small.' '.$info[0].'w, {source} '.$w.'w"';
    }

    public function covers(&$posts,$cardSize=true)
    {
        $markers=[];
        foreach ($posts as $i=>$card) {
            if (!$card['image'] || !empty($card['protected'])) continue;
            if (strpos($card['image_attrs'],'data-ch-dark')!==false) {
                $posts[$i]['image_attrs'].=' data-ch-select';
                continue;
            }
            $attrs=['src'=>$card['image']];
            $this->collect($attrs);
            if (isset($attrs['data-ch-attachment'])) $markers[$i]=' data-ch-attachment="'.$attrs['data-ch-attachment'].'"';
        }
        if (!$markers) return;
        $values=explode("\n",$this->apply(implode("\n",$markers),$cardSize));
        foreach (array_keys($markers) as $index=>$id) $posts[$id]['image_attrs'].=$values[$index];
    }

    public function apply($html,$card=false)
    {
        if (!$this->paths) return $html;
        $db = \Database::getInstance();
        $lookup = [];
        foreach (array_chunk(array_keys($this->paths), 400) as $batch) {
            $query = $db->query('SELECT filepath,width,height FROM ' . DB_PREFIX .
                "attachment WHERE filepath IN ('" . implode("','", $batch) . "') ORDER BY aid DESC");
            while ($row = $db->fetch_array($query)) {
                $path = $row['filepath'];
                $file = $this->paths[$path] ?? null;
                if (!$file || isset($lookup[$file])) continue;
                $w = (int)$row['width'];
                $h = (int)$row['height'];
                if ($w < 1 || $h < 1 || max($w, $h) > 65535) continue;
                $attrs = $this->sizes ? ' width="'.$w.'" height="'.$h.'"' : '';
                $candidate=$file!==$path ? $this->candidate($path,$w,$h,$card) : '';
                if ($candidate==='' && $this->previews && $file !== $path) {
                    $url = htmlspecialchars(BLOG_URL . substr($path, 3), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
                    $attrs .= ' data-ch-thumb="'.$url.'" data-ch-ratio="'.$w.'/'.$h.'"';
                }
                $lookup[$file] = [$attrs,$candidate];
            }
        }
        $replace = [];
        foreach ($this->originals as $file=>$urls) {
            [$attrs,$candidate]=$lookup[$file] ?? ['',''];
            foreach ($urls as $src=>$key) {
                $extra=$src==='' ? '' : str_replace('{source}',htmlspecialchars($src,ENT_QUOTES | ENT_SUBSTITUTE,'UTF-8'),$candidate);
                $replace[' data-ch-attachment="'.$key.'"']=$attrs.$extra;
            }
        }
        return strtr($html, $replace);
    }
}
