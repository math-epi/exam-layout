// © math.epi
// 後台「線上題庫」頁：開放開關、上傳題庫、帳號、使用紀錄。每個動作都由 mathedu-bank.php 的 mbank_admin 處理，做完重新畫一次。
(() => {
  const root = document.getElementById('mbank'); if (!root) return;
  const h = (tag, a, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(a || {})) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); } e.append(...kids.flat().filter(x => x != null && x !== '')); return e; };
  const btn = (t, on, more) => h('button', {type: 'button', className: 'button', onclick: on, ...more}, t);
  const day = d => d.split('-').map(Number).join('/');
  let S = null, busy = false;
  const msg = h('div', {className: 'msg', role: 'status'}), pass = h('div', {}), main = h('div', {});
  const say = (t, bad) => { msg.textContent = t || ''; msg.className = 'msg' + (bad ? ' bad' : ''); };

  async function call(q) {
    let d; checked = '';
    try { d = await (await fetch(MBANK.url, {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'text/plain;charset=utf-8', 'X-WP-Nonce': MBANK.nonce}, body: JSON.stringify(q)})).json(); }
    catch (e) { throw new Error('連不到網站，請確認網路後再試一次'); }
    if (d.code) throw new Error('登入過期了，請重新整理這一頁');
    if (!d.ok) throw new Error(d.why === 'error' ? '沒有成功，請再試一次' : d.why);
    return d;
  }
  async function act(fn, done) {
    if (busy) return; busy = true; main.inert = true; say('處理中…'); let made = [];
    try { const d = await fn(); if (d && d.users) S = d; say(done || ''); if (d && d.pass) showPass(d); if (d && d.made && d.made.length) keep(made = d.made); if (d && d.sent && d.sent.length) say(await mailAll(d.sent)); }
    catch (e) { say(e.message, true); }
    busy = false; main.inert = false; draw(); drawPass();
    if (made.length) notices(made, msg.textContent, msg.classList.contains('bad')); // 批次新增：寄完信再下載通知，寄信的結果留著
  }
  const send = (q, done) => act(() => call(q), done);
  /* 新密碼：這一頁產生的每一組都留著，一個帳號一列，不會被下一組蓋掉。只在這個畫面上，網站沒有存，離開就沒有了。 */
  let kept = []; // {name,who,school,pass,done}，新的在前；done＝怎麼存的，空白＝還沒存
  const need = () => kept.filter(x => !x.done);
  addEventListener('beforeunload', e => { if (need().length) { e.preventDefault(); e.returnValue = ''; } });
  function keep(L) {
    kept = [...L.map(x => ({...x, done: ''})), ...kept.filter(x => !L.some(y => y.name === x.name))]; // 同一個帳號只留最新的一組
    drawPass(); pass.scrollIntoView({block: 'nearest'});
  }
  const showPass = d => keep([{name: d.who, who: d.who, school: '', pass: d.pass}]);
  function drawPass() {
    if (S) kept = kept.filter(x => S.users.some(u => u.name === x.name)); // 帳號刪掉了，密碼也不用留
    if (!kept.length) { pass.replaceChildren(); return; }
    const n = need().length, drop = x => { kept = kept.filter(y => y !== x); drawPass(); };
    const copy = async x => { try { await navigator.clipboard.writeText(x.pass); x.done = '已複製'; } catch (e) { say('瀏覽器不讓網頁複製，請自己選取密碼再複製', true); } drawPass(); };
    pass.replaceChildren(h('div', {className: 'pass', id: 'mbPass'},
      h('div', {className: 'row'}, h('b', {}, '剛產生的密碼（' + kept.length + ' 組）'), n ? h('b', {className: 'bad', id: 'mbNeed'}, '還有 ' + n + ' 組沒有複製或下載') : h('span', {className: 'good'}, '都存過了'), kept.length > 1 ? btn('全部下載使用通知', () => notices(kept), {id: 'mbAllNotice'}) : ''),
      h('div', {className: 'keep'}, h('table', {}, h('tbody', {}, kept.map(x => h('tr', {'data-pass': x.name}, h('td', {}, h('b', {}, x.name)), h('td', {}, h('code', {}, x.pass)),
        h('td', {}, h('div', {className: 'row'}, btn('複製', () => copy(x)), btn('下載使用通知', () => notices([x])), x.done ? btn('收起', () => drop(x)) : sure('收起', '還沒存，確定收起？', () => drop(x)), h('span', {className: x.done ? 'good' : 'bad'}, x.done || '還沒存')))))))),
      h('div', {className: 'hint'}, '密碼只留在這個畫面，關掉或重新整理這一頁就看不到了，請先存好。之後忘記的話，可以再產生新的。通知裡有密碼，請一人一份分開給，不要把整份傳到群組。')));
  }
  /** 一封一封寄連結，沒寄成功的列出來，可以在那一列再按一次。 */
  async function mailAll(ids) {
    const bad = [], max = 100; let n = 0; // 主機一小時大約只能寄 100～200 封
    for (const id of ids) { say('正在寄信 ' + ++n + ' / ' + ids.length + '…'); try { if (n > max) throw new Error('一次最多寄 ' + max + ' 封，請過一小時再寄'); await call({op: 'user_mail', id}); } catch (e) { bad.push((S.users.find(u => u.id === id) || {}).name + '：' + e.message); } }
    if (bad.length) throw new Error('已寄出 ' + (ids.length - bad.length) + ' 封。沒有寄成功：\n' + bad.join('\n') + '\n帳號已經建好，可以在老師那一列按「寄設定密碼連結」再寄。');
    return '已寄出 ' + ids.length + ' 封信。老師打開連結就能設定自己的密碼，連結 7 天內有效。';
  }
  /** 可用題庫寫成幾行文字：整家都有就寫「全部」，不然列出冊別。 */
  function bookLines(books) {
    if (!books) return ['全部題庫'];
    const L = S.books.map(b => ({...b, ...place(b.title)})), real = b => !/示範/.test(b.vol), mine = L.filter(b => books.includes(b.name));
    return [...new Set(mine.map(b => b.pub))].map(p => { const all = L.filter(b => b.pub === p && real(b)), G = mine.filter(b => b.pub === p).sort((a, b) => rank(a.vol) - rank(b.vol)), full = all.length > 1 && all.every(b => G.includes(b)); return p + '：' + (full ? ['全部 ' + all.length + ' 份'] : []).concat([...new Set(G.filter(b => !full || !real(b)).map(b => b.vol))]).join('、'); });
  }
  async function notices(L, note, bad) {
    if (busy) return; busy = true; main.inert = pass.inert = true;
    try {
      const f = await MBATCH.notices(L.map(x => { const u = S.users.find(u => u.name === x.name); if (!u) throw new Error('「' + x.name + '」的帳號已經不在了'); return {...x, expires: u.expires, limit: u.limit, email: u.email, books: bookLines(u.books), notice: S.notice}; }), i => say('正在做使用通知 ' + i + ' / ' + L.length + '…'));
      const a = h('a', {href: URL.createObjectURL(f.blob), download: f.name}); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); say((note ? note + '\n' : '') + '已下載「' + f.name + '」。', bad); kept.forEach(x => { if (L.some(y => y.name === x.name && y.pass === x.pass)) x.done = '已下載通知'; });
    } catch (e) { say((note ? note + '\n' : '') + '通知沒有做好：' + e.message, true); }
    busy = false; main.inert = pass.inert = false; drawPass();
  }
  const okMail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  /** 批次新增：貼上或選檔 → 先看名單 → 選題庫 → 建立帳號並下載通知。 */
  function batch() {
    let good = [];
    const area = h('textarea', {id: 'mbList', rows: 5, placeholder: '姓名\t學校\temail\n王小明\t某某高中\tteacher@example.com', 'aria-label': '老師名單', oninput: () => show(MBATCH.cells(area.value))}), until = h('input', {type: 'date', id: 'mbAllUntil', max: '9999-12-31'}), list = h('div', {className: 'list'}), sum = h('b', {});
    const file = h('input', {type: 'file', accept: '.xlsx,.csv,.tsv,.txt', hidden: true, id: 'mbListFile', onchange: async () => { const f = file.files[0]; file.value = ''; if (!f) return; try { const rows = await MBATCH.read(f); area.value = rows.map(r => r.map(x => x.replace(/\s+/g, ' ')).join('\t')).join('\n'); show(rows); } catch (e) { good = []; list.replaceChildren(); sum.textContent = '讀不懂「' + f.name + '」，請存成 .xlsx 或 .csv，或直接複製貼上'; next.disabled = true; } }});
    const next = btn('下一步：選可用題庫', () => { if (!until.validity.valid) { until.focus(); return; } const t = until.value, L = good, k = L.filter(x => x.email).length; d.close();
      const make = (v, mail) => act(async () => { const r = await call({op: 'users_add', names: L.map(x => x.name), emails: L.map(x => x.email), mail, expires: t, books: v}); r.made = r.made.map(m => ({...L.find(x => x.name === m.name), pass: m.pass})); return r; }, '已新增 ' + L.length + ' 位老師。');
      pickBooks({title: '新增 ' + L.length + ' 位老師：選可以用的題庫', ok: '建立 ' + L.length + ' 個帳號並下載通知', done: v => make(v), also: k ? {label: k < L.length ? '建立帳號，' + k + ' 位寄連結、' + (L.length - k) + ' 位下載通知' : '建立 ' + k + ' 個帳號並寄連結', done: v => make(v, true)} : null}); }, {className: 'button button-primary', id: 'mbNext'});
    const show = rows => {
      const seen = new Set(S.users.map(u => u.name)); good = [];
      const L = MBATCH.people(rows).map(p => { const name = (p.school + ' ' + p.who).trim(), why = !p.who ? '沒有姓名，不會新增' : name.length > 100 ? '名稱太長，不會新增' : S.users.some(u => u.name === name) ? '已經有帳號，不會重複新增' : seen.has(name) ? '名單裡重複，只新增一次' : p.email && !okMail(p.email) ? 'email 格式不對，不會新增' : p.email && (S.users.some(u => u.email === p.email) || good.some(x => x.email === p.email)) ? 'email 已經有人用，不會新增' : ''; seen.add(name); if (!why) good.push({...p, name}); return {...p, why}; });
      list.replaceChildren(L.length ? h('table', {}, h('thead', {}, h('tr', {}, ['', '姓名', '學校', 'email', ''].map(t => h('th', {}, t)))), h('tbody', {}, L.map((p, i) => h('tr', {}, h('td', {className: 'hint'}, String(i + 1)), h('td', {}, p.who), h('td', {}, p.school || h('span', {className: 'hint'}, '沒有寫')), h('td', {}, p.email || h('span', {className: 'hint'}, '沒有寫')), h('td', {className: p.why ? 'bad' : 'good'}, p.why || '會新增'))))) : '');
      sum.textContent = !L.length ? '' : '會新增 ' + good.length + ' 位' + (L.length > good.length ? '，略過 ' + (L.length - good.length) + ' 筆' : '') + (good.length > 200 ? '。一次最多 200 位，請分批' : ''); next.disabled = !good.length || good.length > 200;
    };
    const d = dialog('批次新增老師', h('div', {}, h('p', {}, '從 Excel 或 Google 試算表複製「姓名」「學校」「email」三欄，貼在下面（email 可以不填，有填的老師可以自己設密碼，忘記時也能自己重設）；或選檔案。Google 表單的回覆先在試算表打開，再整張複製或下載成 .xlsx。'), area, h('div', {className: 'row'}, btn('選檔案（.xlsx、.csv）…', () => file.click()), file, h('label', {}, '期限 ', until), h('span', {className: 'hint'}, '空白＝不限期')), list, h('div', {className: 'row'}, sum),
      S.open ? '' : h('p', {className: 'hint'}, '目前是「不開放」。可以先產生帳號和通知，老師要等你按「開放給老師」以後才能登入。')), next);
    d.classList.add('wide'); show([]);
  }
  /** 要按兩次才會做：第一次按改成 ask，5 秒內再按才執行。 */
  function sure(label, ask, run) {
    let t = 0; const b = btn(label, () => { if (t) { clearTimeout(t); run(); return; } b.textContent = ask; b.classList.add('button-primary'); t = setTimeout(() => { t = 0; b.textContent = label; b.classList.remove('button-primary'); }, 5000); }); return b;
  }
  function dialog(title, body, buttons) {
    const d = h('dialog', {'aria-label': title}, h('h2', {}, title), body, h('div', {className: 'row', style: 'justify-content:flex-end;margin-top:12px'}, buttons, btn('關閉', () => d.close())));
    d.addEventListener('close', () => d.remove()); root.append(d); d.showModal(); return d;
  }

  /* 上傳：在瀏覽器讀檔，分批送出，整冊送完才換掉同名的舊題庫 */
  async function upload(files) {
    const bad = []; let ok = 0, last = null;
    for (const [i, f] of files.entries()) {
      const head = '上傳 ' + (i + 1) + ' / ' + files.length + '：' + f.name;
      try {
        let d; say(head);
        try { d = JSON.parse(await f.text()); } catch (e) { throw new Error('讀不懂這個檔案，請選沒加密的題庫檔（.json）'); }
        if (!d || d.type !== 'exam-bank' || d.v !== 1 || !Array.isArray(d.items)) throw new Error('這不是題庫檔');
        const name = f.name.replace(/\.json$/i, ''), id = (await call({op: 'book_new', name, title: d.title || name})).id;
        let part = [], size = 0, n = 0;
        const flush = async () => { if (part.length) { await call({op: 'book_items', id, items: part}); n += part.length; say(head + '（' + n + ' / ' + d.items.length + ' 題）'); part = []; size = 0; } };
        for (const x of d.items) { const s = JSON.stringify(x).length; if (part.length && (part.length >= 100 || size + s > 5e5)) await flush(); part.push(x); size += s; }
        await flush(); last = await call({op: 'book_end', id}); ok++;
      } catch (e) { bad.push(f.name + '：' + e.message); }
    }
    if (last) S = last;
    if (bad.length) throw new Error('已上傳 ' + ok + ' 個。沒有完成：\n' + bad.join('\n'));
    say('已上傳 ' + ok + ' 個題庫。'); return null;
  }

  function drawState() {
    return h('div', {className: 'card state'}, h('b', {}, '目前狀態：'), S.open ? h('b', {className: 'good'}, '開放中') : h('b', {className: 'bad'}, '不開放'),
      h('span', {className: 'hint'}, S.open ? '所有使用中的帳號都能登入。' : '只有「試用」的帳號能登入，其他老師會看到「尚未開放」。'),
      S.open ? btn('關閉', () => send({op: 'open', on: false}, '已關閉。')) : sure('開放給老師', '確定開放？', () => send({op: 'open', on: true}, '已開放。')));
  }
  let checked = ''; // 上一次「檢查加密」的結果
  function drawBooks() {
    const pick = h('input', {type: 'file', accept: '.json', multiple: true, hidden: true, id: 'mbFile', onchange: () => { const L = [...pick.files]; pick.value = ''; if (L.length) { act(async () => { await upload(L); return null; }, '上傳完成。'); } }});
    return h('div', {className: 'card'}, h('h2', {}, '題庫'), h('div', {className: 'row'}, btn('上傳題庫檔…', () => pick.click(), {className: 'button button-primary'}), pick, S.books.length ? btn('檢查加密', () => act(async () => { const d = await call({op: 'check'}); if (d.plain || d.broken.length) throw new Error('有問題：' + (d.plain ? d.plain + ' 筆沒有加密。' : '') + (d.broken.length ? '解不開：' + d.broken.join('、') + '，請重新上傳。' : '')); checked = '檢查了網站資料庫裡 ' + d.books + ' 份題庫、' + d.items.toLocaleString('zh-TW') + ' 題，全部都是加密存放，沒有任何一題是明文。資料庫裡實際存的樣子（節錄）：' + d.sample + '…'; }, '檢查完成。')) : '', h('span', {className: 'hint'}, '可以一次選很多個 .json，網站收到後自動加密再存。檔名相同的會換成新的內容。')),
      checked ? h('p', {className: 'good', id: 'mbChecked', style: 'word-break:break-all'}, checked) : '',
      S.books.length ? h('div', {className: 'scroll'}, h('table', {}, h('tbody', {}, S.books.map(b => h('tr', {'data-book': b.name}, h('td', {}, h('b', {}, b.title), b.off ? h('span', {className: 'bad'}, '　已停用') : '', h('div', {className: 'hint'}, b.name)), h('td', {}, b.count.toLocaleString('zh-TW') + ' 題'), h('td', {className: 'hint'}, '更新 ' + day(b.updated)),
        h('td', {}, h('div', {className: 'row'}, b.off ? btn('恢復', () => send({op: 'book_off', id: b.id, off: false}, '「' + b.title + '」可以使用了。')) : sure('停用', '確定停用？', () => send({op: 'book_off', id: b.id, off: true}, '已停用「' + b.title + '」，所有老師都不能再打開。')), sure('刪除', '確定從網站刪除？', () => send({op: 'book_del', id: b.id}, '已刪除「' + b.title + '」。'))))))))) : '');
  }
  /** 從題庫名稱看出放在表格的哪一格，規則同工作台 staging-src/bank/net.js 的 netPlace、netRank。 */
  function place(title) {
    const m = /^(?:\d+[上下]?\s+)?(\S+)\s+(.+)$/.exec(title.replace(/（[^（）]*(?:重繪|驗算|\d+ ?題)[^（）]*）/g, '').trim());
    if (!m) return {pub: '其他', vol: title, extra: ''};
    const v = /^(選修數學[甲乙])\(?([上下])\)?(.*)$/.exec(m[2]) || /^(數學)\(?([一二三四])\)?([AB]?)(.*)$/.exec(m[2]);
    if (!v) return {pub: m[1], vol: m[2], extra: ''};
    return {pub: m[1], vol: v[1] + '(' + v[2] + ')' + (v.length > 4 ? v[3] : ''), extra: v[v.length - 1].trim().replace(/^（(.*)）$/, '$1')};
  }
  const rank = v => { const a = '一二三四'.indexOf(v[3]); return /^選修/.test(v) ? 20 + (v[4] === '乙' ? 2 : 0) + (v[6] === '下' ? 1 : 0) : /^數學\(/.test(v) && a >= 0 ? a * 2 + (v.endsWith('B') ? 1 : 0) : 99; };
  /** 選可用題庫的視窗。books：null＝全部、陣列＝檔名、undefined＝還沒選（新增帳號，兩種都不預選）。done(books) 在按下按鈕時呼叫。also＝{label,done}：多一個按鈕。 */
  function pickBooks({title, books, ok, done, also}) {
    const L = S.books.map(b => ({...b, ...place(b.title)})), uniq = k => [...new Set(L.map(b => b[k]))], pubs = uniq('pub'), vols = uniq('vol').sort((a, b) => rank(a) - rank(b));
    const on = new Set(L.filter(b => books === null || (books && books.includes(b.name)))), boxes = new Map();
    const all = h('input', {type: 'radio', name: 'mb', checked: books === null, onchange: () => { L.forEach(b => on.add(b)); paint(); }}), some = h('input', {type: 'radio', name: 'mb', checked: !!books, onchange: () => paint()});
    const sum = h('b', {}), go = fn => () => { const v = some.checked ? L.filter(b => on.has(b)).map(b => b.name) : null; d.close(); fn(v); }, save = btn(ok, go(done), {className: 'button button-primary'}), more = also ? btn(also.label, go(also.done), {className: 'button button-primary'}) : '';
    const paint = () => { boxes.forEach((i, b) => { i.checked = on.has(b); }); sum.textContent = all.checked ? '全部 ' + L.length + ' 份' : !some.checked ? '請先選可以用哪些題庫' : on.size ? '已選 ' + on.size + ' / ' + L.length + ' 份' : '請至少選一份'; save.disabled = !all.checked && !(some.checked && on.size); if (more) more.disabled = save.disabled; };
    const flip = G => { some.checked = true; const full = G.every(b => on.has(b)); G.forEach(b => full ? on.delete(b) : on.add(b)); paint(); };
    const demo = L.filter(b => /示範/.test(b.title)), only = f => { some.checked = true; on.clear(); L.filter(f).forEach(b => on.add(b)); paint(); };
    const cell = b => { const i = h('input', {type: 'checkbox', value: b.name, 'aria-label': b.title, onchange: () => { some.checked = true; if (i.checked) on.add(b); else on.delete(b); paint(); }}); boxes.set(b, i); return h('label', {className: 'cell'}, i, h('span', {}, b.extra ? h('small', {}, b.extra) : '', b.count.toLocaleString('zh-TW') + ' 題', b.off ? h('small', {className: 'bad'}, '已停用') : '')); };
    const head = (t, G) => h('button', {type: 'button', className: 'button-link', title: '全選或全不選', onclick: () => flip(G)}, t);
    const d = dialog(title, h('div', {}, h('label', {}, all, ' 全部題庫，以後新上傳的也自動可以用'), h('label', {}, some, ' 只有下面勾選的，以後新上傳的不會自動加入'),
      h('div', {className: 'list'}, h('table', {className: 'books'}, h('thead', {}, h('tr', {}, h('th', {}, '冊別'), pubs.map(p => h('th', {}, head(p, L.filter(b => b.pub === p)))))),
        h('tbody', {}, vols.map(v => { const G = L.filter(b => b.vol === v); return h('tr', {}, h('th', {}, head(v, G)), pubs.map(p => h('td', {}, G.filter(b => b.pub === p).map(cell)))); })))),
      h('div', {className: 'row'}, sum, demo.length && demo.length < L.length ? [btn('校內：除了示範題庫', () => only(b => !demo.includes(b))), btn('外校試用：只有示範題庫', () => only(b => demo.includes(b)))] : '', h('span', {className: 'hint'}, '點冊別選整列，點出版社選整欄。'))), more ? [save, more] : save);
    d.classList.add('wide'); paint();
  }
  const editBooks = u => pickBooks({title: '「' + u.name + '」可以用的題庫', books: u.books, ok: '儲存', done: v => send({op: 'user_set', id: u.id, books: v}, '「' + u.name + '」現在可以用' + (v ? ' ' + v.length + ' 份題庫。' : '全部題庫。'))});
  function devices(u) {
    const n = h('input', {type: 'number', min: 1, max: 99, value: u.limit, style: 'width:70px'});
    const d = dialog(u.name + ' 30 天內用過的裝置', h('div', {}, h('div', {className: 'list'}, u.devices.length ? u.devices.map(x => h('div', {}, x.ua + '　最近登入 ' + day(x.last) + '　', h('span', {className: 'hint'}, '代號 ' + x.dev))) : '還沒有登入過。'),
      h('div', {className: 'row'}, '超過', n, '台就自動暫停', btn('儲存上限', () => { const v = Math.floor(+n.value); if (!(v >= 1 && v <= 99)) { n.focus(); return; } d.close(); send({op: 'user_set', id: u.id, limit: v}, '「' + u.name + '」的裝置上限改成 ' + v + ' 台。'); })),
      h('p', {className: 'hint'}, '換瀏覽器、清除瀏覽資料、用無痕視窗，都會算成新的裝置。')), btn('清除裝置並全部登出', () => { d.close(); send({op: 'dev_clear', id: u.id}, '已清除「' + u.name + '」的裝置，要重新輸入密碼。'); }));
  }
  function editMail(u) {
    const i = h('input', {type: 'email', value: u.email, maxLength: 190, 'aria-label': 'email', style: 'width:100%'});
    const save = () => { const v = i.value.trim(); if (v && !okMail(v)) { i.focus(); return; } d.close(); send({op: 'user_set', id: u.id, email: v}, v ? '「' + u.name + '」的 email 已儲存。' : '已清掉「' + u.name + '」的 email。'); };
    const d = dialog('「' + u.name + '」的 email', h('form', {onsubmit: e => { e.preventDefault(); save(); }}, i, h('p', {className: 'hint'}, '用來寄設定密碼的連結；老師自己設密碼以後，也用這個 email 登入。每個 email 只能給一個帳號。')), btn('儲存', save, {className: 'button button-primary'}));
  }
  function drawUser(u) {
    const date = h('input', {type: 'date', value: u.expires, max: '9999-12-31', 'aria-label': u.name + '的有效期限', onchange: () => { if (!date.validity.badInput) send({op: 'user_set', id: u.id, expires: date.value}, '「' + u.name + '」的期限改成' + (date.value ? ' ' + day(date.value) : '不限期') + '。'); }});
    const st = u.off ? u.many ? '裝置太多，已暫停' : '已註銷' : u.expires && u.expires < S.today ? '已過期' : !S.open && !u.tester ? '等待開放' : '使用中';
    return h('tr', {'data-user': u.name}, h('td', {}, h('b', {}, u.name), h('div', {}, h('button', {type: 'button', className: 'button-link', title: '修改 email', onclick: () => editMail(u)}, u.email || '加 email')), h('div', {className: st === '使用中' ? 'good' : st === '等待開放' ? 'hint' : 'bad'}, st)), h('td', {}, date),
      h('td', {}, btn(u.books ? u.books.filter(n => S.books.some(b => b.name === n)).length + ' 份' : '全部', () => editBooks(u))), h('td', {}, btn(u.devices.length + ' / ' + u.limit, () => devices(u))),
      h('td', {}, h('input', {type: 'checkbox', checked: u.tester, 'aria-label': u.name + '是試用帳號', onchange: e => send({op: 'user_set', id: u.id, tester: e.target.checked}, e.target.checked ? '「' + u.name + '」在開放以前就能登入。' : '「' + u.name + '」要等開放才能登入。')})),
      h('td', {}, h('div', {className: 'row'}, u.off ? btn('恢復', () => send({op: 'user_set', id: u.id, off: false}, '「' + u.name + '」可以繼續使用，裝置重新計算。')) : sure('註銷', '確定註銷？', () => send({op: 'user_set', id: u.id, off: true}, '已註銷「' + u.name + '」，現在起不能再看任何題目。')),
        u.email && (st === '使用中' || st === '等待開放') ? sure('寄設定密碼連結', '確定寄出？', () => act(async () => { await call({op: 'user_mail', id: u.id}); }, '已寄給「' + u.name + '」。老師打開連結設好密碼以後，舊密碼才會失效。')) : '',
        sure(u.own ? '改用系統密碼' : '忘記密碼/換新密碼', '確定換掉？', () => send({op: 'user_pass', id: u.id}, '舊密碼已經失效。')), h('span', {className: 'hint'}, u.own ? '密碼是老師自己設的，看不到' : '舊密碼無法查看'), sure('刪除', '確定刪除？', () => send({op: 'user_del', id: u.id}, '已刪除「' + u.name + '」。')))));
  }
  let testTo = '';
  function drawUsers() {
    const [box, host] = S.from.split('@'), from = h('input', {type: 'text', id: 'mbFrom', value: box, maxLength: 64, required: true, style: 'width:110px'});
    const back = h('input', {type: 'email', id: 'mbReply', value: S.reply, maxLength: 190, placeholder: '收回信的 email'});
    const name = h('input', {type: 'text', id: 'mbName', placeholder: '名稱，例如：王老師', 'aria-label': '名稱'}), mail = h('input', {type: 'email', id: 'mbMail', maxLength: 190, placeholder: 'email（可以不填）', 'aria-label': 'email'}), until = h('input', {type: 'date', id: 'mbUntil', max: '9999-12-31', 'aria-label': '有效期限'}), all = h('input', {type: 'date', max: '9999-12-31', 'aria-label': '全部帳號的有效期限'});
    return h('div', {className: 'card'}, h('h2', {}, '老師帳號'),
      h('form', {className: 'row', onsubmit: e => { e.preventDefault(); const n = name.value.trim(), t = until.value, m = mail.value.trim(); if (!n) { name.focus(); return; } if (S.users.some(u => u.name === n)) { say('已經有「' + n + '」了', true); return; } const add = (v, link) => send({op: 'user_add', name: n, email: m, mail: link, expires: t, books: v}, '已新增「' + n + '」，可以用' + (v ? ' ' + v.length + ' 份題庫。' : '全部題庫。')); pickBooks({title: '新增「' + n + '」：先選可以用的題庫', ok: '新增並產生密碼', done: v => add(v), also: m ? {label: '新增並寄連結給老師', done: v => add(v, true)} : null}); }}, name, mail, h('label', {}, '期限 ', until), h('button', {className: 'button button-primary', id: 'mbAdd'}, '新增…'), btn('批次新增…', batch, {id: 'mbBatch'}), h('span', {className: 'hint'}, '下一步選可用題庫，選好才產生密碼。期限空白＝不限期；當天結束前都能用。有填 email，可以改成寄連結，讓老師自己設密碼，你不會看到。')),
      h('div', {className: 'row', style: 'margin-top:8px'}, btn('寄測試信給我', () => act(async () => { const d = await call({op: 'mail_test'}); testTo = d.to; }).then(() => { if (testTo) say('已寄到 ' + testTo + '。幾分鐘內沒收到，請看垃圾信件匣。'); testTo = ''; }), {id: 'mbTest'}), h('span', {className: 'hint'}, '第一次用寄信功能以前，先確認信寄得到。')),
      h('form', {className: 'row', style: 'margin-top:8px', onsubmit: e => { e.preventDefault(); const v = back.value.trim(); if (v && !okMail(v)) { back.focus(); return; } send({op: 'mail_set', from: from.value.trim(), reply: v}, '寄信設定已儲存。' + (v ? '老師回信會寄到 ' + v + '。' : '信裡會寫「請不要直接回信」。')); }}, h('label', {}, '寄件地址 ', from, ' @' + host), h('label', {}, '老師回信寄到 ', back), h('button', {className: 'button'}, '儲存'), h('span', {className: 'hint'}, '寄件地址不用真的有信箱。回信地址可以不填；填了老師會看到。')),
      S.users.length ? h('div', {className: 'scroll'}, h('table', {className: 'users'}, h('thead', {}, h('tr', {}, ['名稱', '有效期限', '可用題庫', '裝置', '試用', ''].map(t => h('th', {}, t)))), h('tbody', {}, S.users.map(drawUser)))) : '',
      S.users.length > 1 ? h('div', {className: 'row', style: 'margin-top:12px'}, '全部帳號的期限都改成', all, btn('套用', () => { if (!all.value) { all.focus(); return; } send({op: 'user_set', ids: S.users.map(u => u.id), expires: all.value}, '全部帳號的期限改成 ' + day(all.value) + '。'); })) : '');
  }
  function drawNotice() {
    const t = h('input', {type: 'text', id: 'mbNotice', value: S.notice, maxLength: 200, style: 'flex:1;min-width:280px', 'aria-label': '提醒文字'});
    return h('div', {className: 'card'}, h('h2', {}, '老師輸入密碼時看到的提醒'), h('form', {className: 'row', onsubmit: e => { e.preventDefault(); send({op: 'notice', text: t.value}, '提醒文字已更新。'); }}, t, h('button', {className: 'button'}, '儲存')));
  }
  let log = null;
  function drawLog() {
    const load = btn(log ? '重新整理' : '看使用紀錄', () => act(async () => { log = (await call({op: 'log'})).log; }));
    if (!log) return h('div', {className: 'card'}, h('h2', {}, '使用紀錄'), load);
    const body = h('tbody', {}), who = h('select', {'aria-label': '只看這個帳號', onchange: () => fill()}, h('option', {value: ''}, '全部帳號'), [...new Set(log.map(x => x[1]))].map(n => h('option', {value: n}, n)));
    const fill = () => body.replaceChildren(...log.filter(x => !who.value || x[1] === who.value).map(x => h('tr', {}, x.map((v, i) => h('td', {className: i === 6 && v !== '登入' && v !== '看題目' ? 'bad' : ''}, i === 7 ? v ? String(v) : '' : v))))); fill();
    return h('div', {className: 'card'}, h('h2', {}, '使用紀錄'), h('div', {className: 'row'}, who, load, h('span', {className: 'hint'}, '最近 1,000 筆；同一天、同樣的情形合併成一筆。保留 90 天。')),
      h('div', {className: 'scroll', style: 'max-height:60vh;overflow-y:auto'}, h('table', {className: 'log'}, h('thead', {}, h('tr', {}, ['時間', '帳號', '題庫檔', '裝置代號', '瀏覽器與系統', '網路位址', '結果', '題數'].map(t => h('th', {}, t)))), body)));
  }
  const draw = () => { if (S) main.replaceChildren(drawState(), drawBooks(), drawUsers(), drawNotice(), drawLog()); };
  root.append(msg, pass, main); send({op: 'state'});
})();
