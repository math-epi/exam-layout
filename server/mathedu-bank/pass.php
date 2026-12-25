<?php
// © math.epi
// 信裡的連結打開的頁面。按下按鈕才換密碼：有些信箱會先自動打開連結檢查，不能一打開就用掉。$api 由 mathedu-bank.php 給。
if (!defined('ABSPATH')) exit;
?><!DOCTYPE html>
<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>線上題庫：拿新密碼</title>
<style>
body{margin:0;background:#f3f6fb;color:#1d2327;font:17px/1.75 -apple-system,"PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif}
main{max-width:520px;margin:8vh auto;padding:28px;background:#fff;border-radius:12px;box-shadow:0 4px 24px rgba(20,40,80,.12);box-sizing:border-box}
h1{margin:0 0 8px;font-size:22px;color:#1f4e8c}p{margin:10px 0}button{padding:10px 20px;border:1px solid #1f4e8c;border-radius:8px;background:#1f4e8c;color:#fff;font:inherit;cursor:pointer}button:disabled{opacity:.6}
button:focus-visible,a:focus-visible{outline:3px solid #8bb8f0;outline-offset:2px}
.pass{display:block;margin:12px 0;padding:14px;border-radius:8px;background:#eef4fb;font:700 26px/1.4 ui-monospace,Menlo,Consolas,monospace;text-align:center;user-select:all;overflow-wrap:anywhere}
.hint{color:#50575e;font-size:15px}.bad{color:#b32d2e}[hidden]{display:none}
@media(max-width:560px){main{margin:0;min-height:100vh;border-radius:0}}
</style></head><body><main>
<h1>線上題庫：拿新密碼</h1>
<div id="ask"><p>按下按鈕會產生一組新密碼，只有你看得到，管理題庫的人也看不到。舊密碼會同時失效，已經登入的電腦要用新密碼重新登入。</p><p><button id="go">顯示我的新密碼</button></p></div>
<p id="err" class="bad" role="alert"></p>
<div id="got" hidden><p>帳號「<b id="name"></b>」的新密碼：</p><code class="pass" id="pass"></code><p><button id="copy">複製密碼</button> <span id="st" role="status" class="hint"></span></p>
<p>密碼只顯示這一次，請現在存好。忘記了可以在登入畫面按「忘記密碼？」再拿一組。</p><p id="more" class="hint"></p>
<p>接著打開<a href="https://math-epi.github.io/exam-layout/">考卷排版工作台</a>，按「掛載題庫」，再按「線上題庫…」登入。</p></div>
</main><script>
(() => {
  const $ = i => document.getElementById(i), api = <?php echo $api; ?>, code = location.hash.slice(1);
  const why = {link: '這個連結已經用過或過期了。請到登入畫面按「忘記密碼？」再寄一次，或請給你帳號的人重寄。', off: '這個帳號已經停用，請向給你帳號的人詢問。', many: '這個帳號用過的裝置太多，已經暫停，請向給你帳號的人詢問。', expired: '這個帳號已經過了使用期限，請向給你帳號的人詢問。'};
  if (!/^[0-9a-f]{40}$/.test(code)) { $('ask').hidden = true; $('err').textContent = '連結不完整，請從信裡重新打開。'; return; }
  $('go').onclick = async () => {
    $('go').disabled = true; $('err').textContent = ''; let d;
    try { d = await (await fetch(api, {method: 'POST', credentials: 'omit', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify({op: 'reset', code, dev: 'mail', ua: ''})})).json(); }
    catch (e) { $('err').textContent = '連不到網站，請確認網路後再按一次。'; $('go').disabled = false; return; }
    if (!d.ok) { $('err').textContent = why[d.why] || '暫時有問題，請稍後再試。'; $('ask').hidden = !!why[d.why]; $('go').disabled = false; return; }
    history.replaceState(null, '', location.pathname + location.search);
    $('ask').hidden = true; $('got').hidden = false; $('name').textContent = d.name; $('pass').textContent = d.pass;
    $('more').textContent = (d.expires ? '使用期限到 ' + d.expires.split('-').map(Number).join('/') + '，當天仍可使用。' : '') + (d.open ? '' : '線上題庫還沒有開放，開放以後就可以用這組密碼登入。');
    $('copy').onclick = async () => { try { await navigator.clipboard.writeText(d.pass); $('st').textContent = '已複製'; } catch (e) { $('st').textContent = '請自己選取密碼再複製'; } };
  };
})();
</script></body></html>
