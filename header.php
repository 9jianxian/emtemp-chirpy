
<?php 
/*
Template Name: Chirpy
Version: 1.1.0
Template Url: https://www.emlog.net/template/
Description: 移植自 Halo 的 Chirpy 技术博客主题
Author: Half-Skilled TvT
Author Url: https://www.emlog.net/profiles/7755cd00
*/
defined('EMLOG_ROOT') || exit('access denied!');
require_once View::getView('module');
$v = '1.1.0';
?>
<!DOCTYPE html>
<html lang="zh-CN" data-mode="">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="format-detection" content="telephone=no">

  <meta name="theme-color" media="(prefers-color-scheme: light)" content="#f7f7f7">
  <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#1b1b1e">

  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="<?= htmlspecialchars($blogname) ?>">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">

  <meta name="viewport" content="width=device-width, user-scalable=no, initial-scale=1, shrink-to-fit=no, viewport-fit=cover">

  <title><?= $site_title ?></title>
  <meta name="keywords" content="<?= $site_key ?>" />
  <meta name="description" content="<?= $site_description ?>" />
  <meta name="generator" content="emlog" />

  <?php 
    $img_url =  TEMPLATE_URL . "assets/images/favicons/";
    // PHP自动生成静态 site.webmanifest
    require_once View::getView('build_manifest');
  ?>
  <meta name="msapplication-TileImage" content="<?= $img_url ?>mstile-150x150.png">
  <meta name="msapplication-TileColor" content="#000000">

  <link rel="apple-touch-icon" sizes="180x180" href="<?= $img_url ?>apple-touch-icon.png">
  <link rel="icon" type="image/png" sizes="32x32" href="<?= $img_url ?>favicon-32x32.png">
  <link rel="icon" type="image/png" sizes="16x16" href="<?= $img_url ?>favicon-16x16.png">

  <!-- 标准静态清单 -->
  <link rel="manifest" href="<?= $img_url ?>site.webmanifest" crossorigin="use-credentials">

  
  <link rel="stylesheet" href="<?= TEMPLATE_URL ?>assets/css/mermaid.css" />
  <link id="prism" rel="stylesheet" href="<?= TEMPLATE_URL ?>assets/css/prism.css" />
  <link rel="stylesheet" href="<?= TEMPLATE_URL ?>assets/css/main.css" />
  <link rel="stylesheet" href="<?= TEMPLATE_URL ?>assets/css/github-alert.css" />
  <!-- 数学公式 -->
  <script>
    MathJax = {
      tex: {
        // 内联数学中的开始/结束定界符对
        inlineMath: [['$', '$'], ['\\(', '\\)']],
        // 用于显示数学公式的开始/结束定界符对
        displayMath: [
          ['$$', '$$'],
          ['\\[', '\\]']
        ],
      },
      svg: {
        fontCache: 'global'
      },
        
    };
  </script>
  <script src="https://cdn.jsdelivr.net/npm/mathjax@4/tex-chtml.js" defer></script>

  <script src="<?= empty(_g('mermaid-switch')) ? htmlspecialchars(_g('mermaid-url')) : TEMPLATE_URL.'assets/js/mermaid.min.js' ?>"></script>
  <script src="<?= TEMPLATE_URL ?>assets/js/prism.js"></script>
  <script src="<?= TEMPLATE_URL ?>assets/js/main.js" type="module"></script>

  <?php 
    // 站点head标签内挂载点
    doAction('index_head'); 
  ?>
</head>

<body>
  <!-- Left Sidebar -->
  <aside aria-label="Sidebar" id="sidebar" class="d-flex flex-column align-items-end">
    <header class="profile-wrapper">
      <a class="rounded-circle" href="<?= BLOG_URL ?>" id="avatar">
        <img src="<?= empty(_g('img-switch')) ? htmlspecialchars(_g('img-logo')) : chirpy_get_user_photo(1) ?>">
      </a>
      <h1 class="site-title"><a href="<?= BLOG_URL ?>"><?= $blogname ?></a></h1>
      <p class="site-subtitle fst-italic"><?= empty($bloginfo) ? 'A text-focused blog' : $bloginfo ?></p>
    </header>
    <nav class="nav flex-column flex-grow-1 w-100 ps-0">
      <ul class="nav">
        <?php blog_navi(); ?>

      </ul>
    </nav>
    
    <div class="sidebar-bottom d-flex flex-wrap align-items-center w-100">
      <button class="mode-toggle btn" aria-label="Switch Mode" type="button" id="toggleBtn">
        <i class="fas fa-adjust"></i>
      </button>

      <span class="icon-border"></span>
      <?php chirpy_echo_link()?>

    </div>
  </aside>
  <!-- #sidebar -->

  <div id="main-wrapper" class="d-flex justify-content-center">
    <div class="container d-flex flex-column px-xxl-5">

      <!-- Topbar -->
      <header id="topbar-wrapper" class="flex-shrink-0" aria-label="Top Bar">
        <div id="topbar" class="d-flex align-items-center justify-content-between px-lg-3 h-100">
          <nav id="breadcrumb" aria-label="Breadcrumb">
            <?php if (isset($log_title) && $log_title): ?>
              <span><a href="<?= BLOG_URL ?>">主页 </a></span>
              <span><?= $log_title ?></span>
            <?php else: ?>
              <span>主页</span>
            <?php endif; ?>
          </nav>
          <button type="button" id="sidebar-trigger" class="btn btn-link" aria-label="Sidebar">
            <i class="fas fa-bars fa-fw"></i>
          </button>

          <div id="topbar-title"><?= isset($log_title) && $log_title ? $log_title : $blogname ?></div>

          <button type="button" id="search-trigger" class="btn btn-link" aria-label="Search">
            <i class="fas fa-search fa-fw"></i>
          </button>
          <search class="align-items-center ms-3 ms-lg-0" id="search">
            <i class="fas fa-search fa-fw"></i>
            <form  class="d-flex flex-grow-1" action="<?= BLOG_URL ?>index.php" method="get">
              <input class="form-control" id="search-input" name="keyword" type="search" aria-label="search" autocomplete="off" placeholder="搜索">
            </form>
          </search>
          <button type="button" class="btn btn-link text-decoration-none" id="search-cancel">取消</button>
        </div>
      </header>
      <!-- #topbar-wrapper -->

      <div class="row flex-grow-1">
      
      <main aria-label="Main Content" class="col-12 col-lg-11 col-xl-9 px-md-4 pb-5">
