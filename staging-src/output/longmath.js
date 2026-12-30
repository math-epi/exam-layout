/* ============================================================
 * 輸出｜詳解裡很長的多行算式
 * ------------------------------------------------------------
 * 一段多行算式在 LaTeX 裡是切不開的一整塊，比一頁還高時會印到紙外。
 *   aligned、gathered（自己占一行）→ \ExamLongMath：太高時一行一行排，可以在行與行之間換頁。
 *   其他（大括號、矩陣…）           → \ExamTallMath：太高時提醒老師；老師選了「縮小」才縮小到一頁放得下（見 mathfit.js）。
 * 高不高由類別檔實際量；行數不到 LONG_MATH_ROWS 的算式不可能超過一頁，照原來的寫法輸出。
 * chkTallSolution（checks/question.js）用 tallMathOf() 在編 PDF 之前先提醒。
 * ============================================================ */

const LONG_MATH_ROWS=10;
const LONG_MATH_LINE=/^([\s\S]*?)(\$\$?)\s*\\begin\{(aligned|gathered)\}(?!\s*\[)([\s\S]*)\\end\{\3\}\s*\2([，。、；：,.;:]?)\s*([\s\S]*)$/;
const mathRowCount=t=>(t.match(/\\\\/g)||[]).length+1;

/** 整行只有一段 aligned／gathered（前後可以有字）：拆成 {pre,env,body,punct,rest}；不是就回傳 null。 */
function longMathParts(line){
  const m=LONG_MATH_LINE.exec(line);
  if(!m||mathRowCount(m[4])<LONG_MATH_ROWS)return null;
  const [,pre,,env,body,punct,rest]=m,whole=`\\begin{${env}}${body}\\end{${env}}`;
  // 前後的字裡還有多行算式，或這一段其實是兩個並排的環境：不拆
  if(/\\begin\{/.test(pre+rest)||braceEnvEnd(whole,0)!==whole.length)return null;
  return {pre:pre.trim(),env,body,punct,rest:rest.trim()};
}
const isTallCandidate=sg=>sg.m&&mathRowCount(sg.t)>=LONG_MATH_ROWS;

/** 詳解同一段的幾行（已轉成 LaTeX）接起來；wide＝計算證明題，長一點的算式交給類別檔量寬度。沒有很長的算式時，結果和直接用 \\ 接起來一樣。 */
function solJoinTex(lines,wide){
  const one=sg=>isTallCandidate(sg)?`\\ExamTallMath{${sg.t}}`:sg.t;
  const mk=t=>wide?wideTex(t,one):splitMath(t).map(sg=>sg.m?one(sg):sg.t).join('');
  let o='',afterLong=false;
  lines.forEach((x,i)=>{
    const nl=!i?'':afterLong?'\\ExamLongNl ':' \\\\ ',p=longMathParts(x);
    if(p)o+=`\\ExamLongMath{${nl}${wide?wideTex(x,sg=>sg.t):x}}{${p.pre?nl+p.pre:''}}{${p.env}}{${p.body}}{${p.punct}}{${p.rest}}`;
    else o+=nl+mk(x);
    afterLong=!!p;
  });
  return o;
}

/** 估計一段多行算式在 PDF 有幾個字高：一般的行 2.1 字，有分數的行 2.8 字（實際編譯量到的），再加上 \\[4pt] 這種加寬。 */
function mathRowsHeight(t){
  const extra=[...t.matchAll(/\\\\\s*\[\s*(\d+(?:\.\d+)?)pt\s*\]/g)].reduce((a,m)=>a+parseFloat(m[1]),0)/bodyPt();
  return extra+t.split(/\\\\/).reduce((a,r)=>a+(/\\[dc]?frac(?![A-Za-z])/.test(r)?2.8:2.1),0)*(num(S.cfg.lineSpacing)||1.5)/1.5;
}
/** 一頁大約有幾個字高：紙高扣掉上下邊界（24mm）和版頭（約 100pt），再留三行給題號和邊框（和類別檔一致）。 */
const pageBodyEm=()=>((paperMM()[1]-24)*72.27/25.4-100)/bodyPt()-5;
/** 詳解裡切不開、可能比一頁還高的算式：回傳每一段的行數。 */
function tallMathOf(q){
  const out=[];
  solBlocks(q.sol||'',q).forEach(b=>b.lines.forEach(x=>{
    if(longMathParts(x))return;
    splitMath(x).forEach(sg=>{if(isTallCandidate(sg)&&mathRowsHeight(sg.t)>pageBodyEm())out.push(mathRowCount(sg.t));});
  }));
  return out;
}
