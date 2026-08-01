<?php
/**
 * 加密文章输入密码页面
 */
defined('EMLOG_ROOT') || exit('access denied!');
?>
<!doctype html>
<html lang="zh-cn">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>文章访问验证</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        :root {
            --bg-light: #f8f9fa;
            --card-light: #ffffff;
            --text-light: #1f2937;
            --border-light: #e5e7eb;
            --primary: #3b82f6;
            --primary-hover: #2563eb;

            --bg-dark: #0f1117;
            --card-dark: #1a1d26;
            --text-dark: #e5e7eb;
            --border-dark: #2d313a;
        }

        body {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            font-family: "system-ui", -apple-system, sans-serif;
            background: var(--bg-light);
            transition: background 0.3s ease;
        }

        /* 跟随系统明暗模式 */
        @media (prefers-color-scheme: dark) {
            body {
                background: var(--bg-dark);
            }
        }

        .pwd-card {
            width: 92%;
            max-width: 460px;
            padding: 48px 36px;
            border-radius: 20px;
            background: var(--card-light);
            border: 1px solid var(--border-light);
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.08);
            text-align: center;
            transition: all 0.3s ease;
        }

        @media (prefers-color-scheme: dark) {
            .pwd-card {
                background: var(--card-dark);
                border-color: var(--border-dark);
                box-shadow: 0 10px 40px rgba(0, 0, 0, 0.25);
            }
        }

        .pwd-icon {
            font-size: 48px;
            margin-bottom: 20px;
            opacity: 0.9;
        }

        .pwd-title {
            font-size: 24px;
            font-weight: 600;
            color: var(--text-light);
            margin-bottom: 12px;
        }

        .pwd-desc {
            font-size: 14px;
            color: #6b7280;
            margin-bottom: 32px;
        }

        @media (prefers-color-scheme: dark) {
            .pwd-title {
                color: var(--text-dark);
            }
            .pwd-desc {
                color: #9ca3af;
            }
        }

        .input-group {
            display: flex;
            gap: 12px;
            margin-bottom: 28px;
        }

        .input-group input {
            flex: 1;
            height: 46px;
            padding: 0 18px;
            border-radius: 12px;
            border: 1px solid var(--border-light);
            background: transparent;
            font-size: 15px;
            outline: none;
            transition: all 0.25s ease;
            color: var(--text-light);
        }

        .input-group input:focus {
            border-color: var(--primary);
            box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.15);
        }

        @media (prefers-color-scheme: dark) {
            .input-group input {
                border-color: var(--border-dark);
                color: var(--text-dark);
                background: rgba(255,255,255,0.03);
            }
        }

        .input-group button {
            width: 100px;
            height: 46px;
            border-radius: 12px;
            border: none;
            background: var(--primary);
            color: #fff;
            font-size: 15px;
            font-weight: 500;
            cursor: pointer;
            transition: all 0.25s ease;
        }

        .input-group button:hover {
            background: var(--primary-hover);
            transform: translateY(-2px);
            box-shadow: 0 4px 12px rgba(59, 130, 246, 0.25);
        }

        .back-link {
            display: inline-block;
            color: var(--primary);
            font-size: 14px;
            text-decoration: none;
            transition: 0.2s;
        }

        .back-link:hover {
            text-decoration: underline;
        }

        /* 手机适配 */
        @media (max-width: 400px) {
            .input-group {
                flex-direction: column;
            }
            .input-group button {
                width: 100%;
            }
        }
    </style>
</head>
<body>
    <div class="pwd-card">
        <div class="pwd-icon">🔐</div>
        <h2 class="pwd-title">文章访问验证</h2>
        <p class="pwd-desc">该内容已加密，请输入访问密码继续查看</p>

        <form action="" method="post">
            <div class="input-group">
                <input type="password" name="logpwd" placeholder="请输入访问密码" required autofocus>
                <button type="submit">确认</button>
            </div>
        </form>

        <a href="<?= BLOG_URL ?>" class="back-link">&larr; 返回网站首页</a>
    </div>
</body>
</html>