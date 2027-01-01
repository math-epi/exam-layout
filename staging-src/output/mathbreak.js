/* ============================================================
 * LaTeX 輸出｜行內數學式的斷行位置
 * ------------------------------------------------------------
 * TeX 只會斷在符號「後面」（= 留在行尾、後面的數掉到下一行）；預覽（MathJax）是斷在符號「前面」。
 * 「彈性斷行」要和預覽一致，所以在符號前面放 \opbrk（類別檔定義：可以在這裡換行），並由類別檔關掉符號後面的斷點。
 * 帶尺寸的指令（\mkern-3mu…）、括號大小指令（\big< …）連同後面的內容算一個記號（MB_TOKEN），\opbrk 才不會插進中間。
 * \mathrel{…}、\mathbin{…}（例如平行符號 \mathrel{/\!/}）整個算一個符號：只能在它前面換行，後面的 +、− 是正負號。
 * 入口 texMath(q,t)：看這一題的斷行方式，需要時逐段處理；mathOpBreaks 處理一段數學式；mbToken 判斷記號種類。
 * ============================================================ */

// © math.epi
const MB_SETS={
  // 等號、不等號等關係符號，與加減乘除等運算符號：前面可以換行
  op:new Set(('= < > ≤ ≥ ≠ ≈ + - − × ÷ · ± ∓ '+['le','leq','leqslant','leqq','ge','geq','geqslant','geqq','ne','neq','approx','equiv','sim','cong','perp','parallel','nparallel','npar','in','notin','subset','subseteq','to','rightarrow','Rightarrow','Leftrightarrow','implies','iff','not','lt','gt',
    'times','div','cdot','pm','mp','cup','cap','setminus','mathrel','mathbin'].map(x=>'\\'+x).join(' ')).split(' ')),
  // 後面接的 +、− 是正負號（不是加減）
  lead:new Set(['(','[',',',';',':','^','_','&','\\{','\\langle','\\lvert','\\sin','\\cos','\\tan','\\cot','\\sec','\\csc','\\log','\\ln','\\lim','\\max','\\min','\\sum','\\prod','\\int','\\colon',
    // 後面直接接的符號是它的內容（\sqrt-、\frac-…），中間不能插東西
    '\\sqrt','\\frac','\\dfrac','\\tfrac','\\cfrac','\\binom','\\mathop','\\mathord','\\mathopen','\\mathclose','\\mathpunct','\\mathinner','\\mathrm','\\mathbf','\\mathsf','\\boldsymbol','\\bm','\\overset','\\underset','\\stackrel','\\overline','\\underline','\\boxed','\\cancel','\\phantom','\\hphantom','\\vphantom','\\smash']),
  // 不佔位置：不影響前後關係
  skip:/^(?:\s+|~|\\[,;:!> ]|\\(?:displaystyle|textstyle|scriptstyle|limits|nolimits|quad|qquad)|\\(?:hskip|kern|mskip|mkern|vskip|raise|lower|penalty)(?![A-Za-z])[\s\S]*)$/,
  // 括號大小指令：連同後面的括號
  big:/^\\(?:big|Big|bigg|Bigg)([lrm]?)(?![A-Za-z])\s*([\s\S]+)$/,
};
// 帶尺寸的指令：\mkern-3mu、\hskip -1em plus 1em、\kern-\dimen0、\kern\dimexpr…\relax、\penalty-100
const MB_NUM='(?:\\\\(?:dim|glue|mu|num)expr(?![A-Za-z])[\\s\\S]*?\\\\relax(?![A-Za-z])|\\\\[A-Za-z]+\\d*|(?:\\d+(?:[.,]\\d*)?|[.,]\\d+)(?:\\s*(?:true\\s*)?(?:pt|mm|cm|em|ex|mu|in|pc|bp|dd|cc|sp))?)';
const MB_TOKEN=new RegExp([
  '\\\\textcolor\\s*\\{#[0-9A-Fa-f]{6}\\}\\s*\\{',
  '\\\\(?:left|right)(?![A-Za-z])\\s*(?:\\\\[A-Za-z]+|\\\\.|.)',
  '\\\\(?:hskip|kern|mskip|mkern|vskip|raise|lower|penalty)(?![A-Za-z])[\\s+-]*'+MB_NUM+'(?:\\s*(?:plus|minus)[\\s+-]*'+MB_NUM+')*',
  '\\\\(?:big|Big|bigg|Bigg)[lrm]?(?![A-Za-z])\\s*(?:\\\\[A-Za-z]+|\\\\.|[^\\\\{}])',
  '\\\\(?:begin|end)\\{[^}]*\\}','\\\\[A-Za-z]+','\\\\[\\s\\S]','\\s+','[\\s\\S]'].join('|'),'gu');
/** 記號種類：skip（空白、字級）、op（關係或運算符號）、lead（後面的 +− 是正負號）、ord（數、變數、右括號…）。 */
function mbToken(k){return MB_SETS.skip.test(k)?'skip':MB_SETS.op.has(k)?'op':MB_SETS.lead.has(k)?'lead':'ord';}
/**
 * 一段數學式（不含 $）：在最外層的符號前面放 \opbrk，圓括號、方括號裡放 \opbrkin（逼不得已才斷）。
 * { }、\left…\right、\begin…\end 裡面 TeX 本來就不能斷，不處理。
 */
function mathOpBreaks(s){
  const toks=s.match(MB_TOKEN)||[];
  let out='',color=0,sealed=0,paren=0,prev='lead',cls='',shut='ord';
  for(const k of toks){
    if(/^\\textcolor/.test(k)){if(sealed||/^[\^_]$/.test(cls))sealed++;else color++;out+=k;continue;}   // 改顏色的範圍裡照樣可以換行
    if(k==='}'&&!sealed&&color){color--;out+=k;continue;}
    if(/^(?:\{|\\left(?![A-Za-z])|\\begin\{)/.test(k)){if(!sealed)shut=k==='{'&&/^\\math(?:rel|bin)$/.test(cls)?'op':'ord';sealed++;out+=k;continue;}
    if(/^(?:\}|\\right(?![A-Za-z])|\\end\{)/.test(k)){sealed=Math.max(0,sealed-1);out+=k;if(!sealed){prev=shut;cls='';}continue;}
    if(sealed){out+=k;continue;}
    const big=MB_SETS.big.exec(k),d=big?big[2]:k; // \big( 和 ( 一樣看待
    const kind=big&&!/^[(\[]$/.test(d)?(big[1]==='l'?'lead':'ord'):mbToken(d);
    if(kind==='op'&&prev==='ord')out+=paren?'\\opbrkin':'\\opbrk';
    if(d==='('||d==='[')paren++;else if(d===')'||d===']')paren=Math.max(0,paren-1);
    out+=k;if(kind!=='skip'){prev=kind;cls=k;}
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
