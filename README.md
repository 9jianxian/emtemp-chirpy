# 目录结构

```
- archives.html
- categories.html
- category.html
- index.html
- links.html
- page.html
- post.html
- tag.html
- tags.html
- assets/
  - 404.html
  - dist/
    - bootstrap.js (未包含)
    - fa-brands-400.ttf
    - fa-brands-400.woff2
    - fa-regular-400.ttf
    - fa-regular-400.woff2
    - fa-solid-900.ttf
    - fa-solid-900.woff2
    - fa-v4compatibility.ttf
    - fa-v4compatibility.woff2
    - jquery.js (未包含)
    - magnific_popup.js (未包含)
    - main.css (未包含)
    - main.js (未包含)
    - tocbot.js (未包含)
  - img/
    - favicons/
      - android-chrome-192x192.png
      - android-chrome-512x512.png
      - apple-touch-icon.png
      - browserconfig.xml
      - favicon-16x16.png
      - favicon-32x32.png
      - favicon.ico
      - mstile-150x150.png
      - site.webmanifest
- error/
  - error.html
- modules/
  - footer.html
  - head.html
  - import.html
  - layout.html
  - mode-toggle.html
  - panel.html
  - sidebar.html
  - topbar.html
  - post/
    - postShaing.html
    - relatedPosts.html
  - widgets/
    - post-paginator.html
    - trending-tags.html
    - update-list.html
```

## archives.html

```html
<!DOCTYPE html>
<html
  th:replace="~{modules/layout :: html (title = '归档', content = ~{::content},
   layout = 'archives', breadcrumb = ~{::breadcrumb})}"
  xmlns:th="https://www.thymeleaf.org"
>
  <th:block th:fragment="breadcrumb">
    <span>
      <a href="/">[[#{breadcrumb.home}]]</a>
    </span>
    <span>[[#{breadcrumb.archive}]]</span>
  </th:block>
  <div class="pl-xl-3" id="archives" th:fragment="content">
    <th:block th:each="archive : ${postFinder.archives(1,0).items}">
      <div class="year lead">[[${archive.year}]]</div>
      <ul class="list-unstyled">
        <th:block th:each="month : ${archive.months}">
          <li th:each="post : ${month.posts}">
            <span class="date day"
              >[[${#dates.format(post.spec.publishTime,'dd')}]]</span
            >
            <span class="date month small text-muted ms-1"
              >[[${#dates.format(post.spec.publishTime,'MM月')}]]</span
            >
            <a th:href="@{${post.status.permalink}}">[[${post.spec.title}]]</a>
          </li>
        </th:block>
      </ul>
    </th:block>
  </div>
</html>

```

## assets/404.html

```html
---
layout: page
title: "404: Page not found"
permalink: /404.html

redirect_from:
  - /norobots/
  - /assets/
  - /posts/
---

{% include lang.html %}

<div class="lead">
  <p>{{ site.data.locales[lang].not_found.statment }}</p>
</div>

```

## assets/dist/bootstrap.js

> 该文件因 `--skip-ext` 选项未包含内容。

## assets/dist/fa-brands-400.ttf

> 该文件无法以 UTF-8 文本形式读取，可能为二进制文件或编码不被支持。未显示内容。

## assets/dist/fa-brands-400.woff2

> 该文件无法以 UTF-8 文本形式读取，可能为二进制文件或编码不被支持。未显示内容。

## assets/dist/fa-regular-400.ttf

> 该文件无法以 UTF-8 文本形式读取，可能为二进制文件或编码不被支持。未显示内容。

## assets/dist/fa-regular-400.woff2

> 该文件无法以 UTF-8 文本形式读取，可能为二进制文件或编码不被支持。未显示内容。

## assets/dist/fa-solid-900.ttf

> 该文件无法以 UTF-8 文本形式读取，可能为二进制文件或编码不被支持。未显示内容。

## assets/dist/fa-solid-900.woff2

> 该文件无法以 UTF-8 文本形式读取，可能为二进制文件或编码不被支持。未显示内容。

## assets/dist/fa-v4compatibility.ttf

> 该文件无法以 UTF-8 文本形式读取，可能为二进制文件或编码不被支持。未显示内容。

## assets/dist/fa-v4compatibility.woff2

> 该文件无法以 UTF-8 文本形式读取，可能为二进制文件或编码不被支持。未显示内容。

## assets/dist/jquery.js

> 该文件因 `--skip-ext` 选项未包含内容。

## assets/dist/magnific_popup.js

> 该文件因 `--skip-ext` 选项未包含内容。

## assets/dist/main.css

> 该文件因 `--skip-ext` 选项未包含内容。

## assets/dist/main.js

> 该文件因 `--skip-ext` 选项未包含内容。

## assets/dist/tocbot.js

> 该文件因 `--skip-ext` 选项未包含内容。

## assets/img/favicons/android-chrome-192x192.png

![android-chrome-192x192.png](assets/img/favicons/android-chrome-192x192.png)

## assets/img/favicons/android-chrome-512x512.png

![android-chrome-512x512.png](assets/img/favicons/android-chrome-512x512.png)

## assets/img/favicons/apple-touch-icon.png

![apple-touch-icon.png](assets/img/favicons/apple-touch-icon.png)

## assets/img/favicons/browserconfig.xml

```xml
---
layout: compress
---

<?xml version="1.0" encoding="utf-8"?>
<browserconfig>
  <msapplication>
    <tile>
      <square150x150logo src="{{ '/assets/img/favicons/mstile-150x150.png' | relative_url }}" />
      <TileColor>#da532c</TileColor>
    </tile>
  </msapplication>
</browserconfig>

```

## assets/img/favicons/favicon-16x16.png

![favicon-16x16.png](assets/img/favicons/favicon-16x16.png)

## assets/img/favicons/favicon-32x32.png

![favicon-32x32.png](assets/img/favicons/favicon-32x32.png)

## assets/img/favicons/favicon.ico

![favicon.ico](assets/img/favicons/favicon.ico)

## assets/img/favicons/mstile-150x150.png

![mstile-150x150.png](assets/img/favicons/mstile-150x150.png)

## assets/img/favicons/site.webmanifest

```
---
layout: compress
---

{% assign favicon_path = "/assets/img/favicons" | relative_url %}

{
  "name": "{{ site.title }}",
  "short_name": "{{ site.title }}",
  "description": "{{ site.description }}",
  "icons": [
    {
      "src": "{{ favicon_path }}/android-chrome-192x192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "{{ favicon_path }}/android-chrome-512x512.png",
      "sizes": "512x512",
      "type": "image/png"
    }],
  "start_url": "{{ '/index.html' | relative_url }}",
  "theme_color": "#2a1e6b",
  "background_color": "#ffffff",
  "display": "fullscreen"
}

```

## categories.html

```html
<!DOCTYPE html>
<html
  th:replace="~{modules/layout :: html (title = #{breadcrumb.categories}, content = ~{::content},
   layout = 'categories', breadcrumb = ~{::breadcrumb})}"
  xmlns:th="https://www.thymeleaf.org"
>
  <th:block th:fragment="breadcrumb">
    <span>
      <a href="/">[[#{breadcrumb.home}]]</a>
    </span>
    <span>[[#{breadcrumb.categories}]]</span>
  </th:block>

  <th:block th:fragment="content">
    <h1 class="dynamic-title">[[#{breadcrumb.categories}]]</h1>
    <div class="content">
      <div class="card categories" th:each="category,index : ${categories}">
        <!-- top-category -->
        <div
          class="card-header d-flex justify-content-between hide-border-bottom"
          th:id="'h_' + ${index.count}"
        >
          <!-- not have subcategory -->
          <th:block th:if="${#lists.isEmpty(category.children)}">
            <span class="ms-2">
              <i class="far fa-folder fa-fw"></i>
              <a class="mx-2" th:href="${category.status.permalink}"
              >[[${category.spec.displayName}]]</a
              >
              <!-- content count -->
              <span class="text-muted small font-weight-light">
                [[${category.status.visiblePostCount == null ? 0 : category.status.visiblePostCount} + ' 篇文章']]
              </span>
            </span>
            <!-- arrow -->
            <span
              class="category-trigger hide-border-bottom disabled"
              data-bs-toggle="collapse"
              th:if="${#lists.isEmpty(category.children)}"
            >
              <i class="fas fa-fw fa-angle-right"></i>
            </span>
          </th:block>
          <!-- have subcategory -->
          <th:block th:if="${!#lists.isEmpty(category.children)}">
            <span class="ms-2">
              <i class="far fa-folder-open fa-fw"></i>
              <a class="mx-2" th:href="${category.status.permalink}"
              >[[${category.spec.displayName}]]</a
              >
              <!-- content count -->
              <span class="text-muted small font-weight-light">
                [[${#lists.size(category.children)} + ' 个分类 ' +
                ${category.status.visiblePostCount == null ? 0 : category.status.visiblePostCount} + ' 篇文章']]
              </span>
            </span>
            <!-- arrow -->
            <a
              aria-expanded="true"
              class="category-trigger hide-border-bottom"
              data-bs-toggle="collapse"
              th:aria-label="'h_' + ${index.count} + '-trigger'"
              th:href="'#l_' + ${index.count}"
            >
              <i class="fas fa-fw fa-angle-down"></i>
            </a>
          </th:block>
        </div>

        <!-- Sub-categories -->
        <div
          aria-expanded="true"
          class="collapse show"
          th:id="'l_' + ${index.count}"
          th:if="${!#lists.isEmpty(category.children)}"
        >
          <ul
            class="list-group"
            th:each="subcategory,index : ${category.children}"
          >
            <li class="list-group-item">
              <i class="far fa-folder fa-fw"></i>

              <a class="mx-2" th:href="${subcategory.status.permalink}"
              >[[${subcategory.spec.displayName}]]</a
              >

              <span class="text-muted small font-weight-light">
                [[${subcategory.status.visiblePostCount == null ? '0' : subcategory.status.visiblePostCount} + ' 篇文章']]
              </span>
            </li>
          </ul>
        </div>
      </div>
      <!-- .card -->
    </div>
  </th:block>
</html>

```

## category.html

```html
<!DOCTYPE html>
<html
  th:replace="~{modules/layout :: html (title = #{breadcrumb.categories} +': '+ ${category.spec.displayName},
  content = ~{::content}, layout = 'category' ,breadcrumb = ~{::breadcrumb})}"
  xmlns:th="https://www.thymeleaf.org"
>
  <th:block th:fragment="breadcrumb">
    <span>
      <a href="/">[[#{breadcrumb.home}]]</a>
    </span>
    <span>
      <a href="/categories">[[#{breadcrumb.categories}]]</a>
    </span>
    <span>[[${category.spec.displayName}]]</span>
  </th:block>

  <div id="page-category" th:fragment="content">
    <h1 class="ps-lg-2">
      <i class="far fa-folder-open fa-fw text-muted"></i>
      [[${category.spec.displayName}]]
      <span class="lead text-muted ps-2">[[${category.status.postCount}]]</span>
    </h1>

    <ul
      class="content ps-0"
      th:with="posts = ${postFinder.listByCategory(1,0,category.metadata.name)}"
    >
      <li
        class="d-flex justify-content-between px-md-3"
        th:each="post : ${posts.items}"
      >
        <a th:href="${post.status.permalink}">[[${post.spec.title}]]</a>
        <span class="dash flex-grow-1"></span>
        <span class="text-muted small"
          >[[${#dates.format(post.spec.publishTime,'yyyy年MM月d日')}]]</span
        >
      </li>
    </ul>
  </div>
</html>

```

## error/error.html

```html
<!DOCTYPE html>
<html
  xmlns:th="https://www.thymeleaf.org"
  th:replace="~{modules/layout :: html(title = ${error.status} + ': ' + ${#strings.defaultString(error.title, 'Internal server error')},
  content = ~{::content}, layout = 'error' ,breadcrumb = ~{::breadcrumb})}"
>
  <th:block th:fragment="breadcrumb">
    <span>
      <a href="/">首页</a>
    </span>
    <span
    >[[${error.status} + ': ' + ${#strings.defaultString(error.title,
      'Internal server error')}]]</span
    >
  </th:block>
  <th:block th:fragment="content">
    <div class="content">
      <p class="lead">
        Sorry, we have a slight error, please try again later.
        <br />
        Click <a href="/">here</a> to back home.
      </p>
    </div>
  </th:block>
</html>

```

## index.html

```html
<!DOCTYPE html>
<html
  th:replace="~{modules/layout :: html (title = '', content = ~{::content},
   layout = 'default', breadcrumb = ~{::breadcrumb})}"
  xmlns:th="https://www.thymeleaf.org"
>
  <th:block th:fragment="breadcrumb">
    <span>[[#{breadcrumb.home}]]</span>
  </th:block>

  <th:block th:fragment="content">
    <div id="post-list" class="flex-grow-1 pe-xl-2">
      <article th:each="post : ${posts.items}" class="card-wrapper">
        <a
          th:href="@{${post.status.permalink}}"
          class="card post-preview flex-md-row-reverse"
        >
          <div
            th:if="not ${#strings.isEmpty(post.spec.cover)}"
            class="preview-img"
          >
            <img
              th:src="${post.spec.cover}"
              w="17"
              h="10"
              th:alt="${post.spec.title}"
            />
          </div>
          <div class="card-body d-flex flex-column">
            <h1 class="card-title my-2 mt-md-0">[[${post.spec.title}]]</h1>

            <div class="card-text content mt-0 mb-2">
              <p>[[${post.status.excerpt}]]</p>
            </div>

            <div class="post-meta flex-grow-1 d-flex align-items-end">
              <div
                class="me-auto"
                th:with="days=${(new java.util.Date().getTime()-post.spec.publishTime.toEpochMilli())/86400000}"
              >
                <!-- posted date -->
                <i class="far fa-calendar fa-fw me-1"></i>
                <em class th:if="${days > 30}"
                  >[[${#dates.format(post.spec.publishTime,'yyyy-MM-dd')}]]</em
                >
                <em class th:if="${days <= 30 && days > 1}"
                >[[${days}+#{date.days_ago}]]</em
                >
                <em class th:if="${days == 1}">[[#{date.yesterday}]]</em
                >
                <em class th:if="${days == 0}">[[#{date.recently}]]</em>

                <!-- categories -->
                <i class="far fa-folder-open fa-fw me-1"></i>
                <span class="categories">
                  <th:block th:each="category : ${post.categories}">
                    [[${category.spec.displayName}]]
                  </th:block>
                </span>
              </div>
              <div th:if="${post.spec.pinned}" class="pin ms-1">
                <i class="fas fa-thumbtack fa-fw"></i>
              </div>
            </div>
            <!-- .post-meta -->
          </div>
          <!-- .card-body -->
        </a>
      </article>
    </div>

    <th:block
      th:if="${posts.totalPages > 1}"
      th:replace="~{modules/widgets/post-paginator :: paginator('',${posts})}"
    />
  </th:block>
</html>

```

## links.html

```html
<!DOCTYPE html>
<html
  th:replace="~{modules/layout :: html (title = '友情链接', content = ~{::content}, layout = 'page' ,breadcrumb = ~{::breadcrumb})}"
  xmlns:th="https://www.thymeleaf.org">
<th:block th:fragment="breadcrumb">
  <span>
    <a href="/">[[#{breadcrumb.home}]]</a>
  </span>
  <span>友情链接</span>
</th:block>

<th:block th:fragment="content">
  <h1 data-toc-skip>友情链接</h1>
  <div class="page-links">
    <div class="row" th:each="group : ${groups}">
      <h2 class="mt-1" th:unless="${#strings.isEmpty(group.spec.displayName)}" th:text="${group.spec.displayName}"></h2>
      <div class="col-md-4 mb-3" th:each="link : ${group.links}">
        <a class="post-preview page-links-item" th:href="${link.spec.url}" target="_blank">
          <div class="flex-shrink-0">
            <img class="page-links-img m-2" th:src="${link.spec.logo}" th:alt="${link.spec.displayName}">
          </div>
          <div class="flex-grow-1 ms-3 page-links-content">
            <h4 class="pt-0 my-2 mb-0 fw-bold" th:text="${link.spec.displayName}"></h4>
            <span class="text-muted" th:text="${link.spec.description}" ></span>
          </div>
        </a>
      </div>
    </div>
  </div>
</th:block>

</html>

```

## modules/footer.html

```html
<!DOCTYPE html>
<html xmlns:th="https://www.thymeleaf.org" lang="en">
  <footer
    th:fragment="footer()"
    aria-label="Site Info"
    class="d-flex flex-column justify-content-center text-muted flex-lg-row justify-content-lg-between align-items-lg-center pb-lg-3"
  >
    <p>
      [['©' + ${#dates.format(new java.util.Date().getTime(), 'yyyy')}]]
      <a th:href="${site.url}">[[${site.title}]]</a>.
      <!-- copyright-->
      <span
        data-bs-toggle="tooltip"
        data-bs-placement="top"
        th:title="${theme.config.basics.footerCopyrightAgreement}"
      >
        [[#{footer.right}]]
      </span>
    </p>
    <p>
      [[#{footer.using}]]
      <a href="https://halo.run" target="_blank" rel="noopener">Halo</a>
      [[#{footer.theme}]]
      <a
        href="https://github.com/airbozh/halo-theme-chirpy"
        target="_blank"
        rel="noopener"
        >Chirpy</a
      >
    </p>
  </footer>
</html>

```

## modules/head.html

```html
<!DOCTYPE html>
<html xmlns:th="https://www.thymeleaf.org" lang="en">
  <head th:fragment="head(title)">
    <meta content="text/html; charset=UTF-8" http-equiv="Content-Type" />
    <meta
      content="#f7f7f7"
      media="(prefers-color-scheme: light)"
      name="theme-color"
    />
    <meta
      content="#1b1b1e"
      media="(prefers-color-scheme: dark)"
      name="theme-color"
    />
    <meta content="yes" name="apple-mobile-web-app-capable" />
    <meta
      content="black-translucent"
      name="apple-mobile-web-app-status-bar-style"
    />
    <meta
      content="width=device-width, user-scalable=no initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
      name="viewport"
    />

    <title th:if="${#strings.isEmpty(title)}" th:text="${site.title}"></title>
    <title
      th:if="${!#strings.isEmpty(title)}"
      th:text="${title}+' - '+ ${site.title}"
    ></title>

    <th:block th:replace="~{modules/import :: import()}"></th:block>

    <th:block th:replace="~{modules/mode-toggle :: mode_toggle()}"></th:block>
  </head>
</html>

```

## modules/import.html

```html
<!DOCTYPE html>
<html xmlns:th="https://www.thymeleaf.org" lang="en">
  <th:block th:fragment="import()">
   <link
      rel="stylesheet"
      th:href="@{/assets/dist/main.css?v={version}(version=${theme.spec.version})}"
    />
    <script
      th:src="@{/assets/dist/main.js?v={version}(version=${theme.spec.version})}"
      type="module"
    ></script>
  </th:block>
</html>
```

## modules/layout.html

```html
<!DOCTYPE html>
<html
  xmlns:th="https://www.thymeleaf.org"
  lang="en"
  th:fragment="html (title,content,layout,breadcrumb)"
>
<th:block th:replace="~{modules/head :: head(${title})}"/>

<body>
<th:block th:replace="~{modules/sidebar :: sidebar()}"/>
<div id="main-wrapper" class="d-flex justify-content-center">
  <div class="container d-flex flex-column px-xxl-5">
    <th:block th:switch="${layout}">
      <th:block th:case="default">
        <th:block
          th:replace="~{modules/topbar :: topbar(${breadcrumb}, ${site.title})}"
        />
      </th:block>
      <th:block th:case="tag">
        <th:block
          th:replace="~{modules/topbar :: topbar(${breadcrumb}, 标签)}"
        />
      </th:block>
      <th:block th:case="tags">
        <th:block
          th:replace="~{modules/topbar :: topbar(${breadcrumb}, 标签)}"
        />
      </th:block>
      <th:block th:case="category">
        <th:block
          th:replace="~{modules/topbar :: topbar(${breadcrumb}, 分类)}"
        />
      </th:block>
      <th:block th:case="categories">
        <th:block
          th:replace="~{modules/topbar :: topbar(${breadcrumb}, 分类)}"
        />
      </th:block>
      <th:block th:case="archives">
        <th:block
          th:replace="~{modules/topbar :: topbar(${breadcrumb}, 归档)}"
        />
      </th:block>
      <th:block th:case="post">
        <th:block
          th:replace="~{modules/topbar :: topbar(${breadcrumb}, 文章)}"
        />
      </th:block>
      <th:block th:case="*">
        <th:block
          th:replace="~{modules/topbar :: topbar(${breadcrumb}, ' ')}"
        />
      </th:block>
    </th:block>
    <div class="row flex-grow-1">
      <main
        aria-label="Main Content"
        class="col-12 col-lg-11 col-xl-9 px-md-4 pb-5"
        th:switch="${layout}"
      >
        <th:block th:case="Default">
          <th:block th:replace="${content}"/>
        </th:block>
        <th:block th:case="Page">
          <th:block th:replace="${content}"/>
        </th:block>
        <th:block th:case="*">
          <article class="px-1">
            <th:block th:replace="${content}"/>
          </article>
        </th:block>
      </main>

      <!-- panel -->
      <aside
        aria-label="Panel"
        id="panel-wrapper"
        class="col-xl-3 ps-2 text-muted"
      >
        <th:block th:replace="~{modules/panel :: panel(${layout})}"/>
      </aside>
    </div>
    <div class="row">
      <!-- tail -->
      <div id="tail-wrapper" class="col-12 col-lg-11 col-xl-9 px-md-4">
        <th:block th:replace="~{modules/footer :: footer()}"/>
      </div>
    </div>
  </div>

  <aside aria-label="Scroll to Top">
    <button
      id="back-to-top"
      type="button"
      class="btn btn-lg btn-box-shadow"
    >
      <i class="fas fa-angle-up"></i>
    </button>
  </aside>
</div>
<div id="mask"></div>
</body>
</html>

```

## modules/mode-toggle.html

```html
<!DOCTYPE html>
<html xmlns:th="https://www.thymeleaf.org" lang="en">
  <!-- Switch the mode between dark and light. -->

  <script type="text/javascript" th:fragment="mode_toggle()">
    class ModeToggle {
      static get MODE_KEY() {
        return "mode";
      }

      static get MODE_ATTR() {
        return "data-mode";
      }

      static get DARK_MODE() {
        return "dark";
      }

      static get LIGHT_MODE() {
        return "light";
      }

      static get ID() {
        return "mode-toggle";
      }

      constructor() {
        if (!this.currentModeAttribute && this.modeStatus === ModeToggle.DARK_MODE) {
          this.setDark();
        } else {
          this.setLight();
        }

        if (this.hasMode) {
          if (this.isDarkMode) {
            if (!this.isSysDarkPrefer) {
              this.setDark();
            }
          } else {
            if (this.isSysDarkPrefer) {
              this.setLight();
            }
          }
        }

        let self = this;

        /* always follow the system prefers */
        this.sysDarkPrefers.addEventListener("change", () => {
          if (self.hasMode) {
            if (self.isDarkMode) {
              if (!self.isSysDarkPrefer) {
                self.setDark();
              }
            } else {
              if (self.isSysDarkPrefer) {
                self.setLight();
              }
            }

            self.clearMode();
          }

          self.notify();
        });
      } /* constructor() */

      get currentModeAttribute() {
        return document.documentElement.getAttribute(ModeToggle.MODE_ATTR);
      }

      get sysDarkPrefers() {
        return window.matchMedia("(prefers-color-scheme: dark)");
      }

      get isSysDarkPrefer() {
        return this.sysDarkPrefers.matches;
      }

      get isDarkMode() {
        return this.mode === ModeToggle.DARK_MODE;
      }

      get isLightMode() {
        return this.mode === ModeToggle.LIGHT_MODE;
      }

      get hasMode() {
        return this.mode != null;
      }

      get mode() {
        return sessionStorage.getItem(ModeToggle.MODE_KEY);
      }

      /* get the current mode on screen */
      get modeStatus() {
        if (this.isDarkMode || (!this.hasMode && this.isSysDarkPrefer)) {
          return ModeToggle.DARK_MODE;
        } else {
          return ModeToggle.LIGHT_MODE;
        }
      }

      setDark() {
        document.documentElement.setAttribute(
          ModeToggle.MODE_ATTR,
          ModeToggle.DARK_MODE
        );
        sessionStorage.setItem(ModeToggle.MODE_KEY, ModeToggle.DARK_MODE);
      }

      setLight() {
        document.documentElement.setAttribute(
          ModeToggle.MODE_ATTR,
          ModeToggle.LIGHT_MODE
        );
        sessionStorage.setItem(ModeToggle.MODE_KEY, ModeToggle.LIGHT_MODE);
      }

      clearMode() {
        document.documentElement.removeAttribute(ModeToggle.MODE_ATTR);
        sessionStorage.removeItem(ModeToggle.MODE_KEY);
      }

      /* Notify another plugins that the theme mode has changed */
      notify() {
        halo.flipMode();
        window.postMessage(
          {
            direction: ModeToggle.ID,
            message: this.modeStatus
          },
          "*"
        );
      }

      flipMode() {
        if (this.hasMode) {
          if (this.isDarkMode) {
            this.setLight();
          } else {
            this.setDark();
          }
        } else {
          if (this.isSysDarkPrefer) {
            this.setLight();
          } else {
            this.setDark();
          }
        }
        this.notify();
      } /* flipMode() */
    } /* ModeToggle */

    const modeToggle = new ModeToggle();
  </script>
</html>

```

## modules/panel.html

```html
<!DOCTYPE html>
<html
  xmlns:th="https://www.thymeleaf.org"
  th:fragment="panel(layout)"
  lang="en"
>
  <div class="access">
    <th:block th:replace="~{modules/widgets/update-list :: updateList()}" />
    <th:block th:replace="~{modules/widgets/trending-tags :: trendingTags()}" />
  </div>
  <div class="access-sticky">
    <th:block th:if="${layout} eq 'post'">
      <section id="toc-wrapper" class="ps-0 pe-4 mb-5">
        <h2 class="panel-heading ps-3 pt-2 mb-2">[[#{panel.contents}]]</h2>
        <nav
          id="toc"
          th:data-toc-start-level="${theme.config.toc?.startLevel} ?: 2"
          th:data-toc-end-level="${theme.config.toc?.endLevel} ?: 4"
          th:data-toc-collapse-depth="${theme.config.toc?.collapseDepth} ?: 6"
        ></nav>
      </section>
    </th:block>
    <section
      th:if="${theme.config.basics.enable_site_info}"
      class="access-links"
    >
      <h2 class="panel-heading">[[#{panel.site_info}]]</h2>
      <ul class="post-content pl-0 pb-1 ml-1 mt-2">
        <halo:footer />
      </ul>
    </section>
  </div>
</html>

```

## modules/post/postShaing.html

```html
<!DOCTYPE html>
<html lang="en" xmlns:th="http://www.thymeleaf.org">
  <th:block
    th:fragment="postShaing"
    class="share-wrapper"
    th:with="siteUrl = ${#strings.substring(site.url, #strings.length(site.url) - 1)== '/'}? ${#strings.substring(site.url,0,#strings.length(site.url) - 1)}:${site.url}"
  >
    <div
      class="share-wrapper"
      th:with="postUrl = ${siteUrl}+${post.status.permalink}"
    >
      <span class="share-label text-muted me-1">[[#{post_sharing.share}]]</span>
      <span class="share-icons">
        <span th:each="entry : ${theme.config.post.share}">
          <a
            th:href="${#strings.replace(entry.url, '@URL', postUrl)}"
            data-bs-toggle="tooltip"
            data-bs-placement="top"
            th:title="${entry.name}"
            target="_blank"
            rel="noopener"
          >
            <i th:class="${entry.icon}"></i>
          </a>
        </span>

        <a
          href="javascript:void(0);"
          onclick="navigator.clipboard.writeText(window.location.href);"
        >
          <i
            id="copy-link"
            class="fa-fw fas fa-link small"
            data-bs-toggle="tooltip"
            data-bs-placement="top"
            th:data-title-succeed="#{post.button.copy_link.succeeded}"
            title="Copy"
          >
          </i>
        </a>
      </span>
    </div>
  </th:block>
</html>

```

## modules/post/relatedPosts.html

```html
<!DOCTYPE html>
<html lang="en" xmlns:th="http://www.thymeleaf.org">
  <th:block th:fragment="relatedPosts">
    <!-- 阅读建议 -->
    <aside id="related-posts" aria-labelledby="related-label">
      <h3 class="mb-4">[[#{related_posts.further_reading}]]</h3>
      <div th:if="${not #lists.isEmpty(post.categories)}">
        <nav
          class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-4 mb-4"
          th:with="recommendPosts = ${postFinder.listByCategory(1, 3, post.categories[0].metadata.name)}"
        >
          <article
            class="col"
            th:each="recommendPost : ${recommendPosts.items}"
          >
            <a
              th:href="@{${recommendPost.status.permalink}}"
              class="post-preview card h-100"
            >
              <div class="card-body">
                <time
                  class="small"
                  style="color: #a4a4a4"
                  th:text="${#dates.format(recommendPost.spec.publishTime,'MMM d, yyyy')}"
                ></time>
                <h4
                  class="pt-0 my-2"
                  th:text="${recommendPost.spec.title}"
                ></h4>
                <div class="text-muted small">
                  <p th:text="${recommendPost.status.excerpt}"></p>
                </div>
              </div>
            </a>
          </article>
        </nav>
      </div>
    </aside>

    <!-- 文章上下页 -->
    <nav
      class="post-navigation d-flex justify-content-between pt-0"
      aria-label="Post Navigation"
      th:with="postCursor = ${postFinder.cursor(post.metadata.name)}"
    >
      <a
        class="btn btn-outline-primary"
        th:href="${postCursor.next.status.permalink == null ? '#' : postCursor.next.status.permalink}"
        th:classappend="${postCursor.next.status.permalink == null} ? disabled"
      >
        <span style="color: #a4a4a4; font-size: 8px">[[#{related_posts.older}]]</span>
        <p th:text="${postCursor.next.spec.title}"></p>
      </a>
      <a
        class="btn btn-outline-primary"
        th:href="${postCursor.previous.status.permalink == null ? '#' : postCursor.previous.status.permalink}"
        th:classappend="${postCursor.previous.status.permalink == null} ? disabled"
      >
        <span style="color: #a4a4a4; font-size: 8px">[[#{related_posts.newer}]]</span>
        <p th:text="${postCursor.previous.spec.title}"></p>
      </a>
    </nav>
  </th:block>
</html>

```

## modules/sidebar.html

```html
<!DOCTYPE html>
<html xmlns:th="https://www.thymeleaf.org" lang="en">
  <!-- The Side Bar -->

  <aside
    th:fragment="sidebar()"
    aria-label="Sidebar"
    id="sidebar"
    class="d-flex flex-column align-items-end"
  >
    <header class="profile-wrapper">
      <a class="rounded-circle" href="/" id="avatar">
        <th:block th:if="${not #strings.isEmpty(site.logo)}">
          <img th:src="${site.logo}" width="112" height="112" alt="avatar" />
        </th:block>
        <th:block th:if="${#strings.isEmpty(site.logo)}">
          <p th:text="${#strings.substring(site.title,0,1)}" />
        </th:block>
      </a>

      <h1 class="site-title">
        <a href="/">[[${site.title}]]</a>
      </h1>
      <p class="site-subtitle fst-italic">
        [[${#strings.isEmpty(site.subtitle)} ? 'A text-focused Halo theme' :
        ${site.subtitle}]]
      </p>
    </header>
    <!-- .profile-wrapper -->

    <nav
      class="nav flex-column flex-grow-1 w-100 ps-0"
      th:with="menuItems = ${menuFinder.getPrimary().menuItems}"
    >
      <ul class="nav">
        <li th:class="nav-item" th:each="menuItem : ${menuItems}">
          <a
            class="nav-link"
            th:href="@{${menuItem.status.href}}"
            th:target="${menuItem.spec.target?.value}"
            th:with="icon = ${#annotations.get(menuItem, 'icon')}"
          >
            <i
              class="fa-fw fas fa-bars-staggered"
              th:if="${#strings.isEmpty(icon)}"
            ></i>
            <i
              th:class="${'fa-fw ' + icon}"
              th:if="${not #strings.isEmpty(icon)}"
            ></i>
            <span>[[${menuItem.status.displayName}]]</span>
          </a>
        </li>

        <!-- .nav-item -->
      </ul>
    </nav>
    <!-- ul.nav.flex-column -->

    <div class="sidebar-bottom d-flex flex-wrap align-items-center w-100">
      <!--    {% unless site.theme_mode %}-->
      <button class="mode-toggle btn" aria-label="Switch Mode">
        <i class="fas fa-adjust"></i>
      </button>

      <th:block th:if="${not #arrays.isEmpty(theme.config.sidebar.socials)}">
        <span class="icon-border"></span>
        <th:block th:each="entry : ${theme.config.sidebar.socials}">
          <a th:href="${entry.url}">
            <i th:class="${entry.icon}"></i>
          </a>
        </th:block>
      </th:block>
    </div>
    <!-- .sidebar-bottom -->
  </aside>
  <!-- #sidebar -->
</html>

```

## modules/topbar.html

```html
<!DOCTYPE html>
<html xmlns:th="https://www.thymeleaf.org" lang="en">
<!-- The Top Bar -->
<header id="topbar-wrapper" th:fragment="topbar(content, title)">
	<div
		id="topbar"
		class="d-flex align-items-center justify-content-between px-lg-3 h-100"
	>
		<nav id="breadcrumb" aria-label="Breadcrumb">
			<th:block th:replace="${content}" />
		</nav>
		<!--      display none-->
		<button type="button" id="sidebar-trigger" class="btn btn-link">
			<i class="fas fa-bars fa-fw"></i>
		</button>

    <div id="topbar-title">[[${title}]]</div>
		<!--     .display none-->

    <th:block th:if="${!pluginFinder.available('PluginSearchWidget')}">
			<button type="button" th:onclick="alert([[#{top_bar.need_search_plugin}]])" class="btn btn-link">
        <i class="fas fa-search fa-fw"></i>
      </button>
    </th:block>

		<th:block th:if="${pluginFinder.available('PluginSearchWidget')}">
			<button type="button" id="search-trigger" class="btn btn-link">
				<i class="fas fa-search fa-fw"></i>
			</button>
			<search class="align-items-center ms-3 ms-lg-0">
				<i class="fas fa-search fa-fw"></i>
				<a href="javascript:SearchWidget.open()" th:title="#{top_bar.search}">
					<input
						class="form-control"
						id="search-input"
						type="search"
						aria-label="search"
						autocomplete="off"
						th:placeholder="#{top_bar.search}"
					>
				</a>
			</search>
			<button type="button" class="btn btn-link text-decoration-none" id="search-cancel">
				[[#{cancel}]]
			</button>
		</th:block>
	</div>
</header>
</html>

```

## modules/widgets/post-paginator.html

```html
<!DOCTYPE html>
<html xmlns:th="https://www.thymeleaf.org">
  <!-- The paginator for post list on HomgPage. -->
  <nav th:fragment="paginator(path,posts)" aria-label="Page Navigation">
    <ul class="pagination align-items-center mt-4 mb-0">
      <!-- left arrow -->
      <li th:class="page-item + ${posts.hasPrevious ? '' : ' disabled' }">
        <a
          aria-label="previous-page"
          class="page-link"
          th:href="${posts.prevUrl != null ? posts.prevUrl : '#' }"
        >
          <i class="fas fa-angle-left"></i>
        </a>
      </li>

      <!-- page numbers -->
      <th:block th:if="${posts.page > 3}">
        <li class="page-item">
          <a class="page-link" th:href="${path+'/page/1'}">1</a>
        </li>
        <li class="page-item disabled">
          <span class="page-link" th:if="${posts.page != 4}">…</span>
        </li>
      </th:block>

      <th:block th:each="index:${#numbers.sequence(posts.page-2,posts.page+2)}">
        <li
          th:class="page-item + ${posts.page == index ? ' active': ''}"
          th:if="${index > 0 && index <= posts.totalPages}"
        >
          <a class="page-link" th:href="${path+'/page/'+index}">[[${index}]]</a>
        </li>
      </th:block>

      <th:block th:if="${posts.totalPages - posts.page > 2}">
        <li class="page-item disabled">
          <span class="page-link" th:if="${posts.totalPages - posts.page != 3}"
            >…</span
          >
        </li>
        <li th:class="page-item + ${posts.page == index ? ' active': ''}">
          <a class="page-link" th:href="${path+'/page/'+posts.totalPages}"
            >[[${posts.totalPages}]]</a
          >
        </li>
      </th:block>

      <!-- right arrow -->
      <li th:class="page-item + ${posts.hasNext ? '' : ' disabled' }">
        <a
          aria-label="next-page"
          class="page-link"
          th:href="${posts.hasNext ? posts.nextUrl : '#' }"
        >
          <i class="fas fa-angle-right"></i>
        </a>
      </li>
    </ul>
  </nav>
  <!--.pagination-->
</html>

```

## modules/widgets/trending-tags.html

```html
<!DOCTYPE html>
<html xmlns:th="https://www.thymeleaf.org" lang="en">
  <!--TODO {% if trending_tags.size > 0 %}-->
  <section th:fragment="trendingTags()">
    <h2 class="panel-heading">[[#{panel.trending_tags}]]</h2>
    <div
      th:with="tags = ${tagFinder.list(1,10)}"
      class="d-flex flex-wrap mt-3 mb-1 me-3"
    >
      <th:block th:each="tag : ${tags.items}">
        <a
          class="post-tag btn btn-outline-primary"
          th:href="@{'/tags/'+${tag.spec.slug}}"
          >[[${tag.spec.displayName}]]</a
        >
      </th:block>
    </div>
  </section>
</html>

```

## modules/widgets/update-list.html

```html
<!DOCTYPE html>
<html xmlns:th="https://www.thymeleaf.org" lang="en">
  <!--TODO {% if update_list.size > 0 %}-->
  <section th:fragment="updateList()" id="access-lastmod" class="post">
    <h2 class="panel-heading">[[#{panel.recently_updated}]]</h2>
    <ul
      th:with="posts = ${postFinder.list(1,5)}"
      class="post-content list-unstyled ps-0 pb-1 ms-1 mt-2"
    >
      <li th:each="post : ${posts.items}" class="text-truncate lh-lg">
        <a th:href="@{${post.status.permalink}}">[[${post.spec.title}]]</a>
      </li>
    </ul>
  </section>
</html>

```

## page.html

```html
<!DOCTYPE html>
<html
  th:replace="~{modules/layout :: html (title = ${singlePage.spec.title},
  content = ~{::content}, layout = 'page' ,breadcrumb = ~{::breadcrumb})}"
  xmlns:th="https://www.thymeleaf.org"
>
  <th:block th:fragment="breadcrumb">
    <span>
      <a href="/">[[#{breadcrumb.home}]]</a>
    </span>
    <span>[[${singlePage.spec.title}]]</span>
  </th:block>

  <th:block th:fragment="content">
    <h1 data-toc-skip>[[${singlePage.spec.title}]]</h1>
    <div class="post-content">
      <th:block th:utext="${singlePage.content.content}" />
    </div>
    <div id="comment">
      <halo:comment
        group="content.halo.run"
        kind="SinglePage"
        th:attr="name=${singlePage.metadata.name}"
      />
    </div>
  </th:block>
</html>

```

## post.html

```html
<!DOCTYPE html>
<html
  th:replace="~{modules/layout :: html (title =${post.spec.title},
  content = ~{::content}, layout = 'post', breadcrumb = ~{::breadcrumb})}"
  xmlns:th="https://www.thymeleaf.org"
>
<th:block th:fragment="breadcrumb">
    <span>
      <a href="/">[[#{breadcrumb.home}]]</a>
    </span>
  <span>[[${post.spec.title}]]</span>
</th:block>

<th:block th:fragment="content">
  <header>
    <h1 data-toc-skip>[[${post.spec.title}]]</h1>
    <div class="post-meta text-muted">
      <!-- published date -->
      <span
        th:with="days=${(new java.util.Date().getTime()-post.spec.publishTime.toEpochMilli())/86400000}"
      >
          [[#{post.posted}]]
          <em
            class
            data-bs-placement="bottom"
            data-bs-toggle="tooltip"
            th:data-bs-title="${#dates.format(post.spec.publishTime,'yyyy-MM-d  E  h:mm a')}"
            th:if="${days > 30}"
          >[[${#dates.format(post.spec.publishTime,'yyyy-MM-d')}]]</em
          >
          <em
            class
            data-bs-placement="bottom"
            data-bs-toggle="tooltip"
            th:data-bs-title="${#dates.format(post.spec.publishTime,'yyyy-MM-d  E  h:mm a')}"
            th:if="${days <= 30 && days > 1}"
          >
            [[${days}+#{date.days_ago}]]
          </em>
          <em
            class
            data-bs-placement="bottom"
            data-bs-toggle="tooltip"
            th:data-bs-title="${#dates.format(post.spec.publishTime,'yyyy-MM-d  E  h:mm a')}"
            th:if="${days == 1}"
          >
            [[#{date.yesterday}]]
          </em>
          <em
            class
            data-bs-placement="bottom"
            data-bs-toggle="tooltip"
            th:data-bs-title="${#dates.format(post.spec.publishTime,'yyyy-MM-d  E  h:mm a')}"
            th:if="${days == 0}"
          >
            [[#{date.recently}]]
          </em>
        </span>

      <!-- lastmod date -->
      <!--TODO publish time != update time-->
      <span
        th:with="days=${(new java.util.Date().getTime()-post.status.lastModifyTime.toEpochMilli())/86400000}"
      >
          [[#{post.updated}]]
          <em
            class
            data-bs-placement="bottom"
            data-bs-toggle="tooltip"
            th:data-bs-title="${#dates.format(post.status.lastModifyTime,'yyyy-MM-d  E  h:mm a')}"
            th:if="${days > 30}"
          >[[${#dates.format(post.status.lastModifyTime,'yyyy-MM-
            d')}]]</em
          >
          <em
            class
            data-bs-placement="bottom"
            data-bs-toggle="tooltip"
            th:data-bs-title="${#dates.format(post.status.lastModifyTime,'yyyy-MM-d  E  h:mm a')}"
            th:if="${days <= 30 && days > 1}"
          >
            [[${days}+#{date.days_ago}]]</em
          >
          <em
            class
            data-bs-placement="bottom"
            data-bs-toggle="tooltip"
            th:data-bs-title="${#dates.format(post.status.lastModifyTime,'yyyy-MM-d  E  h:mm a')}"
            th:if="${days == 1}"
          > [[#{date.yesterday}]]</em
          >
          <em
            class
            data-bs-placement="bottom"
            data-bs-toggle="tooltip"
            th:data-bs-title="${#dates.format(post.status.lastModifyTime,'yyyy-MM-d  E  h:mm a')}"
            th:if="${days == 0}"
          > [[#{date.recently}]]</em
          >
        </span>

      <div class="d-flex justify-content-between">
        <!-- author(s) -->
        <span>
            [[#{post.by}]]
            <em th:each="contributor : ${post.contributors}">
              [[${contributor.displayName}]]
            </em>
          </span>

        <div th:with="wordsCount = ${#strings.length(post.content.content)}">
          <!-- read time -->
          <span
            class="readtime"
            th:data-bs-original-title="${wordsCount}+' '+#{words_count.words}"
            data-bs-placement="bottom"
            data-bs-toggle="tooltip"
          >
              <em>[[${wordsCount/450 + "~" + wordsCount/350 + " "}]][[ #{words_count.min}]]</em>
              [[#{words_count.read}]]
            </span>
        </div>
      </div>
      <!-- .d-flex -->
    </div>
    <!-- .post-meta -->
  </header>

  <div class="content">
    <th:block th:utext="${post.content.content}"/>
  </div>

  <div class="post-tail-wrapper text-muted">
    <!-- categories -->
    <div class="post-meta mb-3" th:if="${#lists.size(post.categories) ge 1}">
      <i class="far fa-folder-open fa-fw me-1"></i>
      <th:block th:each="category, index: ${post.categories}">
        <a
          th:href="@{'/categories/'+${category.spec.slug}}"
          th:if="${index.count lt index.size}"
        >
          [[${category.spec.displayName + ", "}]]
        </a>
        <a
          th:href="@{'/categories/'+${category.spec.slug}}"
          th:if="${index.count eq index.size}"
        >
          [[${category.spec.displayName}]]
        </a>
      </th:block>
    </div>

    <!-- tags -->
    <div class="post-tags" th:if="${#lists.size(post.tags) ge 1}">
      <i class="fa fa-tags fa-fw me-1"></i>
      <a
        class="post-tag no-text-decoration"
        th:each="tag, index : ${post.tags}"
        th:href="@{'/tags/'+${tag.spec.slug}}"
      >
        [[${tag.spec.displayName}]]
      </a>
    </div>

    <!-- license && sharing -->
    <div
      class="post-tail-bottom d-flex justify-content-between align-items-center mt-3 pt-5 pb-2"
    >
      <div class="license-wrapper">
        [[#{post.license}]]:&nbsp;
        <a id="myLink" th:href="${theme.config.basics.copyrightAgreementUrl}">
          [[${theme.config.basics.copyrightAgreement}]]
        </a>
      </div>
      <th:block
        th:replace="~{modules/post/postShaing :: postShaing} "
      ></th:block>
    </div>
    <!-- .post-tail-bottom -->
  </div>
    <!-- further reading -->
    <div class="row">
      <div class="col-12 px-md-4">
        <th:block
          th:replace="~{modules/post/relatedPosts :: relatedPosts}"
        ></th:block>
      </div>
    </div>

    <!-- comments -->
    <div id="comment">
      <halo:comment
        group="content.halo.run"
        kind="Post"
        th:attr="name=${post.metadata.name}"
      />
    </div>
  <!-- div.post-tail-wrapper -->
</th:block>
</html>

```

## tag.html

```html
<!DOCTYPE html>
<html
  th:replace="~{modules/layout :: html (title = #{breadcrumb.tags} + ': ' + ${tag.spec.displayName},
  content =~{::content}, layout = 'tag', breadcrumb = ~{::breadcrumb})}"
  xmlns:th="https://www.thymeleaf.org"
>
  <th:block th:fragment="breadcrumb">
    <span>
      <a href="/">[[#{breadcrumb.home}]]</a>
    </span>
    <span>
      <a href="/tags">[[#{breadcrumb.tags}]]</a>
    </span>
    <span>[[${tag.spec.displayName}]]</span>
  </th:block>

  <div id="page-tag" th:fragment="content">
    <h1 class="ps-lg-2">
      <i class="fa fa-tag fa-fw text-muted"></i>
      [[${tag.spec.displayName}]]
      <span class="lead text-muted ps-2"
        >[[${tag.status.visiblePostCount}]]</span
      >
    </h1>
    <ul
      class="post-content ps-0"
      th:with="posts = ${postFinder.listByTag(1,0,tag.metadata.name)}"
    >
      <li
        class="d-flex justify-content-between px-md-3"
        th:each="post : ${posts.items}"
      >
        <a th:href="${post.status.permalink}">[[${post.spec.title}]]</a>
        <span class="dash flex-grow-1"></span>
        <span class="text-muted small"
        >[[${#dates.format(post.spec.publishTime,'yyyy-MM-d')}]]</span
        >
      </li>
    </ul>
  </div>
</html>

```

## tags.html

```html
<!DOCTYPE html>
<html
  th:replace="~{modules/layout :: html (title = #{breadcrumb.tags}, content = ~{::content},
   layout = 'tags' ,breadcrumb = ~{::breadcrumb})}"
  xmlns:th="https://www.thymeleaf.org"
>
  <th:block th:fragment="breadcrumb">
    <span>
      <a href="/">[[#{breadcrumb.home}]]</a>
    </span>
    <span>[[#{breadcrumb.tags}]]</span>
  </th:block>

  <th:block th:fragment="content">
    <h1 class="dynamic-title">[[#{breadcrumb.tags}]]</h1>
    <div class="content">
      <div
        class="d-flex flex-wrap mx-xl-2"
        id="tags"
        th:with="tags = ${tagFinder.listAll()}"
      >
        <div th:each="tag : ${tags}">
          <a class="tag" th:href="${tag.status.permalink}">
            [[${tag.spec.displayName}]]
            <span class="text-muted">[[${tag.status.visiblePostCount}]]</span>
          </a>
        </div>
      </div>
    </div>
  </th:block>
</html>

```

