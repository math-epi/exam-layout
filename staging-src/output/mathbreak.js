/* ============================================================
 * LaTeX 輸出｜行內數學式的斷行位置
 * ------------------------------------------------------------
 * TeX 只會斷在符號「後面」（= 留在行尾、後面的數掉到下一行）；預覽（MathJax）是斷在符號「前面」。
 * 「彈性斷行」要和預覽一致，所以在符號前面放 \opbrk（類別檔定義：可以在這裡換行），並由類別檔關掉符號後面的斷點。
 * 入口 texMath(q,t)：看這一題的斷行方式，需要時逐段處理；mathOpBreaks 處理一段數學式；mbToken 判斷記號種類。
 * ============================================================ */

// © math.epi
const MB_SETS={
  // 等號、不等號等關係符號，與加減乘除等運算符號：前面可以換行
  op:new Set(('= < > ≤ ≥ ≠ ≈ + - − × ÷ · ± ∓ '+['le','leq','leqslant','leqq','ge','geq','geqslant','geqq','ne','neq','approx','equiv','sim','cong','perp','parallel','in','notin','subset','subseteq','to','rightarrow','Rightarrow','Leftrightarrow','implies','iff','not','lt','gt',
    'times','div','cdot','pm','mp','cup','cap','setminus'].map(x=>'\\'+x).join(' ')).split(' ')),
  // 後面接的 +、− 是正負號（不是加減）
  lead:new Set(['(','[',',',';',':','^','_','&','\\{','\\langle','\\lvert','\\sin','\\cos','\\tan','\\cot','\\sec','\\csc','\\log','\\ln','\\lim','\\max','\\min','\\sum','\\prod','\\int','\\colon']),
  // 不佔位置：不影響前後關係
  skip:/^(?:\s+|~|\\[,;:!> ]|\\(?:displaystyle|textstyle|scriptstyle|limits|nolimits|quad|qquad|(?:big|Big|bigg|Bigg)[lrm]?))$/,
};
/** 記號種類：skip（空白、字級）、op（關係或運算符號）、lead（後面的 +− 是正負號）、ord（數、變數、右括號…）。 */
function mbToken(k){return MB_SETS.skip.test(k)?'skip':MB_SETS.op.has(k)?'op':MB_SETS.lead.has(k)?'lead':'ord';}
/**
 * 一段數學式（不含 $）：在最外層的符號前面放 \opbrk，圓括號、方括號裡放 \opbrkin（逼不得已才斷）。
 * { }、\left…\right、\begin…\end 裡面 TeX 本來就不能斷，不處理。
 */
function mathOpBreaks(s){
  const toks=s.match(/\\(?:left|right)\s*(?:\\[A-Za-z]+|\\.|.)|\\(?:begin|end)\{[^}]*\}|\\[A-Za-z]+|\\[\s\S]|\s+|[\s\S]/gu)||[];
  let out='',sealed=0,paren=0,prev='lead';
  for(const k of toks){
    if(/^(?:\{|\\left(?![A-Za-z])|\\begin\{)/.test(k)){sealed++;out+=k;continue;}
    if(/^(?:\}|\\right(?![A-Za-z])|\\end\{)/.test(k)){sealed=Math.max(0,sealed-1);out+=k;if(!sealed)prev='ord';continue;}
    if(sealed){out+=k;continue;}
    const kind=mbToken(k);
    if(kind==='op'&&prev==='ord')out+=paren?'\\opbrkin':'\\opbrk';
    if(k==='('||k==='[')paren++;else if(k===')'||k===']')paren=Math.max(0,paren-1);
    out+=k;if(kind!=='skip')prev=kind;
  }
  return out;
}
/** 題幹、選項、詳解的文字：這一題用彈性斷行時，替行內數學式標出可以換行的地方。 */
function texMath(q,t){
  if(mbOf(q)!=='flex')return t;
  return splitMath(t).map(sg=>{
    const m=sg.m&&/^(\$(?!\$)|\\\()([\s\S]*)(\$|\\\))$/.exec(sg.t);
    return m?m[1]+mathOpBreaks(m[2])+m[3]:sg.t;
  }).join('');
}
/** 這一題的斷行方式和全卷不同時，放在文字最前面的切換指令。 */
const mbSwitchTex=q=>q&&q.mathBreak&&mbOf(q)!==mbOf()?`\\ExamMB{${mbOf(q)}}`:'';
