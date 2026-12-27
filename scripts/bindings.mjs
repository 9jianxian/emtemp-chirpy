// Translate only the controls whose values are supplied by EMLOG at request time.
// LiquidJS still renders the static branches, includes, locale strings and markup.
export function once(text, pattern, replacement) {
  const matches = typeof pattern === 'string' ? text.split(pattern).length - 1 :
    [...text.matchAll(new RegExp(pattern, 'g'))].length;
  if (matches !== 1) throw Error('Expected one match for ' + pattern + ', found ' + matches);
  return text.replace(pattern, () => replacement);
}

export function bind(text, bindings) {
  const stack = [];
  const missing = new Set(Object.keys(bindings));
  const result = text.replace(/{%(-?)\s*([\s\S]*?)\s*(-?)%}/g, (tag, left, body, right) => {
    const key = body.trim().replace(/\s+/g, ' ');
    const op = key.split(' ')[0];
    if (op === 'if' || op === 'unless' || op === 'for') {
      const expr = bindings[key];
      const end = op === 'for' ? 'endforeach' : 'endif';
      stack.push({ expr, end });
      if (!expr) return tag;
      missing.delete(key);
      return op === 'for' ? '<?php foreach (' + expr + '): ?>' :
        '<?php if (' + (op === 'unless' ? '!(' + expr + ')' : expr) + '): ?>';
    }
    if (/^end(if|unless|for)$/.test(op)) {
      const { expr, end } = stack.pop();
      if (expr) return '<?php ' + end + '; ?>';
    }
    if (op === 'else' && stack.at(-1)?.expr) return '<?php else: ?>';
    if (op === 'elsif' && stack.at(-1)?.expr) throw Error('Unmapped branch ' + key);
    return tag;
  });
  if (missing.size || stack.length) throw Error('Unmatched Liquid block: ' + [...missing].join(', '));
  return result;
}

export const item = {
  title: "<?= ch_e($item['title']) ?>", url: "<?= ch_e($item['url']) ?>",
  description: "<?= ch_e($item['summary']) ?>", date: "$item['date']",
  image: {path: "<?= ch_e($item['image']) ?>"}
};
export const link = name => ({title: "<?= ch_e($" + name + "['title']) ?>", url:"<?= ch_e($" + name + "['url']) ?>"});

export function home(text) {
  text = once(text, /^[\s\S]*?(?=<div id="post-list")/, '<?php $contentHook(); ?>');
  text = once(text, '{{ card_body_col }}', "<?= $item['image'] ? 7 : 12 ?>");
  text = once(text, /{% for category in post.categories %}[\s\S]*?{% endfor %}/,
    "<?= ch_e(implode(', ', array_column($item['categories'], 'title'))) ?>");
  text = once(text, /<img src="{{ src }}"[^>]+>/,
    '<div class="preview-img shimmer"><img src="{{ src }}" alt="<?= ch_e($item[\'alt\']) ?>" <?php if ($position === 0): ?>loading="eager" fetchpriority="high"<?php else: ?>loading="lazy"<?php endif; ?><?= $item[\'image_attrs\'] ?>></div>');
  return bind(text, {
    'for post in posts': "$posts as $position => $item", 'if post.image': "$item['image']",
    'if post.categories.size > 0': "$item['categories']", 'if post.pin': "$item['pin']",
    'if paginator.total_pages > 1': '$pages > 1'
  });
}

export function post(text) {
  text = once(text, '{{ page.image.alt | xml_escape | default: "Preview Image" }}',
    "<?= ch_e($caption !== '' ? $caption : $title) ?>");
  text = once(text, /<img {{ src }}[\s\S]*?{{ lqip }}>/,
    '<a href="{{ page.image.path }}" class="popup img-link preview-img shimmer"><img {{ src }} {{ alt }} width="1200" height="630" loading="eager" fetchpriority="high"<?= $imageAttrs ?>></a>');
  text = once(text, /{{ site.baseurl }}\/categories\/.*?\//, "{{ category.url }}");
  text = once(text, /{{ site.baseurl }}\/tags\/.*?\//, "{{ tag.url }}");
  text = once(text, '{{ category }}', '{{ category.title }}');
  text = once(text, '{{- tag -}}', '{{- tag.title -}}');
  text = once(text, /\s*{%- unless forloop.last -%},{%- endunless -%}/, "<?= $i + 1 < count($categories) ? ', ' : '' ?>");
  text = once(text, '{{ enable_toc }}', "<?= $toc ? 'true' : 'false' ?>");
  text = once(text, '<article class="px-1"', `<article class="px-1"<?php if ($toc && $toc !== 4): ?> data-ch-depth="<?= $toc ?>"<?php endif; ?>
    <?php if ($steady): ?> data-ch-steady<?php endif; ?><?php if ($progress): ?> data-ch-progress<?php endif; ?><?php if ($resume): ?> data-ch-resume="<?= $logid ?>"<?php endif; ?>`);
  text = once(text, /<em id="pageviews">[\s\S]*?<\/em>/, '<em id="pageviews"><?= (int)$views ?></em>');
  return bind(text, {
    'if page.description': "$description !== ''", 'if page.image': '$image',
    'if page.image.alt': "$caption !== ''",
    'if page.last_modified_at and page.last_modified_at != page.date': '$modified && $modified !== $date',
    'if site.pageviews.provider and site.analytics[site.pageviews.provider].id': '$showViews',
    'if enable_toc': '$toc', 'if page.categories.size > 0': '$categories',
    'for category in page.categories': '$categories as $i => $category',
    'if page.tags.size > 0': '$tags', 'for tag in page.tags': '$tags as $tag',
    'if site.data.locales[lang].copyright.license.template': '$ccBy'
  });
}

export function collections(name, text) {
  if (name === 'categories') {
    text = once(text, /^[\s\S]*?(?=<div class="card categories")/, '{% for category in sort_categories %}');
    text = once(text, /{% assign group_index = group_index[\s\S]*$/, '{% endfor %}');
    text = text.replaceAll('{{ HEAD_PREFIX }}','h_').replaceAll('{{ LIST_PREFIX }}','l_')
      .replaceAll('{{ group_index }}', "<?= $group['sid'] ?>")
      .replaceAll(/\{% (?:capture _\w+_url [\s\S]*?endcapture|assign \w+ = site.categories\[.*?\] \| size) %\}/g,'')
      .replaceAll('{{ _category_url | relative_url }}', "<?= ch_e($group['url']) ?>")
      .replaceAll('{{ _sub_ctg_url | relative_url }}', "<?= ch_e($child['url']) ?>")
      .replaceAll('{{ category_name }}', "<?= ch_e($group['title']) ?>")
      .replaceAll('{{ sub_category }}', "<?= ch_e($child['title']) ?>")
      .replaceAll('{{ sub_categories_size }}', "<?= count($group['children']) ?>")
      .replaceAll('{{ top_posts_size }}', "<?= $group['count'] ?>")
      .replaceAll('{{ posts_size }}', "<?= $child['count'] ?>");
    return bind(text, {
      'for category in sort_categories': '$groups as $group', 'if sub_categories_size > 0': "$group['children']",
      'for sub_category in sub_categories': "$group['children'] as $child"
    });
  }
  if (name === 'tags') {
    text = once(text, /{% assign tags =[\s\S]*?(?={% for t in sorted_tags %})/, '');
    text = once(text, /{{ t \| slugify .*?}}/, '{{ tag.url }}');
    text = once(text, '{{ t -}}', '{{ tag.title -}}');
    text = once(text, '{{ site.tags[t].size }}', "<?= $tag['count'] ?>");
    return bind(text, {'for t in sorted_tags': '$allTags as $tag'});
  }
  if (name === 'archives') {
    text = text.replace(/{% assign cur_year .*?%}/, "<?php $year = date('Y', $item['date']); ?>")
      .replace('{% assign last_year = cur_year %}', '<?php $lastYear = $year; ?>')
      .replace('{{ cur_year }}', '<?= $year ?>').replace(/{% assign ts .*?%}/,'')
      .replaceAll('{{ ts }}', "<?= $item['date'] ?>")
      .replace("{{ post.date | date: '%d' }}", "<?= date('d', $item['date']) ?>")
      .replace('{{ post.date | date: df_strftime_m }}', "/ <?= date('m', $item['date']) ?>");
    return bind(text, {'for post in site.posts': '$archive as $i => $item',
      'if cur_year != last_year':'$year !== $lastYear', 'unless forloop.first': '$i === 0',
      'if forloop.last': '$item[\'last\']'}).replace(/\n[ \t]*/g,' ');
  }
  text = once(text, '<ul class="content ps-0">', '<?php $contentHook(); ?><ul class="content ps-0">');
  return bind(once(text,'{{ page.posts | size }}','<?= $total ?>'), {
    'for post in page.posts':'$posts as $item'
  }) + '{% include post-paginator.html %}';
}

export function paginator(text) {
  text = once(text, /{% if paginator.previous_page %}[\s\S]*?{% endif %}/, '');
  text = once(text, /{% if paginator.next_page_path %}[\s\S]*?{% endif %}/, '');
  text = once(text, /{% assign left_ellipsis[\s\S]*?{% if show %}/, '{% for n in window %}{% if show %}');
  text = once(text, /{% if i > 1 %}[\s\S]*?{% endif %}/, '<?= ch_e($pageLink($n)) ?>');
  text = once(text, /{% if i < pre[\s\S]*?(?=<li)/, '');
  text = once(text, /{% assign left_ellipsis = true[\s\S]*?{% endif %}/, '');
  text = text.replace('{{ prev_url }}','<?= ch_e($pageLink($current-1)) ?>')
    .replace('{{ next_url }}','<?= ch_e($pageLink($current+1)) ?>')
    .replace('{{ paginator.page }}','<?= $current ?>').replace('{{ paginator.total_pages }}','<?= $pages ?>')
    .replace('{{- i -}}','<?= $n ?>');
  return '<?php if ($pages > 1): ?>' + bind(text, {
    'unless paginator.previous_page':'$current > 1', 'unless paginator.next_page_path':'$current < $pages',
    'for n in window':'$numbers as $n','if show':'$n', 'if i == paginator.page':'$n === $current'
  }) + '<?php endif; ?>';
}
