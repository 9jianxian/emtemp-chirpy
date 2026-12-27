<?php
namespace Chirpy\Markdown;

if (!defined('EMLOG_ROOT')) { exit('error!'); }

// Resolve only EMLOG's local upload URLs. No filesystem probes or HTTP requests.
final class Attachments
{
    private $sizes;
    private $previews;
    private $prefix;
    private $paths = [];
    private $markers = [];

    public function __construct($sizes, $previews)
    {
        $this->sizes = $sizes;
        $this->previews = $previews;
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
        $attrs['data-ch-attachment'] = $this->markers[$file];
    }

    public function apply($html)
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
                if ($this->previews && $file !== $path) {
                    $url = htmlspecialchars(BLOG_URL . substr($path, 3), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
                    $attrs .= ' data-ch-thumb="'.$url.'" data-ch-ratio="'.$w.'/'.$h.'"';
                }
                $lookup[$file] = $attrs;
            }
        }
        $replace = [];
        foreach ($this->markers as $file=>$key) {
            $replace[' data-ch-attachment="'.$key.'"'] = $lookup[$file] ?? '';
        }
        return strtr($html, $replace);
    }
}
