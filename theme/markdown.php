<?php
namespace Chirpy\Markdown;

if (!defined('EMLOG_ROOT')) { exit('error!'); }

require_once \View::getView('lib/markdown/Parsedown');
require_once \View::getView('lib/markdown/ParsedownExtra');
require_once \View::getView('lib/markdown/ParsedownExtended');

final class Renderer extends ParsedownExtended
{
    public function __construct()
    {
        parent::__construct();
        $this->setBreaksEnabled(true);
        // Keep Parsedown's quote and list structure. Map only explicit markers.
        $this->config()->set([
            'alerts' => false, 'diagrams' => false, 'toc' => false,
            'headings.auto_anchors' => false, 'lists.tasks' => false, 'math' => true,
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
        $types = ['TIP'=>'tip', 'NOTE'=>'info', 'IMPORTANT'=>'info', 'WARNING'=>'warning', 'CAUTION'=>'danger'];
        $block['element']['attributes']['class'] = 'prompt-' . $types[strtoupper($m[1])];
        $text = substr($first, strlen($m[0]));
        $block['element']['handler']['argument'] = $text === '' ? [] : [$text];
        return $block;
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

    // Extended waits for a second line even if both delimiters are on the first.
    protected function blockMathNotation($line)
    {
        $block = parent::blockMathNotation($line);
        if ($block && strpos($line['text'], $block['end'], strlen($block['start'])) !== false) {
            $block['complete'] = true;
            $block['element']['text'] = $line['text'];
        }
        return $block;
    }
}
