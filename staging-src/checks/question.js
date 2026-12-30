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

// 詳解裡有切不開的多行算式（大括號、矩陣…），可能比一頁還長。aligned 這類會自動接到下一頁，不提醒。老師選了縮小就不再提醒。
function chkTallSolution(rep,c){
  const {q}=c,rows=tallMathOf(q);
  if(!(rows.length||tallInPdf(q))||mathFitOf(q)==='shrink')return;
  rep.add(`${cjkQuestionName(c)}的詳解裡有一段算式太長${rows.length?`（${rows.join('、')} 行）`:''}，可能一頁印不下，超出的部分會被裁掉。這段算式沒辦法從中間換頁，${FIT_ASK(q,'分成兩、三段，每段各自用 $…$ 包起來，段與段之間換行')}`,{q:q.id,f:'sol',fit:true});
}
// 提醒的後半句：還沒選，或已經選了自行調整。
const FIT_ASK=(q,how)=>mathFitOf(q)==='self'?`你選了自行調整：請${how}。改好後這則提醒會消失。`:`要由工作台縮小，還是自行調整（${how}）？`;

// 計算證明題的方格裡，算式沒有可以換行的地方，比方格還寬。
function chkWideMath(rep,c){
  const {s,q}=c,k=wideMathOf(s,q),name=cjkQuestionName(c),how='把算式分成幾行，或把這個大題改成每列一題';
  if(k.stem<1)rep.add(`${name}的題目裡有一段算式太寬，可能超出方格右邊。請${how}。`,{q:q.id,f:'stem'});
  const pdf=wideInPdf(s,q),go={q:q.id,f:'sol',fit:true};
  if(k.sol>=1&&!pdf)return;
  const tiny=k.sol<FIT_SMALL?`縮小後大約只剩原來的 ${Math.round(k.sol*100)}%，次方和下標會很小，建議自行調整。`:'';
  if(mathFitOf(q)!=='shrink')rep.add(`${name}的詳解裡有一段算式太寬，${pdf?'超出':'可能超出'}方格右邊。${FIT_ASK(q,how)}${mathFitOf(q)?'':tiny}`,go);
  else if(pdf)rep.add(`${name}的詳解縮小後還是超出方格右邊。建議改用自行調整：${how}。`,go);
  else if(tiny)rep.add(`${name}的詳解裡有一段算式太寬，${tiny}做法：${how}。`,go);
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

// 選填題：空格數、解答開頭殘留的小題編號、漏填的段落、答案卡格子、空的根號／分數。
function chkFillAnswer(rep,c){
  const {q,qi,at,env}=c;
  if(q.kind!=='fill')return;
  const blanks=blankCount(q.stem),ans={q:q.id,f:'ans'};
  const labels=answerLabels(q.ans),miss=qi.items.map((x,i)=>x===''?i+1:0).filter(Boolean),differ=blanks>0&&blanks!==qi.items.length;
  if(blanks===0)rep.add(`${at}的題目裡沒有空格（用「＋空格」插入 \\blank）。`,{q:q.id,f:'stem'});
  if(labels.length)rep.add(`${at}的解答開頭有小題編號 ${labels.join('、')}，會被當成答案的一部分。請把編號刪掉，只留答案${blanks>1?`，依空格順序用分號 ； 分隔（目前 ${blanks} 個空格、解答 ${qi.items.length} 段）`:''}。`,ans);
  else if(differ)rep.add(`${at}有 ${blanks} 個空格，但解答欄有 ${qi.items.length} 段（多個空格的答案請用分號 ； 分隔）。`,ans);
  else if(blanks>1&&miss.length&&q.ans.trim()!=='')rep.add(`${at}的第 ${miss.join('、')} 個空格還沒有填解答。`,ans);
  if(q.ans.trim()==='')rep.add(`${at}還沒有填解答。`,ans);
  else if(qi.used===0&&env.fillCard)rep.add(`${at}的解答裡沒有數字或正負號，不會產生答案卡格子。`,ans);
  if(hasEmptyRootOrFrac(q.ans))rep.add(`${at}的解答裡有空的根號或分數（大括號裡面沒填），請補上數字。`,ans);
}
// 解答各段開頭殘留的小題編號：(1)、（1）、①，後面還要接著答案才算。
// 整段只有編號時（例如答案就是「①③」「(1)(3)」）是答案本身，不算；(2)^3、(2)(x-1) 這種算式也不算。
// 回傳找到的編號（照原樣，不重複）。
function answerLabels(ans){
  const found=[];
  String(ans||'').replace(/\$/g,'').split(/\\ansep(?![a-zA-Z])|(?<!\\)[；;]/).forEach((part,i)=>{
    const m=/^\s*(?:([(（]\s*(\d{1,2})\s*[)）])|([①-⑳]))\s*(.*)$/s.exec(part);
    if(!m||!m[4])return;
    if(!m[4].replace(/[(（]\s*\d{1,2}\s*[)）]|[①-⑳]|[\s、，,.。和與及或]/g,''))return;
    if(m[1]&&((+m[2]!==1&&+m[2]!==i+1)||/^(?:[\^_*/=+]|[(（](?![^()（）]*[,，]|\s*[A-J]\s*[)）]))/.test(m[4])))return;
    const label=m[1]?`(${m[2]})`:m[3];
    if(!found.includes(label))found.push(label);
  });
  return found;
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
