/* ============================================================
 * 檢查｜單題檢查（來源：某一題的內容）
 * ------------------------------------------------------------
 * 每個函式檢查「一題」，簽名一律是 (rep, c)：
 *   rep.add(文字, 定位)   回報一則提醒
 *   c.s / c.q / c.qi      這題所在的大題、題目本身、編號時算好的資料
 *   c.at                  編號時記下的位置說法（例如「第 3 題」「選填題 B」）
 *   c.env                 全卷的作答方式旗標（見 checks/index.js）
 * 檢查只讀取、不修改題目與編號。
 * ============================================================ */

// 詳解裡放了 TikZ 圖：詳解只能放文字和數學式，圖會讓編譯失敗。
function chkTikzInSolution(rep,c){
  const {q}=c;
  if(!/\\begin\{tikzpicture\}/.test(q.sol||''))return;
  const head=String(q.stem||'').replace(/\s+/g,' ').slice(0,14);
  rep.add(`「${head}…」這題的詳解裡放了 TikZ 圖。詳解只能放文字和數學式，圖會讓編譯失敗；請把圖移到題目的「附圖」，或從詳解刪掉。`,{q:q.id,f:'stem'});
}

// 單選／多選題：解答沒填、超出選項範圍、單選卻填了多個。
function chkChoiceAnswer(rep,c){
  const {q,qi,at}=c;
  if(q.kind!=='single'&&q.kind!=='multi')return;
  const go={q:q.id,f:'ans'},idx=qi.idx;
  if(!idx.length)rep.add(`${at}（${kn(q.kind)}）還沒有填解答。`,go);
  else if(idx.some(i=>i<1||i>q.opts.length))rep.add(`${at}的解答超出選項範圍。`,go);
  else if(q.kind==='single'&&idx.length>1)rep.add(`${at}是單選題，解答有多個選項。`,go);
}

// 選填題：空格數、解答是否填、答案卡格子、空的根號／分數。
function chkFillAnswer(rep,c){
  const {q,qi,at,env}=c;
  if(q.kind!=='fill')return;
  const blanks=blankCount(q.stem),ans={q:q.id,f:'ans'};
  if(blanks===0)rep.add(`${at}的題目裡沒有空格（用「＋空格」插入 \\blank）。`,{q:q.id,f:'stem'});
  else if(blanks!==qi.items.length)rep.add(`${at}有 ${blanks} 個空格，但解答欄有 ${qi.items.length} 段（多個空格的答案請用分號 ； 分隔）。`,ans);
  if(q.ans.trim()==='')rep.add(`${at}還沒有填解答。`,ans);
  else if(qi.used===0&&env.fillCard)rep.add(`${at}的解答裡沒有數字或正負號，不會產生答案卡格子。`,ans);
  if(hasEmptyRootOrFrac(q.ans))rep.add(`${at}的解答裡有空的根號或分數（大括號裡面沒填），請補上數字。`,ans);
}
// 解答裡有 \sqrt{}、\frac{…}{}、\frac{}{…} 這種大括號是空的。
function hasEmptyRootOrFrac(ans){
  return /\\sqrt\s*(?:\[[^\]]*\])?\s*\{\s*\}|\\d?frac\s*(?:\{[^{}]*\})?\s*\{\s*\}/.test(ans||'');
}

// 數學式 $…$ 裡有中文或全形字元（可用「一鍵修正」處理）。
function chkMathCjk(rep,c){
  const {q,qi}=c,info=mathCjkInfo(q);
  if(!info.n)return;
  rep.add(`${cjkQuestionName(c)}的數學式 $…$ 裡有中文或全形字元（${info.n} 處）。到該題按「一鍵修正」：中文會移到 $…$ 外面或加上 \\text{}，全形字元改成半形。`,{q:q.id,f:'cjk'});
}
// 提醒文字裡怎麼稱呼這一題：依大題的編號方式（每大題重編、連續編號、混合卡…）而不同。
function cjkQuestionName(c){
  const {s,q,qi,own,env}=c,no=qi.label.replace(/\.$/,'');
  if(q.kind==='group')return '題幹敘述';
  if(own)return `大題「${noBox(s.name)}」第 ${no} 題`;
  if(env.cont||env.mix)return `第 ${no} 題`;
  const isChoice=q.kind==='single'||q.kind==='multi';
  if(q.kind==='fill'||(s.type==='mixed'&&isChoice))return typeLabel('fill')+' '+no;
  if(isChoice)return `第 ${no} 題`;
  return `大題「${s.name}」第 ${no} 題`;
}
