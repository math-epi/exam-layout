/* ============================================================
 * 題目摘要｜把題目寫成一行看得懂的字
 * ------------------------------------------------------------
 * 題目卡的標題列、「移到…」清單、題號提示用。只拆解這一題的文字，不經過 MathJax，也不讀整頁。
 * 流程：peekNodes() 把題目拆成節點 → peekDom() 變成畫面上的字（次方、下標、線段、向量照樣式顯示）
 *                                   → peekPlain() 變成純文字（title 提示用）。
 * 節點是字串，或 {k:種類, c:子節點}；種類：sup 次方、sub 下標、over 上橫線（只用在循環小數等，線段不畫線）。
 * 只在拆解途中出現的種類：frac 分數、fn 函數名稱，由 peekJoin() 依左右的字決定要不要加括號或空格；
 * word 是要加上「向量」「弧」的字，由 peekTidy() 看前面是不是已經寫了。
 * 寫法和講義工作台的標題列一致：向量AB、弧AB、{x+y=3；x−y=1、［矩陣］、［表格］、（只有圖）。
 * ============================================================ */

const PEEK_MAX=90,PEEK_DEEP=30;   // 最多顯示的字數；括號最多拆幾層
const PEEK_BLANK='＿＿';

/** 'a α b β' → {a:'α', b:'β'} */
const peekMap=t=>{const a=t.trim().split(/\s+/),o=Object.create(null);for(let i=0;i<a.length;i+=2)o[a[i]]=a[i+1];return o;};
const PEEK_SYM=peekMap(`
  alpha α beta β gamma γ delta δ epsilon ε varepsilon ε zeta ζ eta η theta θ vartheta θ iota ι kappa κ lambda λ mu μ nu ν xi ξ
  pi π rho ρ sigma σ tau τ upsilon υ phi φ varphi φ chi χ psi ψ omega ω
  Gamma Γ Delta Δ Theta Θ Lambda Λ Xi Ξ Pi Π Sigma Σ Phi Φ Psi Ψ Omega Ω
  times × div ÷ pm ± mp ∓ cdot · ast * star ⋆ circ ∘ bullet • oplus ⊕
  le ≤ leq ≤ leqq ≦ leqslant ≤ ge ≥ geq ≥ geqq ≧ geqslant ≥ ne ≠ neq ≠ lt < gt > ll ≪ gg ≫
  approx ≈ equiv ≡ cong ≅ sim ～ simeq ≃ propto ∝ mid | vert | Vert ‖ lvert | rvert | lVert ‖ rVert ‖
  in ∈ notin ∉ ni ∋ subset ⊂ subseteq ⊆ supset ⊃ supseteq ⊇ cap ∩ cup ∪ bigcap ⋂ bigcup ⋃ setminus \\ emptyset ∅ varnothing ∅
  forall ∀ exists ∃ neg ¬ land ∧ wedge ∧ lor ∨ vee ∨ therefore ∴ because ∵
  to → rightarrow → longrightarrow → leftarrow ← leftrightarrow ↔ Rightarrow ⇒ Longrightarrow ⇒ implies ⇒ Leftarrow ⇐
  Leftrightarrow ⇔ Longleftrightarrow ⇔ iff ⇔ mapsto ↦ uparrow ↑ downarrow ↓ xrightarrow →
  sum Σ prod ∏ int ∫ iint ∬ iiint ∭ oint ∮ partial ∂ nabla ∇ infty ∞ prime ′ surd √
  angle ∠ measuredangle ∡ triangle △ bigtriangleup △ square □ Box □ parallel ∥ npar ∦ nparallel ∦ perp ⊥ degree °
  dots … ldots … cdots ⋯ vdots ⋮ ddots ⋱ frown ⌢ ell ℓ hbar ℏ Re Re Im Im
  langle ⟨ rangle ⟩ lceil ⌈ rceil ⌉ lfloor ⌊ rfloor ⌋ lbrace { rbrace } lbrack [ rbrack ] backslash \\
  textasciitilde ~ textbullet • textbackslash \\ snplus +`);
const PEEK_BB=peekMap('R ℝ N ℕ Z ℤ Q ℚ C ℂ P ℙ');
const PEEK_FN=new Set('sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh log ln lg exp lim max min gcd lcm det dim deg arg'.split(' '));
const PEEK_GAP=new Set(['quad','qquad','par','newline','hfill','enspace','thinspace','space']);
// 只影響排版的指令：連同後面這麼多個參數一起略過
const PEEK_SKIP=peekMap(`hspace 1 vspace 1 kern 0 phantom 1 hphantom 1 vphantom 1 color 1 pagecolor 1 fontsize 2 rule 2 includegraphics 1
  setlength 2 addtolength 2 linespread 1 label 1 tag 1 hrule 0 cline 1`);
// 前面幾個參數是設定、最後一個才是內容的指令
const PEEK_LAST=peekMap('textcolor 1 colorbox 1 fcolorbox 2 raisebox 1 parbox 1 makebox 0 enclose 1 resizebox 2 scalebox 1 href 1');
const PEEK_OVER=new Set(['overline','bar']);
const PEEK_TEXT=new Set(['text','textrm','textsf','mbox','hbox','textnormal']);
const PEEK_LIMIT=new Set(['overset','underset','stackrel']);
const PEEK_WORD={vv:'向量',vec:'向量',overrightarrow:'向量',overrightharp:'向量',overparen:'弧',wideparen:'弧'};
// 整塊用名稱代替的環境
const PEEK_BLOCK={matrix:'［矩陣］',pmatrix:'［矩陣］',bmatrix:'［矩陣］',Bmatrix:'［矩陣］',smallmatrix:'［矩陣］',vmatrix:'［行列式］',Vmatrix:'［行列式］',tabular:'［表格］',tikzpicture:''};
const PEEK_SPACED=/^(?:cases|array)$/;   // 這些環境的 & 是分欄，其他的只是對齊

const peekPlain=ns=>ns.map(n=>typeof n==='string'?n:peekPlainOf(n)).join('');
function peekPlainOf(n){
  const t=peekPlain(n.c);
  if(n.k==='over')return [...t].map(x=>x+'\u0305').join('');
  if(n.k!=='sup'&&n.k!=='sub')return t;
  const from=n.k==='sup'?'0123456789+−=()n':'0123456789+−=()n',to=n.k==='sup'?'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ':'₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₙ';
  if([...t].every(x=>from.includes(x)))return [...t].map(x=>to[from.indexOf(x)]).join('');
  return (n.k==='sup'?'^':'_')+([...t].length>1?'('+t+')':t);
}
const PEEK_TAG={sup:['sup',''],sub:['sub',''],over:['span','pk-over']};
const peekDom=ns=>ns.map(n=>typeof n==='string'?n:h(PEEK_TAG[n.k][0],{class:PEEK_TAG[n.k][1]||null},...peekDom(n.c)));

/** 分數的上下兩部分：不只一項時加括號，免得 1/(2x) 看成 (1/2)x。 */
function peekFracPart(ns,bottom){
  const t=peekPlain(ns);
  return (bottom?/^(?:[\d.]+|.|√.|＿+)$/u:/^[^+−±∓=<>≤≥、,，；/]*$/u).test(t)?ns:['(',...ns,')'];
}
const peekFrac=n=>[...peekFracPart(n.a,false),'/',...peekFracPart(n.b,true)];
/** 分數緊接著別的數或字母時，整個分數加括號；函數名稱後面接字母或數字時空一格。 */
function peekJoin(ns){
  const out=[],glue=/^[\p{Script=Latin}\p{Script=Greek}\p{N}(√∠]/u;
  const head=x=>x===undefined?'':typeof x==='string'?x:x.k==='frac'?'1':x.k==='fn'?'':x.k==='sup'||x.k==='sub'?'':peekPlain(x.c);
  ns.forEach((n,i)=>{
    const prev=ns[i-1],next=ns[i+1];
    if(n.k==='fn')out.push(/[\p{Script=Latin}\p{Script=Greek}]$/u.test(typeof prev==='string'?prev:prev&&prev.k==='fn'?'a':'')?' ':'',n.t,next&&next.k!=='frac'&&/^[\p{Script=Latin}\p{Script=Greek}\p{N}]/u.test(head(next))?' ':'');
    else if(n.k==='frac'){
      const wrap=(prev!==undefined&&(typeof prev==='string'?/[\p{Script=Latin}\p{Script=Greek}\p{N})]$/u.test(prev):prev.k==='fn'||prev.k==='frac'))||(next!==undefined&&(next.k==='sup'||next.k==='frac'||glue.test(head(next))));
      if(prev&&(prev.k==='sup'||prev.k==='sub'))out.push(' ');
      out.push(...(wrap?['(',...peekFrac(n),')']:peekFrac(n)));
    }else out.push(n);
  });
  return out.filter(x=>x!=='');
}

/** 拆解器：一次讀一個字元或一個指令。字數夠了（left 用完）就停，題目再長也只讀前面。 */
class PeekScan{
  constructor(src,max){this.s=src;this.i=0;this.left=max;this.deep=0;}
  get done(){return this.i>=this.s.length||this.left<=0;}
  eat(re){re.lastIndex=this.i;const m=re.exec(this.s);if(m)this.i=re.lastIndex;return m;}

  /** 讀到 stop（正規式）為止，回傳節點 */
  seq(math,stop){
    const out=[];
    while(!this.done){
      if(stop&&this.eat(stop))break;
      const at=this.i,n=math?this.mathAtom():this.textAtom();
      if(this.i===at)this.i++;                       // 保險：一定要往前走
      for(const x of n){if(typeof x==='string')this.left-=x.length;out.push(x);}
    }
    return peekJoin(out);                            // 忘了打 $ 時，分數會出現在文字裡，也要處理
  }
  group(math){
    if(this.deep>=PEEK_DEEP){this.left=0;return [];}
    this.deep++;const r=this.seq(math,/\}/y);this.deep--;return r;
  }
  /** 指令的參數：{…} 或緊接著的一個字元、一個指令 */
  arg(math=true){
    this.eat(/\s+/y);
    if(this.eat(/\{/y))return this.group(math);
    if(this.done)return [];
    return math?peekJoin(this.deep<PEEK_DEEP?this.nested(()=>this.mathAtom()):[this.s[this.i++]]):peekJoin(this.textAtom());
  }
  nested(f){this.deep++;const r=f();this.deep--;return r;}
  skipArgs(n){for(this.eat(/\s*\[[^\]]*\]/y);n>0;n--)if(!this.eat(/\s*\{/y))break;else this.skipGroup();}
  /** 略過一組大括號（開頭的 { 已讀） */
  skipGroup(){
    for(let d=1;this.i<this.s.length&&d;this.i++){const c=this.s[this.i];if(c==='\\')this.i++;else if(c==='{')d++;else if(c==='}')d--;}
  }

  textAtom(){
    if(this.eat(/\$\$/y))return this.seq(true,/\$\$/y);
    if(this.eat(/\$/y))return this.seq(true,/\$/y);
    if(this.eat(/\\\[/y))return this.seq(true,/\\\]/y);
    if(this.eat(/\\\(/y))return this.seq(true,/\\\)/y);
    if(this.eat(/\s+|~/y))return [' '];
    if(this.eat(/\{/y))return this.group(false);
    if(this.eat(/\}/y))return [];
    if(this.s[this.i]==='\\')return this.command(false);
    return this.eat(/[^\\${}~\s]/uy)||[];
  }
  mathAtom(){
    if(this.eat(/\s+|~/y))return [];
    if(this.eat(/\{/y))return this.group(true);
    if(this.eat(/\}/y))return [];
    if(this.eat(/\^/y))return this.sup();
    if(this.eat(/_/y))return [{k:'sub',c:this.arg()}];
    if(this.eat(/'/y))return ['′'];
    if(this.eat(/-/y))return ['−'];
    if(this.eat(/&/y))return [this.spaced&&!/^\s*=/.test(this.s.slice(this.i,this.i+9))?' ':''];
    if(this.s[this.i]==='\\')return this.command(true);
    return this.eat(/[^\s]/uy)||[];
  }
  sup(){
    const c=this.arg(),t=peekPlain(c);
    return t==='∘'||t==='°'?['°']:/^′+$/.test(t)?[t]:[{k:'sup',c}];
  }

  command(math){
    if(this.eat(/\\\\(?:\{\})?\s*(?:\[[^\]\n]*\])?/y))return [math&&this.rows?'；':' '];
    const m=this.eat(/\\([A-Za-z]+)\*?/y);
    if(!m){const c=this.s[this.i+1]||'';this.i+=2;return /[%$#&_{}]/.test(c)?[c]:c==='|'?['‖']:c===' '||(!math&&/[,;:]/.test(c))?[' ']:[];}
    return this.named(m[1],math);
  }
  named(c,math){
    if(c==='blank')return [PEEK_BLANK];
    if(c==='sn'){this.skipArgs(1);return [PEEK_BLANK];}
    if(c==='begin')return this.env(math);
    if(c==='end'){this.skipArgs(1);return [];}
    if(c==='left'&&this.eat(/\s*(?:[[(|]|\\[lr]?vert)\s*(?=\\begin\{array\})/y))return this.boxedArray();
    if(/^(?:left|right|[bB]igg?[lrm]?)$/.test(c)){this.eat(/\s*\./y);return [];}
    if(/^[dtc]?frac$/.test(c))return [{k:'frac',a:this.arg(),b:this.arg(),c:[]}];
    if(/^[dt]?binom$/.test(c))return ['C(',...this.arg(),',',...this.arg(),')'];
    if(c==='sqrt')return this.root();
    if(PEEK_LIMIT.has(c))return this.limit(c);
    if(PEEK_OVER.has(c))return this.over();
    if(c in PEEK_WORD)return [{k:'word',t:PEEK_WORD[c],c:this.arg()}];
    if(c==='mathbb'){const t=this.arg();return [PEEK_BB[peekPlain(t)]||peekPlain(t)];}
    if(PEEK_TEXT.has(c))return this.arg(false);
    if(c==='textcircled'){const t=peekPlain(this.arg(false)).trim();return [/^([1-9]|1\d|20)$/.test(t)?String.fromCharCode(0x245F+ +t):'('+t+')'];}
    if(c==='operatorname')return [{k:'fn',t:peekPlain(this.arg()),c:[]}];
    if(c==='not'){const t=peekPlain(this.arg());return [t==='='?'≠':t==='∈'?'∉':t+'\u0338'];}
    if(c in PEEK_SKIP){this.skipArgs(+PEEK_SKIP[c]);if(c==='kern')this.eat(/\s*-?[\d.]+\s*[a-z]{2}/y);return [];}
    if(c in PEEK_LAST){this.skipArgs(+PEEK_LAST[c]);this.eat(/\s*\[[^\]]*\]/y);return this.arg(math);}
    if(PEEK_GAP.has(c))return [' '];
    if(math&&PEEK_FN.has(c))return [{k:'fn',t:c,c:[]}];
    if(!math)this.eat(/\s+/y);
    return c in PEEK_SYM?[PEEK_SYM[c]]:[];           // 其他指令（粗體、底線、字級…）只略過指令，後面的 {…} 照常讀
  }
  root(){
    const m=this.eat(/\s*\[([^\]]*)\]/y),deg=m?[{k:'sup',c:peekNodes('$'+m[1]+'$',9)}]:[],c=this.arg();
    return [...deg,'√',...(/^(?:[\d.]+|.|＿+)$/u.test(peekPlain(c))?c:['(',...c,')'])];
  }
  /** 上橫線：單一字母寫 z̄，線段只寫 AB，其他（循環小數、共軛）畫線 */
  over(){
    const c=this.arg(),t=peekPlain(c);
    return /^\p{L}$/u.test(t)?[t+'\u0304']:/^[A-Z]+$/.test(t)?[t]:[{k:'over',c}];
  }
  /** 上面或下面加記號：\overset{\frown}{AB} 是弧，加箭頭的是向量，其他只留主體；\underset 的下方當下標 */
  limit(c){
    const mark=this.arg(),c2=this.arg(),t=peekPlain(mark);
    if(c==='underset')return [...c2,{k:'sub',c:mark}];
    return t==='⌢'||/^[→⇀]$/.test(t)&&!/^[=→]?$/.test(peekPlain(c2))?[{k:'word',t:t==='⌢'?'弧':'向量',c:c2}]:c2;
  }
  /** 用括號或直線框起來的 array：是矩陣或行列式，不逐格寫出來（開頭的括號已讀） */
  boxedArray(){
    const bar=/[|t]\s*$/.test(this.s.slice(0,this.i));
    this.skipTo(/\\end\{array\}/y);this.eat(/\s*\\right\s*(?:[\])|.]|\\[lr]?vert)/y);
    return [bar?'［行列式］':'［矩陣］'];
  }
  env(math){
    const m=this.eat(/\s*\{([A-Za-z]+)\*?\}/y),name=m?m[1]:'';
    const end=new RegExp('\\\\end\\{'+name+'\\*?\\}','y');
    if(name in PEEK_BLOCK){this.skipTo(end);return [PEEK_BLOCK[name]];}
    if(name==='array')this.skipArgs(1);
    return math||/^(?:align|aligned|equation|gather|split)/.test(name)?this.rowsOf(name,end):[];
  }
  skipTo(re){const g=new RegExp(re.source,'g');g.lastIndex=this.i;this.i=g.exec(this.s)?g.lastIndex:this.s.length;}
  rowsOf(name,end){
    if(this.deep>=PEEK_DEEP){this.left=0;return [];}
    const old=[this.rows,this.spaced];
    this.rows=true;this.spaced=PEEK_SPACED.test(name);
    const ns=this.nested(()=>this.seq(true,end));
    [this.rows,this.spaced]=old;
    while(ns.length&&/^[；\s]$/.test(ns[ns.length-1]))ns.pop();
    return name==='cases'?['{',...ns]:ns;
  }
}

/** 相鄰的字串併成一個，連續空白併成一格 */
function peekTidy(ns){
  const out=[],wrote=(a,t)=>peekPlain(a.slice(-4)).trimEnd().endsWith(t);
  ns.flatMap((n,i)=>n.k!=='word'?[n]:[wrote(ns.slice(0,i),n.t)?'':n.t,...n.c]).forEach(n=>{
    if(typeof n!=='string')out.push({k:n.k,c:peekTidy(n.c)});
    else if(typeof out[out.length-1]==='string')out[out.length-1]+=n;
    else out.push(n);
  });
  return out.map(n=>typeof n==='string'?n.replace(/\s+/g,' '):n);
}
function peekNodes(stem,max){
  const p=new PeekScan(String(stem||'').replace(FIG_MARK_RE,''),max),ns=peekTidy(p.seq(false));
  if(typeof ns[0]==='string')ns[0]=ns[0].trimStart();
  if(p.left<=0&&!p.done||p.i<p.s.length)ns.push('…');
  return ns;
}

/** 題目標題列的內容（放進 h() 或 replaceChildren 用的節點） */
const peekNone=q=>figIds(q).length||/【插圖|\\begin\{tikzpicture\}/.test(q.stem||'')?'（只有圖）':'（尚未輸入題目）';
function stemPeek(q,max=PEEK_MAX){const ns=peekNodes(q.stem,max);return peekPlain(ns).trim()?peekDom(ns):[peekNone(q)];}
/** 同一段內容的純文字（title 提示用） */
function stemPeekText(q,max=PEEK_MAX){return peekPlain(peekNodes(q.stem,max)).trim()||peekNone(q);}
