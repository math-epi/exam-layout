// © math.epi
// 批次新增用的工具：讀名單（貼上的表格、.csv、.xlsx）和做使用通知（每人一份 PDF，打包成一個 .zip）。都在瀏覽器裡做，不用外部套件，密碼不會再傳出去。
const MBATCH = (() => {
  const APP = 'https://math-epi.github.io/exam-layout/';
  const enc = new TextEncoder();
  const join = L => { const o = new Uint8Array(L.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of L) { o.set(x, i); i += x.length; } return o; };
  const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

  /* 名單 */
  /** 分隔文字轉成列；儲存格可以用引號包住逗號和換行。 */
  function cells(text) {
    const first = text.split('\n', 1)[0], sep = first.includes('\t') ? '\t' : ',', rows = [[]]; let v = '', q = false;
    text = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c !== '"') v += c; else if (text[i + 1] === '"') { v += c; i++; } else q = false; }
      else if (c === '"' && v === '') q = true;
      else if (c === sep || c === '\n') { rows[rows.length - 1].push(v); v = ''; if (c === '\n') rows.push([]); }
      else v += c;
    }
    rows[rows.length - 1].push(v); return rows;
  }
  /** 讀 .xlsx 的第一張工作表。 */
  async function xlsx(buf) {
    const b = new Uint8Array(buf), D = new DataView(buf); let e = b.length - 22;
    while (e >= 0 && D.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('bad zip');
    const files = {};
    for (let i = 0, p = D.getUint32(e + 16, true); i < D.getUint16(e + 10, true); i++) {
      const n = D.getUint16(p + 28, true); files[new TextDecoder().decode(b.subarray(p + 46, p + 46 + n))] = {way: D.getUint16(p + 10, true), size: D.getUint32(p + 20, true), at: D.getUint32(p + 42, true)};
      p += 46 + n + D.getUint16(p + 30, true) + D.getUint16(p + 32, true);
    }
    const xml = async name => {
      const f = files[name]; if (!f) return null;
      const s = f.at + 30 + D.getUint16(f.at + 26, true) + D.getUint16(f.at + 28, true), raw = b.subarray(s, s + f.size);
      return new DOMParser().parseFromString(new TextDecoder().decode(f.way ? await pipe(raw, new DecompressionStream('deflate-raw')) : raw), 'text/xml');
    };
    const all = (n, t) => [...n.getElementsByTagNameNS('*', t)], text = n => all(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
    const sheet = all(await xml('xl/workbook.xml'), 'sheet')[0], rid = [...sheet.attributes].find(a => a.localName === 'id' && a.prefix).value;
    const to = all(await xml('xl/_rels/workbook.xml.rels'), 'Relationship').find(r => r.getAttribute('Id') === rid).getAttribute('Target');
    const str = await xml('xl/sharedStrings.xml'), S = str ? all(str, 'si').map(text) : [];
    return all(await xml(to[0] === '/' ? to.slice(1) : 'xl/' + to), 'row').map(r => {
      const row = [];
      all(r, 'c').forEach((c, k) => {
        const ref = /^[A-Z]+/.exec(c.getAttribute('r') || ''), i = ref ? [...ref[0]].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1 : k, t = c.getAttribute('t'), v = all(c, 'v')[0];
        row[i] = t === 'inlineStr' ? text(c) : t === 's' ? S[+v.textContent] : v ? v.textContent : '';
      });
      return Array.from(row, x => x || '');
    });
  }
  async function read(file) {
    const buf = await file.arrayBuffer();
    if (new Uint8Array(buf, 0, Math.min(2, buf.byteLength)).join() === '80,75') return xlsx(buf);
    let t; try { t = new TextDecoder('utf-8', {fatal: true}).decode(buf); } catch (e) { t = new TextDecoder('big5').decode(buf); } // 中文版 Excel 存的 .csv 常是 Big5
    if (t.includes('\0')) throw new Error('舊格式');
    return cells(t);
  }
  /** 找出姓名、學校和 email。姓名、學校有標題列就看標題，沒有就當作第一欄姓名、第二欄學校；email 有標題看標題，沒有就找像 email 的那一格。 */
  function people(rows) {
    const clean = x => (x || '').replace(/\s+/g, ' ').trim(); rows = rows.map(r => r.map(clean)).filter(r => r.some(Boolean));
    let a = 0, b = 1, m = -1; const like = x => /^[^\s@]+@[^\s@]+$/.test(x);
    if (rows.length && rows[0].some(x => /姓名|名字/.test(x))) { const t = rows.shift(); a = t.findIndex(x => /姓名|名字/.test(x)); b = t.findIndex((x, i) => i !== a && /學校|單位|校名/.test(x)); m = t.findIndex((x, i) => i !== a && i !== b && /e-?mail|信箱|電子郵件/i.test(x)); }
    return rows.map(r => { const e = m >= 0 ? m : r.findIndex((x, i) => i !== a && like(x)); return {who: r[a] || '', school: b === e ? '' : r[b] || '', email: (r[e] || '').toLowerCase()}; });
  }

  /* 使用通知 */
  const W = 1654, H = 2339, K = 595.28 / W; // A4，每吋 200 點；K 換算成 PDF 的單位
  /** 畫一頁通知。文字畫成圖，密碼和網址另外用真的文字，才能複製和點選。 */
  function paint(u) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', {willReadFrequently: true}), L = 160, R = W - 160; let y = 190;
    const font = (s, b) => { g.font = (b ? '600 ' : '') + s + 'px "PingFang TC","Microsoft JhengHei","Noto Sans TC","Noto Sans CJK TC",sans-serif'; };
    /** 自動換行；英文、數字和網址不從中間斷開。 */
    const put = (t, x, s, o = {}) => {
      font(s, o.bold); g.fillStyle = o.color || '#1d2327'; let line = '';
      const out = () => { g.fillText(line, x, y); y += Math.round(s * 1.65); line = ''; };
      for (const w of t.match(/[\x21-\x7e]+|[\s\S]/g) || []) { if (line && g.measureText(line + w).width > R - x && !/^[，。、；：）」]$/.test(w)) out(); if (line || w !== ' ') line += w; }
      out();
    };
    const head = t => { y += 34; g.fillStyle = '#1f4e8c'; g.fillRect(L, y - 34, 8, 42); put(t, L + 26, 38, {bold: true, color: '#1f4e8c'}); y += 4; };
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic';
    put('學數圈　線上題庫使用通知', L, 58, {bold: true, color: '#1f4e8c'}); g.fillRect(L, y - 48, R - L, 4); y += 40;
    put((u.school ? u.school + '　' : '') + u.who + (/老師$/.test(u.who) ? '' : ' 老師') + '，您好：', L, 40, {bold: true}); put('這是您個人的線上題庫密碼，搭配「考卷排版工作台」使用。', L, 34); y += 10;
    const top = y - 20; g.fillStyle = '#eef4fb'; g.fillRect(L, top, R - L, 250); y = top + 62;
    font(34); g.fillStyle = '#50575e'; g.fillText('您的密碼', L + 40, top + 82); g.fillText('使用期限', L + 40, top + 195);
    font(38, true); g.fillStyle = '#1d2327'; g.fillText(u.expires ? u.expires.split('-').map(Number).join(' 年 ').replace(/ 年 (\d+)$/, ' 月 $1 日') + '（當天仍可使用）' : '沒有設定期限', L + 250, top + 195);
    const real = [{t: u.pass, x: L + 250, y: top + 84, s: 62, f: 'F1'}]; y = top + 290;
    head('可以使用的題庫'); u.books.forEach(t => put(t, L + 26, 32));
    head('使用方法');
    const step = (n, t) => { font(34, true); g.fillStyle = '#1f4e8c'; g.fillText(n + '.', L + 26, y); put(t, L + 76, 34); y += 6; };
    step(1, '用電腦的 Chrome 瀏覽器打開考卷排版工作台：'); real.push({t: APP, x: L + 76, y: y - 4, s: 34, f: 'F2', link: true}); y += 60;
    step(2, '按「掛載題庫」，再按「線上題庫…」。'); step(3, 'email 那格空著，在密碼那格輸入上面的密碼，按「登入」。中間的「-」也要輸入。');
    step(4, '在表格選出版社和冊別，就可以挑題加入考卷。使用時需要連網。');
    head('請留意');
    for (const t of [u.notice, '密碼只給您個人使用，請不要轉給別人，也不要傳到群組。', '30 天內用超過 ' + u.limit + ' 台裝置，密碼會自動暫停。換瀏覽器或清除瀏覽資料也會算成新的裝置。', '為了保護題庫版權，系統會保留使用紀錄，包含帳號、時間、題庫、題數、裝置、瀏覽器和網路位址。', u.email ? '忘記密碼時，在登入畫面按「忘記密碼？」，輸入您的 email，就會收到連結，可以改成自己好記的密碼。其他問題請跟給您這份通知的人聯絡。' : '忘記密碼、換電腦或無法登入時，請跟給您這份通知的人聯絡。']) if (t) { font(34, true); g.fillStyle = '#1f4e8c'; g.fillText('•', L + 34, y); put(t, L + 76, 32); y += 4; }
    return {c, real};
  }
  async function page(u) {
    const {c, real} = paint(u), a = c.getContext('2d').getImageData(0, 0, W, H).data, rgb = new Uint8Array(W * H * 3);
    for (let i = 0, j = 0; i < a.length; i += 4) { rgb[j++] = a[i]; rgb[j++] = a[i + 1]; rgb[j++] = a[i + 2]; }
    return {img: await pipe(rgb, new CompressionStream('deflate')), real};
  }
  function pdf(pages) {
    const out = [], at = []; let n = 0; const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; out.push(b); n += b.length; };
    const obj = (i, dict, data) => { at[i] = n; add(i + ' 0 obj\n' + dict + '\n'); if (data) { add('stream\n'); add(data); add('\nendstream\n'); } add('endobj\n'); };
    const N = pages.length, id = i => 5 + i * 3, f = x => x.toFixed(2);
    add('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${N}/Kids[${pages.map((_, i) => id(i) + ' 0 R').join(' ')}]>>`);
    obj(3, '<</Type/Font/Subtype/Type1/BaseFont/Courier-Bold/Encoding/WinAnsiEncoding>>'); obj(4, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>');
    pages.forEach((p, i) => {
      const box = p.real.filter(r => r.link).map(r => `<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect[${f(r.x * K)} ${f((H - r.y - 10) * K)} ${f((r.x + r.t.length * r.s * .52) * K)} ${f((H - r.y + r.s) * K)}]/A<</S/URI/URI(${r.t})>>>>`).join('');
      obj(id(i), `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ${id(i) + 1} 0 R>>/Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${id(i) + 2} 0 R/Annots[${box}]>>`);
      obj(id(i) + 1, `<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/FlateDecode/Length ${p.img.length}>>`, p.img);
      const s = enc.encode(`q 595.28 0 0 841.89 0 0 cm /I Do Q\n` + p.real.map(r => `BT ${r.link ? '.12 .31 .55' : '.11 .14 .15'} rg /${r.f} ${f(r.s * K)} Tf ${f(r.x * K)} ${f((H - r.y) * K)} Td (${r.t}) Tj ET`).join('\n'));
      obj(id(i) + 2, `<</Length ${s.length}>>`, s);
    });
    const x = n, M = id(N); add(`xref\n0 ${M}\n0000000000 65535 f \n` + at.slice(1).map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size ${M}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF\n`);
    return join(out);
  }
  const T = Array.from({length: 256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
  /** 不壓縮的 .zip（PDF 裡已經壓過），檔名用 UTF-8。 */
  function zip(files) {
    const out = [], dir = [], d = new Date(), stamp = [d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate()]; let n = 0;
    const pack = L => { const b = new Uint8Array(L.reduce((s, x) => s + x[0], 0)), D = new DataView(b.buffer); let i = 0; for (const [w, v] of L) { if (w === 2) D.setUint16(i, v, true); else D.setUint32(i, v, true); i += w; } return b; };
    for (const f of files) {
      const name = enc.encode(f.name), mid = [[2, 20], [2, 0x800], [2, 0], [2, stamp[0]], [2, stamp[1]], [4, crc(f.data)], [4, f.data.length], [4, f.data.length], [2, name.length], [2, 0]];
      dir.push(pack([[4, 0x02014b50], [2, 20], ...mid, [2, 0], [2, 0], [2, 0], [4, 0], [4, n]]), name);
      const h = pack([[4, 0x04034b50], ...mid]); out.push(h, name, f.data); n += h.length + name.length + f.data.length;
    }
    const D = join(dir); return join([...out, D, pack([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, D.length], [4, n], [2, 0]])]);
  }
  const safe = t => t.replace(/[\\/:*?"<>|\s]+/g, '_');
  /** 一個人就直接給 PDF；很多人給 .zip：每人一份，再加一份全部合在一起、列印用的。 */
  async function notices(list, step) {
    const P = [], files = [];
    for (const [i, u] of list.entries()) { step(i + 1); const p = await page(u); P.push(p); files.push({name: '使用通知_' + safe((u.school ? u.school + '_' : '') + u.who) + '.pdf', data: pdf([p])}); }
    const one = list.length === 1, data = one ? files[0].data : zip([...files, {name: '全部通知_列印用.pdf', data: pdf(P)}]);
    return {name: one ? files[0].name : '線上題庫使用通知_' + list.length + '人.zip', blob: new Blob([data], {type: one ? 'application/pdf' : 'application/zip'})};
  }
  return {cells, read, people, notices};
})();
