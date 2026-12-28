<?php
namespace Chirpy\Markdown;

if (!defined('EMLOG_ROOT')) { exit('error!'); }

require_once \View::getView('lib/markdown/Parsedown');
require_once \View::getView('lib/markdown/ParsedownExtra');
require_once \View::getView('lib/markdown/ParsedownExtended');

final class Renderer extends ParsedownExtended
{
    private $githubAlerts;

    public function __construct($githubAlerts = false)
    {
        parent::__construct();
        $this->githubAlerts = $githubAlerts;
        $this->setBreaksEnabled(true);
        // Keep Parsedown's quote and list structure. Map only explicit markers.
        $this->config()->set([
            'alerts' => false, 'diagrams' => false, 'toc' => false,
            'headings.auto_anchors' => false, 'lists.tasks' => false, 'math' => true,
            'math.inline.delimiters' => [['left'=>'$', 'right'=>'$'], ['left'=>'\\(', 'right'=>'\\)']],
            'math.block.delimiters' => [['left'=>'$$', 'right'=>'$$'], ['left'=>'\\[', 'right'=>'\\]']],
        ]);
    }

    private $attachments;
    private $imageIndex;

    // Only the article renderer collects images. Summaries never query attachments.
    public function article($source, $sizes, $previews, $responsive=false)
    {
        $native = $sizes && stripos($source, '<img') !== false;
        if ((!$sizes && !$previews && !$responsive) || (!$native && strpos($source, '![') === false)) return $this->text($source);
        require_once \View::getView('attachments');
        $this->attachments = new Attachments($sizes, $previews, $responsive);
        $this->imageIndex = $responsive ? 0 : null;
        try {
            $html=$this->text($source);
            if ($native) {
                require_once \View::getView('content');
                $html=\ch_tags($html,'img',function ($tag) {
                    $attrs=\ch_attributes($tag);
                    if (empty($attrs['src']) || isset($attrs['style']) || isset($attrs['data-ch-attachment'])) return $tag;
                    $this->attachments->collect($attrs);
                    if (!isset($attrs['data-ch-attachment'])) return $tag;
                    return '<img data-ch-attachment="'.$attrs['data-ch-attachment'].'"'.substr($tag,4);
                });
            }
            return $this->attachments->apply($html);
        } finally {
            $this->attachments = null;
            $this->imageIndex = null;
        }
    }

    // Native lazy loading must be present before the HTML preload scanner runs.
    protected function inlineImage($Excerpt)
    {
        $image = parent::inlineImage($Excerpt);
        if (isset($image['element']['attributes']['src'])) {
            $image['element']['attributes'] += ['loading'=>'lazy', 'decoding'=>'async'];
            if ($this->imageIndex!==null && ++$this->imageIndex>4) $image['element']['attributes']+=['fetchpriority'=>'low'];
            if ($this->attachments) $this->attachments->collect($image['element']['attributes']);
        }
        return $image;
    }

    protected function blockQuote($line)
    {
        $block = parent::blockQuote($line);
        $first = $block['element']['handler']['argument'][0] ?? '';
        if (!preg_match('/^\[!(TIP|NOTE|IMPORTANT|WARNING|CAUTION)\](?:[ \t]+|$)/i', $first, $m)) {
            return $block;
        }
        $type = strtolower($m[1]);
        $text = substr($first, strlen($m[0]));
        $lines = $text === '' ? [] : [$text];
        $element = &$block['element'];
        if ($this->githubAlerts) {
            $element['name'] = 'div';
            $element['attributes']['class'] = 'markdown-alert markdown-alert-' . $type;
            $element['handler']['function'] = 'githubAlertElements';
            // Parsedown appends subsequent quote lines to this argument.
            array_unshift($lines, $type);
        } else {
            $types = ['tip'=>'tip', 'note'=>'info', 'important'=>'info', 'warning'=>'warning', 'caution'=>'danger'];
            $element['attributes']['class'] = 'prompt-' . $types[$type];
        }
        $element['handler']['argument'] = $lines;
        return $block;
    }

    protected function githubAlertElements(array $lines)
    {
        $type = array_shift($lines);
        // Fixed geometry only. The body still goes through the normal safe-mode parser.
        static $icons = [
            'note' => 'M8 1.25a6.75 6.75 0 1 0 0 13.5 6.75 6.75 0 1 0 0-13.5ZM8 4.7v.1M7.25 7.3H8v4h.8',
            'tip' => 'M6 10.8c0-2-2.45-2.55-2.45-5.15a4.45 4.45 0 1 1 8.9 0c0 2.6-2.45 3.15-2.45 5.15H6ZM6.5 13h3M7.5 15h1',
            'important' => 'M2.5 1.5h11A1.5 1.5 0 0 1 15 3v7a1.5 1.5 0 0 1-1.5 1.5H8L4.5 15v-3.5h-2A1.5 1.5 0 0 1 1 10V3a1.5 1.5 0 0 1 1.5-1.5ZM8 4v2.6M8 9v.05',
            'warning' => 'M7.08 2.1a1.05 1.05 0 0 1 1.84 0l6 10.9a1 1 0 0 1-.92 1.5H2A1 1 0 0 1 1.08 13ZM8 6v3M8 11.6v.05',
            'caution' => 'M5 1h6l4 4v6l-4 4H5l-4-4V5ZM8 4.4v4M8 11.3v.05',
        ];
        $title = [
            'name'=>'p', 'attributes'=>['class'=>'markdown-alert-title'],
            'elements'=>[
                ['name'=>'svg', 'autobreak'=>false,
                    'attributes'=>['viewBox'=>'0 0 16 16','width'=>16,'height'=>16,'aria-hidden'=>'true',
                        'fill'=>'none','stroke'=>'currentColor','stroke-width'=>'1.4','stroke-linecap'=>'round','stroke-linejoin'=>'round'],
                    'element'=>['name'=>'path','attributes'=>['d'=>$icons[$type]]]],
                ['text'=>ucfirst($type), 'autobreak'=>false],
            ],
        ];
        return array_merge([$title], $this->linesElements($lines));
    }

    protected function blockListComplete(array $block)
    {
        $block = parent::blockListComplete($block);
        foreach ($block['element']['elements'] as &$item) {
            $first = $item['handler']['argument'][0] ?? '';
            if (!preg_match('/^\[[ xX]\](?=[ \t]|$)/', $first)) continue;
            $block['element']['attributes']['class'] = 'task-list';
            $item['attributes']['class'] = 'task-list-item';
            $item['handler']['function'] = 'taskItem';
        }
        return $block;
    }

    // Keep Parsedown's paragraph, nested lists and inline parsing intact.
    protected function taskItem($lines)
    {
        $parts = parent::li($lines);
        $inline = $parts[0]['handler'] ?? null;
        if (($inline['function'] ?? '') !== 'lineElements') return $parts;

        $done = $lines[0][1] !== ' ';
        // Chirpy's icon already supplies the gap. Consume only the marker separator.
        $inline['argument'] = ltrim(substr($inline['argument'], 3), " \t");
        unset($parts[0]['handler']);
        $parts[0]['elements'] = [
            [
                'name' => 'i', 'text' => '', 'autobreak' => false,
                'attributes' => [
                    'class' => $done ? 'fas fa-check-circle fa-fw checked' : 'far fa-circle fa-fw',
                    'role' => 'img', 'aria-label' => $done ? '已完成' : '未完成',
                ],
            ],
            ['handler' => $inline],
        ];
        return $parts;
    }

    // Preserve the old theme's HTML block fix. Only explicit markdown="1"
    // containers should consume blank lines and be rewritten by DOMDocument.
    protected function blockMarkup($line)
    {
        // Extra only recognizes opening tags, including after an interrupted block.
        if (strpos($line['text'], '</') === 0) {
            $closing = Parsedown::blockMarkup($line);
            if ($closing) $closing['closed'] = true;
            return $closing;
        }
        $block = parent::blockMarkup($line);
        if ($block && preg_match('/^[^>]*\smarkdown\s*=\s*["\x27]?1["\x27]?(?=\s|>)/i', $line['text'])) {
            $block['markdown'] = true;
        }
        return $block;
    }

    protected function blockMarkupContinue($line, array $block)
    {
        if (isset($block['interrupted']) && empty($block['markdown'])) return null;
        return parent::blockMarkupContinue($line, $block);
    }

    protected function blockMarkupComplete($block)
    {
        return empty($block['markdown']) ? $block : parent::blockMarkupComplete($block);
    }

    protected function inlineMathNotation($excerpt)
    {
        // Don't require whitespace after Chinese punctuation. Let Parsedown
        // protect the whole expression from emphasis without rewriting TeX.
        $excerpt['before'] = '';
        return parent::inlineMathNotation($excerpt);
    }

    // Extended waits for a second line even if both delimiters are on the first.
    protected function blockMathNotation($line)
    {
        // Preserve escaped Markdown such as \[!TIP] and \[x].
        if (substr($line['text'], 0, 2) === '\\[' && trim($line['text']) !== '\\['
            && strpos($line['text'], '\\]') === false) return null;
        $block = parent::blockMathNotation($line);
        if ($block && strpos($line['text'], $block['end'], strlen($block['start'])) !== false) {
            $block['complete'] = true;
            $block['element']['text'] = $line['text'];
        }
        return $block;
    }
}
