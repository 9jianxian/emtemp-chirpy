<?php if (!defined('EMLOG_ROOT')) { exit('error!'); } ?>
<form id="ch-password" method="post" action="<?= ch_e(Url::log($logid)) ?>">
    <label for="ch-logpwd"><i class="fas fa-lock fa-fw me-1" aria-hidden="true"></i> 文章密码</label>
    <div>
        <input id="ch-logpwd" type="password" name="logpwd" autocomplete="current-password" enterkeyhint="go" required>
        <button type="submit">访问文章</button>
    </div>
</form>
