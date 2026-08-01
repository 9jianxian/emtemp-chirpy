// ============================================================
// 主脚本 – 包含：
//   1. 页面交互增强（回到顶部、工具提示、侧边栏切换、搜索）
//   2. 模式切换（通过 mode-toggle.js）
//   3. 图片与表格增强（自适应表格、图片弹出）
//   4. 目录生成（TOC）
//   5. 懒加载与性能优化（图片懒加载）
//   6. 评论 UBB 功能（加粗、颜色、链接、图片等）
//   7. 评论回复交互（移植自 Emlog 默认模板的 common_tpl.js）
//   8. 日历动态生成（年月在上方，圆形高亮当前日期）
//   9. 时间生命进度条（今日/本周/本月/今年）(移植自 边栏时间倒计时插件)
//   10. Mermaid图表渲染
// 依赖：bootstrap.js, jquery.js, magnific_popup.js, tocbot.js, mode-toggle.js,（header.php 引用： mermaid.min.js + prism.js）
// ============================================================

import modeToggle from "./mode-toggle.js";
import { T as Tooltip, b as bootstrap } from "./bootstrap.js";
import { r as requireJquery, g as getDefaultExportFromCjs } from "./jquery.js";
import "./magnific_popup.js";
import { t as tocbot } from "./tocbot.js";

/**
 *  Prism.js 显示行号
 *
 ***/
Prism.hooks.add("before-sanity-check", function (env) {
  if (!env.element.classList.contains("line-numbers") && env.code) {
    env.element.classList.add("line-numbers");
  }
});

// ---------- jQuery 初始化 ----------
const jqueryExports = requireJquery();
const $ = /* @__PURE__ */ getDefaultExportFromCjs(jqueryExports);

// ============================================================
// 1. 页面交互增强
// ============================================================

// 1.1 回到顶部
function back2top() {
  const $window = $(window);
  const $btn = $("#back-to-top");
  $window.on("scroll", () => {
    if ($window.scrollTop() > 50) {
      $btn.fadeIn();
    } else {
      $btn.fadeOut();
    }
  });
  $btn.on("click", () => {
    $window.scrollTop(0);
  });
}

// 1.2 工具提示
function loadTooptip() {
  const tooltipTriggerList = document.querySelectorAll(
    '[data-bs-toggle="tooltip"]',
  );
  [...tooltipTriggerList].map(
    (tooltipTriggerEl) => new Tooltip(tooltipTriggerEl),
  );
}

// 1.3 侧边栏切换
const $body = $("body");
const ATTR_DISPLAY = "sidebar-display";

class SidebarUtil {
  static isExpanded = false;
  static toggle() {
    if (SidebarUtil.isExpanded === false) {
      $body.attr(ATTR_DISPLAY, "");
    } else {
      $body.removeAttr(ATTR_DISPLAY);
    }
    SidebarUtil.isExpanded = !SidebarUtil.isExpanded;
  }
}

function sidebarExpand() {
  $("#sidebar-trigger").on("click", SidebarUtil.toggle);
  $("#mask").on("click", SidebarUtil.toggle);
}

// 1.4 搜索触发（增强：侧边栏收起时自动展开）
function displaySearch() {
  
  // 判断侧边栏是否收起（通过 body 属性判断）
  const isSidebarCollapsed = typeof $body.attr(ATTR_DISPLAY) === 'undefined';
  //当点击搜索框时
  $("#search-trigger").on("click", function () {
  
    // 如果侧边栏是收起状态
    if (isSidebarCollapsed) {
      $('#sidebar-trigger').addClass('d-none');
      $('#topbar-title').addClass('d-none');
      $('#search-trigger').addClass('d-none');
      $('#search').addClass('d-flex input-focus');
      $('#search-cancel').addClass('d-block');
      $('.row').addClass('d-none');
      $('#search-result-wrapper').removeClass('d-none');

    }

 });
 //当点击取消按钮时
 $("#search-cancel").on("click", function () {

  // 如果侧边栏是收起状态
    if (isSidebarCollapsed) {
      $('#sidebar-trigger').removeClass('d-none');
      $('#topbar-title').removeClass('d-none');
      $('#search-trigger').removeClass('d-none');
      $('#search').removeClass('d-flex input-focus');
      $('#search-cancel').removeClass('d-block');
      $('.row').removeClass('d-none');
      $('#search-result-wrapper').addClass('d-none');
    }

 });


}

function initTopbar() {
  displaySearch();
}
//左侧栏点击高亮
function activeSidebar() {
  const navLinks = document.querySelectorAll("#sidebar .nav-item");
  const { href } = window.location;
  for (let i = 0; i < navLinks.length; i++) {
    const navLink = navLinks[i];
    const navLinkHref = navLink.querySelector("a")?.href;
    if (navLinkHref === href) {
      navLink.classList.add("active");
    }
  }
}

// ============================================================
// 2. 模式切换（通过 mode-toggle.js）
// ============================================================

function initModeToggle() {
  const $toggleElem = $(".mode-toggle");
  if ($toggleElem.length === 0) return;
  $toggleElem.off().on("click", function (e) {
    modeToggle.flipMode();
    $(this).trigger("blur");
    MermaidTool.refreshMermaid();
  });
}

function initSidebar() {
  initModeToggle();
  sidebarExpand();
}

// ============================================================
// 3. 图片与表格增强
// ============================================================

// 3.1 表格自适应包装
function addClassToTable() {
  const tables = document.querySelectorAll(".content table");
  tables.forEach((table) => {
    const wrapper = document.createElement("div");
    wrapper.classList.add("table-wrapper");
    wrapper.style.textAlign = "center";
    table.parentNode.insertBefore(wrapper, table);
    wrapper.appendChild(table);
  });
}

// 3.2 图片弹出（Magnific Popup）
function setWidth(img, anchorElement) {
  if (img.getAttribute("width"))
    anchorElement.style.width = img.getAttribute("width");
  if (img.getAttribute("height"))
    anchorElement.style.height = img.getAttribute("height");
  img.removeAttribute("width");
  img.removeAttribute("height");
}

function preImg() {
  const imgSelector = ".content p img";
  const images = document.querySelectorAll(imgSelector);
  images.forEach((img) => {
    let anchorElement = document.createElement("a");
    let divElement = document.createElement("div");
    anchorElement.setAttribute("href", img.getAttribute("src"));
    anchorElement.classList.add("popup");
    anchorElement.classList.add("img-link");
    setWidth(img, anchorElement);
    img.parentNode.insertBefore(divElement, img);
    divElement.appendChild(anchorElement);
    anchorElement.appendChild(img);
  });
}

function imgPopup() {
  preImg();
  if ($(".popup").length <= 0) return;
  $(".popup").magnificPopup({
    type: "image",
    closeOnContentClick: true,
    showCloseBtn: false,
    zoom: {
      enabled: true,
      duration: 300,
      easing: "ease-in-out",
    },
  });
}

// ============================================================
// 4. 目录生成（TOC）
// ============================================================

const DEFAULT_START_LEVEL = 2;
const DEFAULT_END_LEVEL = 4;
const DEFAULT_COLLAPSE_DEPTH = 6;

function readLevel(value, fallback, min, max) {
  const level = parseInt(value, 10);
  if (isNaN(level) || level < min || level > max) {
    return fallback;
  }
  return level;
}

function toc() {
  const tocElement = document.querySelector("#toc");
  if (!tocElement) return;

  const config = window.TOC_CONFIG || {};

  const startLevel =
    config.startLevel !== undefined
      ? config.startLevel
      : readLevel(tocElement.dataset.tocStartLevel, DEFAULT_START_LEVEL, 1, 6);

  const endLevel =
    config.endLevel !== undefined
      ? config.endLevel
      : readLevel(tocElement.dataset.tocEndLevel, DEFAULT_END_LEVEL, 1, 6);

  const collapseDepth =
    config.collapseDepth !== undefined
      ? config.collapseDepth
      : readLevel(
          tocElement.dataset.tocCollapseDepth,
          DEFAULT_COLLAPSE_DEPTH,
          0,
          6,
        );

  if (startLevel > endLevel) endLevel = startLevel;

  const levels = [];
  for (let level = startLevel; level <= endLevel; level++) {
    levels.push(`h${level}`);
  }
  const headingSelector = levels.join(", ");
  const contentSelector = levels.map((tag) => `.content ${tag}`).join(", ");

  if (document.querySelector(contentSelector)) {
    tocbot.init({
      tocSelector: "#toc",
      contentSelector: ".content",
      ignoreSelector: "[data-toc-skip]",
      headingSelector,
      collapseDepth,
      orderedList: false,
      scrollSmooth: false,
    });
  }
}
// ============================================================
// 5. 懒加载与性能优化（图片懒加载）
// ============================================================

function stopShimmer($node) {
  $node.parent().removeClass("shimmer");
}

function imgLazy() {
  const $images = $("main img[data-src]");
  if ($images.length <= 0) return;

  document.addEventListener("lazyloaded", function (e) {
    stopShimmer($(e.target));
  });

  $images.each(function () {
    if ($(this).hasClass("ls-is-cached")) {
      stopShimmer($(this));
    }
  });
}

// ============================================================
// 6. 评论 UBB 功能
// ============================================================

function initCommentForm(container) {
  const root =
    typeof container === "string"
      ? document.querySelector(container)
      : container;
  if (!root) {
    console.error("❌ 评论表单容器未找到");
    return;
  }
  //console.log("✅ 评论容器已找到");

  const textarea = root.querySelector("#comment");
  const previewDiv = root.querySelector("#preview-content");
  const toggleBtn = root.querySelector("#preview-toggle-btn");
  // 取消回复按钮交由 initCommentReply 处理，此处不再绑定
  // const cancelBtn = root.querySelector('#cancel-reply');
  const colorMenu = root.querySelector("#colorMenu");
  const colorToggle = root.querySelector("#colorToggle");

  const inputModal = document.getElementById("inputModal");
  const modalInput = document.getElementById("modalInput");
  const modalTitle = document.getElementById("inputModalLabel");
  const modalLabel = document.getElementById("inputModalLabelText");
  const modalConfirmBtn = document.getElementById("modalConfirmBtn");

  let isPreview = false;
  let originalValue = "";
  let currentModalContext = null;
  let currentTriggerButton = null;

  // ---------- 修复 aria-hidden 警告 ----------
  if (inputModal) {
    inputModal.addEventListener("hide.bs.modal", function () {
      const focused = document.activeElement;
      if (focused && inputModal.contains(focused)) {
        focused.blur();
      }
    });
  }

  const colors = [
    { name: "Black", value: "black" },
    { name: "White", value: "white" },
    { name: "Red", value: "red" },
    { name: "Green", value: "green" },
    { name: "Blue", value: "blue" },
    { name: "Yellow", value: "yellow" },
    { name: "Purple", value: "purple" },
    { name: "Orange", value: "orange" },
    { name: "Pink", value: "pink" },
    { name: "Gray", value: "gray" },
    { name: "Silver", value: "silver" },
    { name: "Maroon", value: "maroon" },
    { name: "Lime", value: "lime" },
    { name: "Navy", value: "navy" },
    { name: "Teal", value: "teal" },
    { name: "Fuchsia", value: "fuchsia" },
  ];

  // ---------- 生成颜色菜单 ----------
  if (colorMenu) {
    function buildColorMenu() {
      colorMenu.innerHTML = "";
      colors.forEach((c) => {
        const li = document.createElement("li");
        li.className = "color-option dropdown-item";
        li.dataset.color = c.value;
        li.style.cssText =
          "cursor: pointer; display: flex; align-items: center; gap: 8px;";
        li.innerHTML = `
          <span style="display:inline-block; width:20px; height:20px; background:${c.value}; border-radius:3px; ${c.value === "white" || c.value === "silver" || c.value === "yellow" ? "border:1px solid #ccc;" : ""}"></span>
          <span>${c.name}</span>
        `;
        li.addEventListener("click", function (e) {
          e.stopPropagation();
          const color = this.dataset.color;
          if (color) {
            insertTag(`[color=${color}]`, "[/color]", color);
            if (colorToggle) {
              const dropdown = bootstrap.Dropdown.getInstance(colorToggle);
              if (dropdown) dropdown.hide();
              else {
                colorToggle.classList.remove("show");
                colorMenu.classList.remove("show");
              }
            }
            if (colorToggle) colorToggle.focus();
          }
        });
        colorMenu.appendChild(li);
      });
    }
    buildColorMenu();
    if (colorToggle && !bootstrap.Dropdown.getInstance(colorToggle)) {
      new bootstrap.Dropdown(colorToggle);
    }
    //console.log("🎨 颜色菜单已生成");
  }

  // ---------- UBB 解析 ----------
  function parseUBB(text) {
    let html = text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    html = html.replace(/\[b\](.*?)\[\/b\]/g, "<strong>$1</strong>");
    html = html.replace(
      /\[color=([^\]]+)\](.*?)\[\/color\]/g,
      '<span style="color:$1;">$2</span>',
    );
    html = html.replace(
      /\[url\](.*?)\[\/url\]/g,
      '<a href="$1" target="_blank" rel="nofollow">$1</a>',
    );
    html = html.replace(
      /\[img\](.*?)\[\/img\]/g,
      '<img src="$1" alt="图片" style="max-width:100%;max-height:200px;">',
    );
    html = html.replace(/\n/g, "<br>");
    return html;
  }

  // ---------- 插入标签 ----------
  function insertTag(openTag, closeTag, placeholder, ignoreSelection = false) {
    if (isPreview) {
      console.warn("⛔ 预览模式下禁止编辑");
      return;
    }
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = ignoreSelection
      ? ""
      : textarea.value.substring(start, end);
    const insert = selected || placeholder || "";
    const before = textarea.value.substring(0, start);
    const after = textarea.value.substring(end);
    let newContent, cursor;
    if (selected && !ignoreSelection) {
      newContent = before + openTag + selected + closeTag + after;
      cursor = start + openTag.length + selected.length + closeTag.length;
    } else {
      newContent = before + openTag + insert + closeTag + after;
      cursor = start + openTag.length + insert.length;
    }
    textarea.value = newContent;
    textarea.focus();
    textarea.setSelectionRange(cursor, cursor);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  }

  // ---------- 显示模态框 ----------
  function showModal(context, triggerBtn) {
    if (!inputModal) {
      console.error("❌ 模态框 #inputModal 不存在");
      return;
    }
    currentModalContext = context;
    currentTriggerButton = triggerBtn;
    if (context === "url") {
      modalTitle.textContent = "插入链接";
      modalLabel.textContent = "请输入链接地址：";
      modalInput.placeholder = "http://example.com";
      modalInput.value = "";
    } else if (context === "img") {
      modalTitle.textContent = "插入图片";
      modalLabel.textContent = "请输入图片地址：";
      modalInput.placeholder = "http://example.com/image.jpg";
      modalInput.value = "";
    }
    const modalInstance = new bootstrap.Modal(inputModal);
    modalInstance.show();
    setTimeout(() => modalInput.focus(), 300);
  }

  // ---------- 模态框隐藏后焦点恢复 ----------
  if (inputModal) {
    inputModal.addEventListener("hidden.bs.modal", function () {
      if (currentTriggerButton) {
        currentTriggerButton.focus();
        currentTriggerButton = null;
      }
    });
  }

  // ---------- 模态框确认事件 ----------
  if (modalConfirmBtn && inputModal) {
    modalConfirmBtn.addEventListener("click", function () {
      const value = modalInput.value.trim();
      if (!value) {
        alert("请输入内容");
        return;
      }
      if (currentModalContext === "url") {
        insertTag("[url]", "[/url]", value, true);
      } else if (currentModalContext === "img") {
        insertTag("[img]", "[/img]", value, true);
      }
      const modalInstance = bootstrap.Modal.getInstance(inputModal);
      if (modalInstance) modalInstance.hide();
    });
  }

  // ---------- 工具栏按钮 ----------
  const ubbBtns = root.querySelectorAll(".ubb-btn");
  ubbBtns.forEach((btn) => {
    btn.addEventListener("click", function () {
      const tag = this.dataset.tag;
      switch (tag) {
        case "b":
          insertTag("[b]", "[/b]", "粗体文本");
          break;
        case "url":
          showModal("url", this);
          break;
        case "img":
          showModal("img", this);
          break;
        default:
          break;
      }
    });
  });

  // ---------- 预览切换 ----------
  if (toggleBtn) {
    toggleBtn.addEventListener("click", togglePreview);
  }

  function togglePreview() {
    if (!textarea || !previewDiv) return;
    if (isPreview) {
      textarea.style.display = "block";
      previewDiv.style.display = "none";
      textarea.value = originalValue;
      toggleBtn.innerHTML = '<i class="fas fa-eye"></i> 预览';
      isPreview = false;
    } else {
      originalValue = textarea.value;
      const rendered = parseUBB(originalValue);
      if (!originalValue.trim()) {
        previewDiv.innerHTML = '<span class="text-muted">（暂无内容）</span>';
      } else {
        previewDiv.innerHTML = rendered;
      }
      textarea.style.display = "none";
      previewDiv.style.display = "block";
      toggleBtn.innerHTML = '<i class="fas fa-times"></i> 取消预览';
      isPreview = true;
    }
  }

  // ---------- 提交前退出预览 ----------
  const form = root.querySelector("#commentform");
  if (form) {
    form.addEventListener("submit", function () {
      if (isPreview) togglePreview();
    });
  }

  //console.log("✅ 评论UBB功能已初始化（链接/图片直接替换选区）");
}

// ============================================================
// 7. 评论回复交互（移植自 Emlog 默认模板的 common_tpl.js）
// ============================================================

let replyBtn = null;

function toggleCommentInput($t) {
  const $ele = $t.parent().parent();
  const getpid = $ele.parent().attr("id");
  const $com_board = $("#comment-post");
  const currentPid = $("#comment-pid").attr("value") || "0";

  if (currentPid === "0") {
    $ele.append($com_board);
    $("#comment-pid").attr("value", getpid);
    $("#comment-form-container").addClass("com-bottom");
    replyBtn = $t;
    $t.hide();
    $("#cancel-reply").show();
  } else if (currentPid === getpid) {
    cancelReply();
  } else {
    restoreReplyBtn();
    $ele.append($com_board);
    $("#comment-pid").attr("value", getpid);
    $("#comment-form-container").addClass("com-bottom");
    replyBtn = $t;
    $t.hide();
    $("#cancel-reply").show();
  }
}

function restoreReplyBtn() {
  if (replyBtn && replyBtn.length) {
    replyBtn.show();
  }
  replyBtn = null;
}

function cancelReply() {
  $("#comment-pid").attr("value", "0");
  $("#comment-form-container")
    .append($("#comment-post"))
    .removeClass("com-bottom");
  $("#cancel-reply").hide();
  restoreReplyBtn();
}

function initCommentReply() {
  // 绑定回复按钮点击事件
  $(document).on("click", ".com-reply", function () {
    toggleCommentInput($(this));
  });

  // 绑定取消回复按钮
  $(document).on("click", "#cancel-reply", function () {
    cancelReply();
  });
}
// ============================================================
// 8. 日历动态生成（年月在上方，圆形高亮当前日期）
// ============================================================

function initCalendar(containerSelector) {
  const container = document.querySelector(containerSelector || '#calendar-widget');
  if (!container) {
    //console.warn('⚠️ 日历容器未找到，请检查选择器');
    return;
  }

  const tbody = container.querySelector('tbody');
  const titleDiv = container.querySelector('.fw-semibold.mb-2');
  if (!tbody) return;

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-11
  const today = now.getDate();

  const firstDay = new Date(year, month, 1).getDay(); // 0=周日
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // 生成日期数组（包含上月、本月、下月）
  const days = [];
  // 上月填充
  const prevMonthDays = new Date(year, month, 0).getDate();
  for (let i = firstDay - 1; i >= 0; i--) {
    days.push({ day: prevMonthDays - i, currentMonth: false });
  }
  // 本月
  for (let i = 1; i <= daysInMonth; i++) {
    days.push({ day: i, currentMonth: true });
  }
  // 下月填充至6行（42格）
  const remaining = 42 - days.length;
  for (let i = 1; i <= remaining; i++) {
    days.push({ day: i, currentMonth: false });
  }

  // 构建表格行
  let html = '';
  for (let i = 0; i < days.length; i += 7) {
    html += '<tr>';
    for (let j = 0; j < 7; j++) {
      const d = days[i + j];
      if (d) {
        let cls = d.currentMonth ? '' : 'text-muted';
        let content = d.day;
        // 高亮今天的日期（圆形样式）
        if (d.currentMonth && d.day === today) {
          // 使用模板中的样式：bg-primary text-white rounded-circle d-inline-block，固定宽高2rem，行高2rem
          cls += ' bg-primary text-white rounded-circle d-inline-block';
          // 为了保持单元格内居中，我们将内容包裹在 span 中
          content = `<span class="${cls.trim()}" style="width: 2rem; height: 2rem; line-height: 2rem; text-align: center;">${d.day}</span>`;
          // 外层 td 不再加类，以免干扰
          html += `<td>${content}</td>`;
          continue;
        }
        // 非高亮日期直接输出
        html += `<td class="${cls.trim()}align-middle">${content}</td>`;
      } else {
        html += '<td></td>';
      }
    }
    html += '</tr>';
  }
  tbody.innerHTML = html;

  // 更新年月标题（表格上方的 div.fw-semibold.mb-2）
  if (titleDiv) {
    const monthNames = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
    titleDiv.textContent = `${year}年 ${monthNames[month]}`;
  }
}

// ============================================================
// 9. 时间生命进度条（今日/本周/本月/今年）(移植自 边栏时间倒计时插件)
// ============================================================

function initTimelife(containerSelector) {
  // 默认容器选择器，可自定义
  const selector = containerSelector || '.joe_aside__item.timelife .joe_aside__item-contain';
  const $container = $(selector);
  if (!$container.length) {
    //console.warn('⚠️ 时间生命容器未找到，请检查选择器');
    return;
  }

  // 计算各时间段数据
  const timelife = [
    { title: '今日已经过去', endTitle: '小时', num: 0, percent: 0 },
    { title: '本周已过去', endTitle: '天', num: 0, percent: 0 },
    { title: '本月已过去', endTitle: '天', num: 0, percent: 0 },
    { title: '今年已过去', endTitle: '个月', num: 0, percent: 0 }
  ];

  // 今日
  {
    const nowDate = +new Date();
    const todayStartDate = new Date(new Date().toLocaleDateString()).getTime();
    const todayPassHours = (nowDate - todayStartDate) / 1000 / 60 / 60;
    const todayPassHoursPercent = (todayPassHours / 24) * 100;
    timelife[0].num = parseInt(todayPassHours);
    timelife[0].percent = Math.min(100, parseInt(todayPassHoursPercent));
  }

  // 本周
  {
    const weeks = { 0: 7, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6 };
    const weekDay = weeks[new Date().getDay()];
    const weekDayPassPercent = (weekDay / 7) * 100;
    timelife[1].num = parseInt(weekDay);
    timelife[1].percent = Math.min(100, parseInt(weekDayPassPercent));
  }

  // 本月
  {
    const year = new Date().getFullYear();
    const date = new Date().getDate();
    const month = new Date().getMonth() + 1;
    const monthAll = new Date(year, month, 0).getDate();
    const monthPassPercent = (date / monthAll) * 100;
    timelife[2].num = date;
    timelife[2].percent = Math.min(100, parseInt(monthPassPercent));
  }

  // 今年
  {
    const month = new Date().getMonth() + 1;
    const yearPass = (month / 12) * 100;
    timelife[3].num = month;
    timelife[3].percent = Math.min(100, parseInt(yearPass));
  }

  // 根据百分比获取进度条颜色类
  function getProgressColor(percent) {
    if (percent < 30) return 'bg-success';
    if (percent < 60) return 'bg-info';
    if (percent < 80) return 'bg-warning';
    return 'bg-danger';
  }

  // 构建 HTML
  let htmlStr = '';
  timelife.forEach((item) => {
    const percent = item.percent;
    const colorClass = getProgressColor(percent);
    htmlStr += `
      <div class="mb-3">
        <div class="d-flex justify-content-between small mb-1">
          <span>${item.title} <strong>${item.num}</strong> ${item.endTitle}</span>
          <span class="text-muted">${percent}%</span>
        </div>
        <div class="progress" style="height: 0.6rem;">
          <div class="progress-bar ${colorClass} progress-bar-striped progress-bar-animated" 
               role="progressbar" 
               style="width: ${percent}%;" 
               aria-valuenow="${percent}" 
               aria-valuemin="0" 
               aria-valuemax="100">
          </div>
        </div>
      </div>
    `;
  });

  $container.html(htmlStr);
}
// ============================================================
// 10. Mermaid图表渲染
// ============================================================

const MermaidTool = {
    timer: null,
    modalElement: null,
    modalState: { scale: 1, panX: 0, panY: 0, isPanning: false, startX: 0, startY: 0 },
    pinchState: { dist: 0, baseScale: 1 },

    isDarkMode() {
        return document.documentElement.getAttribute("data-mode") === "dark";
    },

    getConfig() {
        return {
            startOnLoad: false,
            theme: this.isDarkMode() ? "dark" : "default",
            securityLevel: "loose",
            fontFamily: "system-ui, -apple-system, sans-serif",
            flowchart: { useMaxWidth: true }
        };
    },

    initBlocks() {
        $("code.language-mermaid").each(function () {
            const $code = $(this);
            if ($code.data("mermaid-init")) return;
            const $pre = $code.parent();
            const source = $code.text().trim();
            if (!source) return;
            $code.data("mermaid-init", true);
            $pre.css("display", "none");
            $pre.after('<div class="mermaid-view"></div>');
        });
    },

    refreshMermaid() {
        const self = this;
        clearTimeout(self.timer);
        self.timer = setTimeout(async () => {
            self.initBlocks();
            $(".mermaid-view").empty();
            mermaid.initialize(self.getConfig());
            $("code.language-mermaid").each(async function () {
                const $code = $(this);
                const source = $code.text().trim();
                if (!source) return;
                const id = "mermaid_" + Math.random().toString(36).slice(2);
                try {
                    const { svg } = await mermaid.render(id, source);
                    $code.parent().next(".mermaid-view").html(svg);
                } catch (e) {
                    console.warn("Mermaid render failed:", e);
                    $code.parent().next(".mermaid-view").html(
                        '<p style="color:red;">Chart render failed</p>'
                    );
                }
            });
        }, 60);
    },

    // ========= 弹窗 =========
    getModal() {
        if (!this.modalElement) this.modalElement = document.getElementById("mermaid-modal-box");
        if (!this.modalElement) {
            this.modalElement = this.buildModal();
            this.attachModalEvents();
        }
        return this.modalElement;
    },

    buildModal() {
        const d = document;
        const container = d.createElement("div");
        container.className = "mermaid-modal";
        container.id = "mermaid-modal-box";
        container.innerHTML = `
            <div class="mermaid-modal-viewport">
                <button class="mermaid-modal-close" title="关闭">✖</button>
                <div class="mermaid-modal-canvas"></div>
                <div class="mermaid-modal-zoom">
                    <button class="zoom-out" title="缩小">−</button>
                    <span class="zoom-level">100%</span>
                    <button class="zoom-in" title="放大">+</button>
                    <button class="zoom-reset" title="重置视图">⟲</button>
                </div>
                <div class="mermaid-modal-tip">滚轮缩放 · 拖拽移动图表</div>
            </div>`;
        d.body.appendChild(container);
        return container;
    },

    // 关闭弹窗的通用方法
    closeModal() {
        if (!this.modalElement) return;
        document.body.style.overflow = "";
        this.modalElement.classList.remove("show");
    },

    attachModalEvents() {
        const self = this;
        const modal = this.modalElement;
        if (!modal) return;

        // 关闭事件：点击遮罩层、关闭按钮（同时支持 click 和 touchend，避免移动端延迟）
        const closeHandler = (e) => {
            // 允许点击遮罩层或关闭按钮关闭
            if (e.target === modal || e.target.closest(".mermaid-modal-close")) {
                e.stopPropagation();
                self.closeModal();
            }
        };
        modal.addEventListener("click", closeHandler);
        modal.addEventListener("touchend", closeHandler);

        // 禁止默认滚动（在遮罩层上）
        modal.addEventListener("wheel", e => e.preventDefault(), { passive: false });

        // ESC 键关闭
        document.addEventListener("keydown", e => {
            if (e.key === "Escape" && modal.classList.contains("show")) {
                self.closeModal();
            }
        });

        const canvas = modal.querySelector(".mermaid-modal-canvas");
        const zoomLbl = modal.querySelector(".zoom-level");
        if (!canvas || !zoomLbl) return;

        // 缩放时解除 CSS 限制
        const ensureNoLimit = () => {
            const svg = canvas.querySelector("svg");
            if (svg) {
                svg.style.maxWidth = "none";
                svg.style.maxHeight = "none";
            }
        };

        // 滚轮缩放
        canvas.addEventListener("wheel", e => {
            e.preventDefault();
            ensureNoLimit();
            const rect = canvas.getBoundingClientRect();
            const cx = e.clientX - rect.left;
            const cy = e.clientY - rect.top;
            const delta = e.deltaY > 0 ? -0.1 : 0.1;
            self.zoomAt(canvas, cx, cy, delta, zoomLbl);
        }, { passive: false });

        // 拖拽平移
        canvas.addEventListener("pointerdown", e => {
            if (self.pinchState.dist > 0) return;
            self.modalState.isPanning = true;
            self.modalState.startX = e.clientX - self.modalState.panX;
            self.modalState.startY = e.clientY - self.modalState.panY;
            canvas.setPointerCapture(e.pointerId);
        });
        canvas.addEventListener("pointermove", e => {
            if (!self.modalState.isPanning) return;
            self.modalState.panX = e.clientX - self.modalState.startX;
            self.modalState.panY = e.clientY - self.modalState.startY;
            self.applyTransform(canvas, zoomLbl);
        });
        const stopPan = () => { self.modalState.isPanning = false; };
        canvas.addEventListener("pointerup", stopPan);
        canvas.addEventListener("pointercancel", stopPan);

        // 双指捏合
        canvas.addEventListener("touchstart", e => {
            if (e.touches.length === 2) {
                self.modalState.isPanning = false;
                const dx = e.touches[0].clientX - e.touches[1].clientX;
                const dy = e.touches[0].clientY - e.touches[1].clientY;
                self.pinchState.dist = Math.hypot(dx, dy);
                self.pinchState.baseScale = self.modalState.scale;
                ensureNoLimit();
            }
        }, { passive: true });
        canvas.addEventListener("touchmove", e => {
            if (e.touches.length !== 2) return;
            e.preventDefault();
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            const dist = Math.hypot(dx, dy);
            const ratio = dist / self.pinchState.dist;
            const target = Math.min(Math.max(self.pinchState.baseScale * ratio, 0.25), 5);
            const delta = target / self.modalState.scale - 1;
            if (Math.abs(delta) < 0.001) return;
            const rect = canvas.getBoundingClientRect();
            const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
            const cy = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;
            self.zoomAt(canvas, cx, cy, delta, zoomLbl);
        }, { passive: false });
        canvas.addEventListener("touchend", () => { self.pinchState.dist = 0; });

        // 工具栏按钮
        modal.querySelector(".zoom-in").addEventListener("click", () => {
            ensureNoLimit();
            const rect = canvas.getBoundingClientRect();
            self.zoomAt(canvas, rect.width / 2, rect.height / 2, 0.15, zoomLbl);
        });
        modal.querySelector(".zoom-out").addEventListener("click", () => {
            ensureNoLimit();
            const rect = canvas.getBoundingClientRect();
            self.zoomAt(canvas, rect.width / 2, rect.height / 2, -0.15, zoomLbl);
        });
        modal.querySelector(".zoom-reset").addEventListener("click", () => {
            self.modalState.scale = 1;
            self.modalState.panX = 0;
            self.modalState.panY = 0;
            self.applyTransform(canvas, zoomLbl);
            const svg = canvas.querySelector("svg");
            if (svg) {
                svg.style.maxWidth = "90%";
                svg.style.maxHeight = "90%";
            }
        });
    },

    // 打开弹窗
    openModal(svgEl) {
        const modal = this.getModal();
        const vp = modal.querySelector(".mermaid-modal-viewport");
        const canvas = modal.querySelector(".mermaid-modal-canvas");
        const zoomLbl = modal.querySelector(".zoom-level");
        if (!vp || !canvas || !zoomLbl) return;

        const clone = svgEl.cloneNode(true);
        clone.style.maxWidth = "90%";
        clone.style.maxHeight = "90%";
        clone.style.display = "block";
        canvas.innerHTML = "";
        canvas.appendChild(clone);

        this.modalState.scale = 1;
        this.modalState.panX = 0;
        this.modalState.panY = 0;
        this.applyTransform(canvas, zoomLbl);

        document.body.style.overflow = "hidden";
        modal.classList.add("show");
        vp.classList.remove("loaded");
        requestAnimationFrame(() => vp.classList.add("loaded"));
    },

    zoomAt(cv, cx, cy, delta, zl) {
        const oldScale = this.modalState.scale;
        const newScale = Math.min(Math.max(oldScale + delta * oldScale, 0.25), 5);
        if (newScale === oldScale) return;
        this.modalState.panX = cx - (cx - this.modalState.panX) * (newScale / oldScale);
        this.modalState.panY = cy - (cy - this.modalState.panY) * (newScale / oldScale);
        this.modalState.scale = newScale;
        this.applyTransform(cv, zl);
    },

    applyTransform(cv, zl) {
        cv.style.transform = `translate(${this.modalState.panX}px, ${this.modalState.panY}px) scale(${this.modalState.scale})`;
        if (zl) zl.textContent = Math.round(this.modalState.scale * 100) + "%";
    },

    bindGlobalCapture() {
        const self = this;
        document.addEventListener("click", e => {
            const view = e.target.closest(".mermaid-view");
            if (!view) return;
            const svg = view.querySelector("svg");
            if (svg) self.openModal(svg);
        }, false);
    },

    init() {
        this.refreshMermaid();
        this.bindGlobalCapture();
    }
};


// ============================================================
// 初始化所有功能
// ============================================================

function init() {
  // 1. 页面交互
  back2top();
  loadTooptip();
  initSidebar();
  initTopbar();

  // 3. 图片与表格
  addClassToTable();
  imgPopup();

  // 4. 目录
  toc();

  // 5. 懒加载
  imgLazy();

  // 6. 评论 UBB（如果存在 #comment-container）
  const commentContainer = document.querySelector("#comment-form-container");
  if (commentContainer) {
    initCommentForm(commentContainer);
  }

  // 7. 评论回复交互（独立于 UBB，处理回复逻辑）
  initCommentReply();
  // 8. 日历（如果存在容器）
  initCalendar("#calendar-widget");
  // 9. 时间生命进度条（如果存在对应容器）
  initTimelife();  
  // 10. 左侧栏点击高亮
  activeSidebar();
  // 11. Mermaid 图表渲染
  MermaidTool.init();

}

// ===== Service Worker 注册 =====
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/content/templates/chirpy/js/sw.js')
      .then(reg =>{})
      .catch(err => {});
  });
}

// DOM 就绪后执行
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}

// 暴露全局（供其他脚本使用）
window.$ = $;
window.bootstrap = bootstrap;
