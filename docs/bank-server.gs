// © math.epi
// 題庫授權伺服器（Google Apps Script，綁在一張私人試算表上）。工作台打開加密題庫時會來問：這組密碼還能不能用？可以才回傳鑰匙包。
// 這裡看不到題目，也沒有密碼：「代號」是密碼算出來的，「鑰匙包」要有密碼才打得開。
// Apps Script 拿不到使用者的 IP 和瀏覽器資訊，所以用「裝置代號」計算：它由工作台隨機產生、存在瀏覽器裡。
// 換瀏覽器、清除瀏覽資料、用無痕視窗都算新裝置；懂程式的人可以假造代號，讓好幾台看起來像同一台。
//
// 安裝：在試算表按「擴充功能 → Apps Script」，貼上這個檔，執行一次 setup，再「部署 → 新增部署作業 → 網頁應用程式」，執行身分選自己、存取權選「任何人」。
// 平常可以直接改「使用者」工作表的名稱、有效期限（當天結束前都能用，空白＝不限期）、「註銷」、「裝置上限」，以及「題庫」工作表的「停用」，馬上生效；代號、鑰匙包、鑰匙不要動。
const HEAD = ['名稱', '有效期限', '註銷', '裝置上限', '裝置數', '停用原因', '代號', '鑰匙包'];
const BOOKS = ['題庫', '停用', '代號', '鑰匙'];
const LOG = ['時間', '帳號', '題庫檔', '裝置代號', '瀏覽器與系統', '結果'];
const DEVICES = ['帳號', '裝置代號', '瀏覽器與系統', '第一次使用', '最近使用', '代號'];
const TZ = 'Asia/Taipei';
const LIMIT = 5, DAYS = 30; // 一個帳號在 DAYS 天內用到超過 LIMIT 台裝置就自動暫停；「裝置上限」有填就用那個數字
const MANY = '裝置太多，自動暫停';

function setup() {
  const ss = SpreadsheetApp.getActive();
  if (!ss.getSheetByName('使用者')) {
    const s = ss.insertSheet('使用者');
    s.appendRow(HEAD); s.setFrozenRows(1); s.getRange('B:B').setNumberFormat('yyyy-mm-dd');
  }
  if (!ss.getSheetByName('題庫')) ss.insertSheet('題庫').appendRow(BOOKS);
  if (!ss.getSheetByName('使用紀錄')) ss.insertSheet('使用紀錄').appendRow(LOG);
  if (!ss.getSheetByName('裝置')) ss.insertSheet('裝置').appendRow(DEVICES);
  if (!ss.getSheetByName('設定')) ss.insertSheet('設定').appendRow(['管理碼（貼到工作台，不要給別人）', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '')]);
}

function doPost(e) {
  let out;
  try { out = handle(JSON.parse(e.postData.contents)); } catch (err) { out = {ok: false, why: 'error'}; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function handle(q) {
  const ss = SpreadsheetApp.getActive(), sheet = ss.getSheetByName('使用者');
  if (q.op === 'key') return giveKey(ss, sheet, q);
  if (typeof q.admin !== 'string' || q.admin.length < 32 || q.admin !== String(ss.getSheetByName('設定').getRange(1, 2).getValue())) return {ok: false, why: 'admin'};
  if (q.op === 'list') return {ok: true, users: rows(sheet).map(r => ({id: r.id, name: r.name, expires: r.expires, off: r.off, many: r.why === MANY, limit: r.limit, devices: recent(ss, r.id).map(d => ({dev: d.dev, ua: d.ua, last: Utilities.formatDate(d.last, TZ, 'yyyy-MM-dd')}))})), books: books(ss).map(b => ({fid: b.fid, name: b.name, off: b.off}))};
  if (q.op === 'log') {
    const s = ss.getSheetByName('使用紀錄'), n = Math.min(s.getLastRow() - 1, 500);
    return {ok: true, log: n < 1 ? [] : s.getRange(s.getLastRow() - n + 1, 1, n, 6).getValues().reverse().map(v => [v[0] instanceof Date ? Utilities.formatDate(v[0], TZ, 'yyyy-MM-dd HH:mm') : String(v[0])].concat(v.slice(1).map(String)))};
  }
  if (q.op === 'put') {
    const lock = LockService.getScriptLock(); lock.waitLock(20000);
    try { (q.users || []).forEach(u => put(sheet, u)); (q.books || []).forEach(b => putBook(ss, b)); SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
    return {ok: true};
  }
  return {ok: false, why: 'error'};
}

function giveKey(ss, sheet, q) {
  const dev = clean(q.dev, 12), ua = clean(q.ua, 40), want = Array.isArray(q.fids) ? q.fids : [];
  const find = () => typeof q.id === 'string' && q.id && rows(sheet).find(x => x.id === q.id), no = (r, why) => (log(ss, r, [], dev, ua, why), {ok: false, why: why});
  let r = find();
  if (!r) return no(null, 'none');
  if (r.off) return no(r, r.why === MANY ? 'many' : 'off');
  // 看不懂的日期當成過期，不要變成不限期
  if (r.expires && !(/^\d{4}-\d\d-\d\d$/.test(r.expires) && Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd') <= r.expires)) return no(r, 'expired');
  if (!seen('d' + r.id.slice(0, 20) + dev)) {
    // 要鎖起來再讀一次：幾台新裝置同時來，也不會數錯
    const lock = LockService.getScriptLock(); lock.waitLock(20000);
    try { r = find(); if (!r || r.off || !device(ss, sheet, r, dev, ua)) return no(r, 'many'); SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
  }
  const halves = {}, open = books(ss).filter(b => !b.off && want.includes(b.fid));
  open.forEach(b => { halves[b.fid] = b.half; });
  log(ss, r, open, dev, ua, 'ok');
  return {ok: true, name: r.name, expires: r.expires, pack: r.pack, halves: halves};
}

const clean = (t, n) => String(t || '').replace(/[^\w .／-]/g, '').slice(0, n);
/** 6 小時內做過就回傳 true；沒有就記下來。 */
function seen(key) {
  const c = CacheService.getScriptCache();
  if (c.get(key)) return true;
  c.put(key, '1', 21600); return false;
}
/** 這個帳號 DAYS 天內用過的裝置。 */
function recent(ss, id) {
  return devices(ss).filter(d => d.id === id && new Date() - d.last < DAYS * 864e5);
}
function devices(ss) {
  return ss.getSheetByName('裝置').getDataRange().getValues().slice(1).map((v, i) => ({row: i + 2, dev: String(v[1]), ua: String(v[2]), last: v[4], id: String(v[5])}));
}
/** 登記裝置。新裝置會超過上限時，暫停帳號、寄信，回傳 false。 */
function device(ss, sheet, r, dev, ua) {
  const s = ss.getSheetByName('裝置'), old = devices(ss).find(d => d.id === r.id && d.dev === dev), now = new Date(), live = recent(ss, r.id);
  if (old) s.getRange(old.row, 5).setValue(now); else s.appendRow([safe(r.name), "'" + dev, safe(ua), now, now, "'" + r.id]);
  const n = live.some(d => d.dev === dev) ? live.length : live.length + 1;
  sheet.getRange(r.row, 5).setValue(n);
  if (n <= r.limit || live.some(d => d.dev === dev)) return true;
  sheet.getRange(r.row, 3).setValue(true); sheet.getRange(r.row, 6).setValue(MANY);
  try {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), '題庫帳號「' + r.name + '」已自動暫停', DAYS + ' 天內用了 ' + n + ' 台裝置，超過上限 ' + r.limit + ' 台。\n\n確認是本人，請在工作台的「發放題庫」按「恢復」；懷疑密碼外流，請按「換密碼」。\n' + ss.getUrl());
  } catch (err) { console.error(err); }
  return false;
}
/** 使用紀錄：同一個帳號、裝置、題庫、結果，6 小時內只記一次。密碼錯誤最多每小時記 60 筆，避免被灌爆。 */
function log(ss, r, open, dev, ua, why) {
  try {
    const id = r ? r.id.slice(0, 20) : '', text = {ok: '成功', none: '密碼錯誤', off: '已停用', many: MANY, expired: '過期'}[why];
    if (!r) { const c = CacheService.getScriptCache(), n = +c.get('bad') || 0; if (n >= 60) return; c.put('bad', String(n + 1), 3600); }
    const add = open.filter(b => !seen('b' + id + dev + b.fid));
    if (why === 'ok' ? !add.length : seen('w' + why + id + dev)) return;
    ss.getSheetByName('使用紀錄').appendRow([new Date(), r ? safe(r.name) : '（不明）', safe(add.map(b => b.name).join('、')), "'" + dev, safe(ua), text]);
  } catch (err) { console.error(err); } // 記錄失敗不影響使用
}

const yes = v => v === true || /^(true|是|v|x|註銷|停用)$/i.test(String(v).trim());
const safe = t => /^[=+\-@']/.test(t) ? "'" + t : t; // 前面加 ' 避免被當成公式
/** 最後一列的核取方塊。insertCheckboxes 會把值改成 false，所以要再寫一次。 */
function tick(s, col, v) { s.getRange(s.getLastRow(), col).insertCheckboxes().setValue(v); }
function books(ss) {
  return ss.getSheetByName('題庫').getDataRange().getValues().slice(1).map((v, i) => ({row: i + 2, name: String(v[0]), off: yes(v[1]), fid: String(v[2]), half: String(v[3])}));
}
/** 新增題庫，或改停用狀態；已經有的題庫不換鑰匙。 */
function putBook(ss, b) {
  const s = ss.getSheetByName('題庫'), r = books(ss).find(x => x.fid === b.fid);
  if (!r) { s.appendRow([safe(String(b.init.name)), !!b.off, "'" + b.fid, "'" + b.half]); tick(s, 2, !!b.off); }
  else if ('off' in b) s.getRange(r.row, 2).setValue(!!b.off);
}

function rows(sheet) {
  return sheet.getDataRange().getValues().slice(1).map((v, i) => ({row: i + 2, name: String(v[0]), expires: day(v[1]), off: yes(v[2]), limit: +v[3] > 0 ? Math.floor(+v[3]) : LIMIT, why: String(v[5]), id: String(v[6]), pack: String(v[7])}));
}
function day(v) {
  if (v instanceof Date) return Utilities.formatDate(v, SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  const t = String(v).trim(), m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/.exec(t);
  return m ? m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0') : t;
}
/** 新增或修改一位使用者；只改有給的欄位。 */
function put(sheet, u) {
  const r = rows(sheet).find(x => x.id === u.id);
  const ss = SpreadsheetApp.getActive(), gone = u.drop || u.clear ? devices(ss).filter(d => d.id === u.id).reverse() : [], cleared = gone.map(d => 'd' + u.id.slice(0, 20) + d.dev);
  gone.forEach(d => ss.getSheetByName('裝置').deleteRow(d.row));
  if (u.drop) { if (r) sheet.deleteRow(r.row); return; }
  if (!r) { u = Object.assign({}, u.init, u); sheet.appendRow([safe(String(u.name)), u.expires || '', !!u.off, u.limit || '', 0, '', "'" + u.id, "'" + u.pack]); tick(sheet, 3, !!u.off); return; }
  const set = (c, v) => sheet.getRange(r.row, c).setValue(v);
  if ('name' in u) set(1, safe(String(u.name)));
  if ('expires' in u) set(2, u.expires);
  if ('off' in u) { set(3, !!u.off); set(6, ''); }
  if ('limit' in u) set(4, u.limit || '');
  if (u.clear) { set(5, 0); CacheService.getScriptCache().removeAll(cleared); }
  if ('pack' in u) set(8, "'" + u.pack);
}
