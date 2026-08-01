<?php
/**
 * 自定义404页面
 */
defined('EMLOG_ROOT') || exit('access denied!');

?>


<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>404 - 页面不存在</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
            font-family: system-ui, -apple-system, Microsoft Yahei, sans-serif;
        }

        body {
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            /* 纯暗黑底色 */
            background-color: rgb(27, 27, 30);
            color: #e5e7eb;
            text-align: center;
            padding: 20px;
        }

        /* 404数字悬浮动画 */
        .code {
            font-size: 120px;
            font-weight: 800;
            color: #6366f1;
            line-height: 1;
            letter-spacing: 8px;
            animation: float 3s ease-in-out infinite;
            text-shadow: 0 0 30px rgba(99, 102, 241, 0.2);
        }

        @keyframes float {
            0%,100% {transform: translateY(0);}
            50% {transform: translateY(-10px);}
        }

        .title {
            font-size: 28px;
            margin: 20px 0 12px;
            color: #f3f4f6;
            font-weight: 600;
        }

        .desc {
            color: #9ca3af;
            font-size: 16px;
            max-width: 450px;
            line-height: 1.8;
            margin-bottom: 36px;
        }

        /* 暗黑风格按钮 */
        .btn {
            padding: 13px 36px;
            background-color: #1f2937;
            color: #e5e7eb;
            border: 1px solid #374151;
            border-radius: 50px;
            text-decoration: none;
            font-weight: 500;
            transition: all 0.3s ease;
        }

        .btn:hover {
            background-color: #6366f1;
            border-color: #6366f1;
            color: #fff;
            transform: translateY(-3px);
            box-shadow: 0 10px 30px rgba(99, 102, 241, 0.25);
        }

        /* 适配手机端 */
        @media (max-width: 480px) {
            .code {
                font-size: 80px;
            }
            .title {
                font-size: 22px;
            }
        }
    </style>
</head>
<body>
    <div class="code">404</div>
    <h1 class="title">页面走丢了</h1>
    <p class="desc">抱歉！你访问的页面不存在、已被移除或链接地址有误，请返回首页重新浏览。</p>
    <a href="/" class="btn">返回首页</a>
</body>
</html>