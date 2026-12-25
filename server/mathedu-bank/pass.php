<?php
// © math.epi
// 信裡的連結打開的頁面。老師在這裡自己設密碼，按下按鈕才算數：有些信箱會先自動打開連結檢查，不能一打開就用掉。$api 由 mathedu-bank.php 給。
if (!defined('ABSPATH')) exit;
?><!DOCTYPE html>
<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>線上題庫：設定密碼</title>
<style>
body{margin:0;background:#f3f6fb;color:#1d2327;font:17px/1.75 -apple-system,"PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif}
main{max-width:520px;margin:8vh auto;padding:28px;background:#fff;border-radius:12px;box-shadow:0 4px 24px rgba(20,40,80,.12);box-sizing:border-box}
h1{margin:0 0 8px;font-size:22px;color:#1f4e8c}p{margin:10px 0}button{padding:10px 20px;border:1px solid #1f4e8c;border-radius:8px;background:#1f4e8c;color:#fff;font:inherit;cursor:pointer}button:disabled{opacity:.6}
.acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}.go{padding:10px 20px;border:1px solid #1f4e8c;border-radius:8px;background:#1f4e8c;color:#fff;text-decoration:none}button.plain{background:#fff;color:#1f4e8c}
button:focus-visible,a:focus-visible{outline:3px solid #8bb8f0;outline-offset:2px}
label{display:block;margin-top:14px}input:not([type=checkbox]){display:block;width:100%;margin-top:4px;padding:10px 12px;border:1px solid #b6c2d1;border-radius:8px;background:#fff;color:inherit;font:inherit;box-sizing:border-box}input[readonly]{background:#f3f6fb;color:#50575e}input:focus-visible{outline:3px solid #8bb8f0;outline-offset:1px}.see{display:flex;gap:8px;align-items:center}
.hint{color:#50575e;font-size:15px}.bad{color:#b32d2e}[hidden]{display:none}
@media(max-width:560px){main{margin:0;min-height:100vh;border-radius:0}}
</style></head><body><main>
<h1>線上題庫：設定密碼</h1>
<form id="ask" hidden><p>您好，<b id="name"></b>。請設一組自己好記的密碼，以後用 email 和這組密碼登入。</p>
<label>email（登入時要用）<input id="mail" name="username" type="email" autocomplete="username" readonly></label>
<label>新密碼<input id="p1" name="new-password" type="password" autocomplete="new-password" aria-describedby="rule" required></label>
<label>再輸入一次<input id="p2" name="new-password2" type="password" autocomplete="new-password" required></label>
<label class="see"><input type="checkbox" id="see">顯示密碼</label>
<p id="rule" class="hint">至少 <?php echo MBANK_MIN; ?> 個字，可以用幾個不相關的詞接在一起，比較好記也不容易被猜中。<b>請不要和其他網站用同一組密碼。</b><br>密碼只有你知道，管理題庫的人也看不到。</p>
<p><button id="go">設定密碼</button></p></form>
<p id="err" class="bad" role="alert"></p>
<div id="got" hidden><p><b>密碼設好了。</b>舊密碼已經失效，登入過的電腦要重新登入。</p><p id="more" class="hint"></p>
<p>登入方法：在考卷排版工作台按「掛載題庫」，再按「線上題庫…」，輸入 <b id="mail2"></b> 和剛才設的密碼。</p>
<p class="acts"><a class="go" href="https://math-epi.github.io/exam-layout/">前往考卷排版工作台登入</a><button type="button" class="plain" id="shut">關閉這一頁</button></p><p id="stay" class="hint" role="status"></p><p class="hint">以後忘記密碼，在登入畫面按「忘記密碼？」就能重新設定。</p></div>
</main><script>
(() => {
  const $ = i => document.getElementById(i), api = <?php echo $api; ?>, code = location.hash.slice(1);
  const dead = {link: '這個連結已經用過或過期了。請到登入畫面按「忘記密碼？」再寄一次，或請給你帳號的人重寄。', off: '這個帳號已經停用，請向給你帳號的人詢問。', many: '這個帳號用過的裝置太多，已經暫停，請向給你帳號的人詢問。', expired: '這個帳號已經過了使用期限，請向給你帳號的人詢問。'};
  const fix = {short: '密碼至少要 <?php echo MBANK_MIN; ?> 個字。', long: '密碼太長了，請在 100 個字以內。', digits: '不要只用數字和符號（例如電話、生日），請加上幾個英文字。', weak: '這組密碼太常見或太好猜，請換一組。可以用幾個不相關的詞接在一起。'};
  const say = t => { $('err').textContent = t; }, norm = v => v.normalize('NFKC').trim();
  const call = async q => { try { return await (await fetch(api, {method: 'POST', credentials: 'omit', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify({...q, code, dev: 'mail', ua: ''})})).json(); } catch (e) { return {why: 'offline'}; } };
  const other = w => w === 'offline' ? '連不到網站，請確認網路後再試一次。' : '暫時有問題，請稍後再試。';
  if (!/^[0-9a-f]{40}$/.test(code)) { say('連結不完整，請從信裡重新打開。'); return; }
  call({op: 'link'}).then(d => {
    if (!d.ok) { say(dead[d.why] || other(d.why)); return; }
    $('name').textContent = d.name; $('mail').value = $('mail2').textContent = d.email; $('ask').hidden = false; $('p1').focus();
  });
  $('see').onchange = () => { $('p1').type = $('p2').type = $('see').checked ? 'text' : 'password'; };
  // 有些瀏覽器不讓網頁關掉不是它自己打開的分頁；關不掉就請老師自己關
  $('shut').onclick = () => { window.close(); setTimeout(() => { $('stay').textContent = '這個瀏覽器不讓網頁自己關閉，請直接關掉這個分頁，密碼已經設好了。'; }, 400); };
  $('ask').onsubmit = async e => {
    e.preventDefault(); if ($('go').disabled) return; say('');
    const a = norm($('p1').value); if ([...a].length < <?php echo MBANK_MIN; ?>) { say(fix.short); $('p1').focus(); return; }
    if (a !== norm($('p2').value)) { say('兩次輸入的密碼不一樣。'); $('p2').focus(); return; }
    $('go').disabled = true; const d = await call({op: 'reset', pass: a}); $('go').disabled = false;
    if (!d.ok) { say(fix[d.why] || dead[d.why] || other(d.why)); if (dead[d.why]) $('ask').hidden = true; else $('p1').focus(); return; }
    history.replaceState(null, '', location.pathname + location.search);
    $('p1').type = $('p2').type = 'password'; $('ask').hidden = true; $('got').hidden = false;
    $('more').textContent = (d.expires ? '使用期限到 ' + d.expires.split('-').map(Number).join('/') + '，當天仍可使用。' : '') + (d.open ? '' : '線上題庫還沒有開放，開放以後就可以登入。');
  };
})();
</script></body></html>
