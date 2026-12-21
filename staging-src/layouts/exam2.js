/* ============================================================
 * 版型｜段考版型（兩列無框，附答案卷）
 * ------------------------------------------------------------
 * 狀態整理（ex2State）、進入／離開時的設定（ex2Apply／ex2Leave）、版頭繪製（ex2HeadEl）、設定面板（tuneHeadEx2）。
 * ============================================================ */

function ex2State(full){
  S={v:1,nextId:1,nextFig:1,figs:[],cfg:Object.assign(defaultCfg(),{titleMode:'fill'}),sections:[]};
  Object.assign(S.cfg,{grade:'三年級',subject:'數學甲',examType:'第二次期中考',scope:full?'數學甲(上) 第 1 章 數列與極限':'',fillName:'填充題',multiN:5});
  ex2Apply();
  S.cfg.top=[noteBlock(full?'範圍：數學甲(上) 第 1 章 數列與極限\n作答時間：50 分鐘　總分：100 分':'範圍：\n作答時間：　　分鐘　總分：　　分')];
  const sec=(type,name,pts,desc)=>{const s=newSection(type);s.name=name;s.pts=full?pts:'';s.desc=desc;S.sections.push(s);return s;};
  const m=sec('multi','多重選擇題','7','錯 1 個選項得 5 分，錯 2 個選項得 3 分，錯 3 個選項以上或未作答得 0 分');
  const f=sec('fill','填充題','7','答案請化為最簡分數，否則不予計分');
  const x=sec('mixed','混合題','',full?'非選擇題請寫出計算過程或理由，否則酌予扣分':'非選擇題請寫出計算過程或理由');
  S.cfg.multiP1='5';S.cfg.multiP2='3';S.cfg.multiP3='0';
  if(!full){S.cfg.multiP1=S.cfg.multiP2=S.cfg.multiP3='';m.desc='';
    const nq=k=>{const q=newQ(k);q.nl=true;return q;};
    for(let i=0;i<4;i++)m.qs.push(nq('multi'));
    for(let i=0;i<8;i++){const q=nq('fill');q.stem='\\blank ';q.space='45';f.qs.push(q);}
    const g=nq('group');x.qs.push(g,nq('open'),nq('fill'));x.qs[2].stem='\\blank ';return;}
  const mq=(stem,opts,ans,cols)=>{const q=newQ('multi');Object.assign(q,{stem,opts,ans,cols});m.qs.push(q);};
  mq(R`關於數列 $\langle a_n\rangle$ 的敘述，請選出正確的選項。`,[R`若 $a_n=\dfrac{1}{n}$，則 $\displaystyle\lim_{n\to\infty}a_n=0$`,R`若 $a_n=(-1)^n$，則 $\langle a_n\rangle$ 收斂`,R`若 $\langle a_n\rangle$ 收斂，則 $\langle a_n^2\rangle$ 也收斂`,R`若 $\langle a_n^2\rangle$ 收斂，則 $\langle a_n\rangle$ 也收斂`,R`若 $a_n=\left(\dfrac{2}{3}\right)^n$，則 $\langle a_n\rangle$ 收斂`],'ACE',1);
  mq(R`下列哪些無窮等比級數收斂？`,[R`$\displaystyle\sum_{n=1}^{\infty}\left(\dfrac12\right)^n$`,R`$\displaystyle\sum_{n=1}^{\infty}\left(-\dfrac34\right)^n$`,R`$\displaystyle\sum_{n=1}^{\infty}1^n$`,R`$\displaystyle\sum_{n=1}^{\infty}\left(\dfrac{\sqrt5}{2}\right)^n$`,R`$\displaystyle\sum_{n=1}^{\infty}(0.9)^n$`],'ABE',2);
  mq(R`設 $f(x)=x^2-4x+3$，請選出正確的選項。`,[R`$f(1)=0$`,R`$f(x)$ 的最小值為 $-1$`,R`方程式 $f(x)=0$ 有兩個相異實根`,R`$y=f(x)$ 圖形的對稱軸為 $x=-2$`,R`$\displaystyle\lim_{x\to 3}\dfrac{f(x)}{x-3}=2$`],'ABCE',2);
  mq(R`下列哪些極限值等於 $1$？`,[R`$\displaystyle\lim_{n\to\infty}\dfrac{n+1}{n}$`,R`$\displaystyle\lim_{n\to\infty}\dfrac{n^2}{2n^2+1}$`,R`$\displaystyle\lim_{x\to 0}(x+1)$`,R`$\displaystyle\sum_{n=1}^{\infty}\left(\dfrac12\right)^n$`,R`$\displaystyle\lim_{x\to 1}\dfrac{x^2-1}{x-1}$`],'ACD',2);
  [[R`$\displaystyle\lim_{n\to\infty}\dfrac{3n^2+2n}{n^2+5}$ 之值為 \blank 。`,'3'],[R`無窮等比級數 $\displaystyle\sum_{n=1}^{\infty}\left(\dfrac13\right)^n$ 之和為 \blank 。`,R`\dfrac{1}{2}`],
   [R`$\displaystyle\lim_{x\to 2}\dfrac{x^2-4}{x-2}$ 之值為 \blank 。`,'4'],[R`循環小數 $0.\overline{36}$ 化為最簡分數為 \blank 。`,R`\dfrac{4}{11}`],
   [R`已知 $\displaystyle\lim_{x\to 1}\dfrac{x^2+ax+b}{x-1}=5$，則數對 $(a,b)=$ \blank 。`,'(3,-4)'],[R`設 $a_1=1$，$a_{n+1}=\dfrac12 a_n+3$，則 $\displaystyle\lim_{n\to\infty}a_n=$ \blank 。`,'6'],
   [R`$\displaystyle\lim_{n\to\infty}\left(\sqrt{n^2+4n}-n\right)$ 之值為 \blank 。`,'2'],[R`若函數 $f(x)=\begin{cases}x+k, & x\ge 1\\ 2x^2, & x<1\end{cases}$ 在 $x=1$ 處連續，則 $k=$ \blank 。`,'1']
  ].forEach(([st,a])=>{const q=newQ('fill');q.stem=st;q.ans=a;q.space='45';f.qs.push(q);});
  {const g=newQ('group');g.stem=R`已知二次多項式 $f(x)$ 滿足 $\displaystyle\lim_{x\to 1}\dfrac{f(x)}{x-1}=2$ 且 $\displaystyle\lim_{x\to 3}\dfrac{f(x)}{x-3}=-2$，試回答下列問題。`;x.qs.push(g);}
  {const q=newQ('open');q.stem=R`試求 $f(x)$。（非選擇題，6 分）`;q.pts='6';q.space='90';q.sol=R`$f(1)=f(3)=0$，設 $f(x)=k(x-1)(x-3)$。由 $\displaystyle\lim_{x\to 1}\dfrac{f(x)}{x-1}=-2k=2$ 得 $k=-1$，故 $f(x)=-(x-1)(x-3)$。`;x.qs.push(q);}
  {const q=newQ('fill');q.stem=R`$\displaystyle\lim_{x\to\infty}\dfrac{f(x)}{2x^2+1}$ 之值為 \blank 。（填充題，4 分）`;q.ans=R`-\dfrac{1}{2}`;q.pts='4';q.space='45';x.qs.push(q);}
}

const ex2HfBox=()=>{const C=S.cfg,g={'一年級':'高一','二年級':'高二','三年級':'高三'}[cval(C.grade)]||cval(C.grade),t=g+String(cval(C.subject)||'').replace(/科$/,'');return t?'\\ExamFrame{'+t+'}':'';};
const EX2_HR='第 【頁碼】 頁／共 【總頁數】 頁';

function ex2Apply(){
  const C=S.cfg;

  C.ex2Prev=clone({paper:C.paper,card:C.card,optStyle:C.optStyle,titleSuffix:C.titleSuffix,suffixCustom:!!C.suffixCustom,sheet:getSheet().on,hf:C.hf||null});
  Object.assign(C,{hdStyle:'exam2',paper:'b4',card:'none',optStyle:'letter',titleSuffix:'試題卷',suffixCustom:true});
  C.hf={hl:ex2HfBox(),hc:'',hr:EX2_HR,fl:'',fc:'',fr:'',onePage:true};
  getSheet().on=true;
}

function ex2Leave(){
  const C=S.cfg,P=isObj(C.ex2Prev)?C.ex2Prev:defaultCfg(),F=getHF(C);
  if(F.hl===ex2HfBox()&&F.hr===EX2_HR){if(P.hf)C.hf=clone(P.hf);else delete C.hf;}
  [['paper','b4'],['card','none'],['optStyle','letter']].forEach(([k,v])=>{if(C[k]===v&&P[k]!==undefined)C[k]=P[k];});
  if(C.titleSuffix==='試題卷'){C.titleSuffix=P.titleSuffix;C.suffixCustom=!!P.suffixCustom;}
  getSheet().on=P.sheet===true;
  delete C.ex2Prev;
}

function ex2HeadEl(){
  const t=h('div',{class:'ex2-t'});titleFill(t,S.cfg);
  return h('div',{class:'hd ex2'},...idCompose(S.cfg,t,idEl(S.cfg,'u'),h('div',{class:'pgc ex2-pg'},h('span',{},'共 1 頁'))).filter(Boolean));
}

function tuneHeadEx2(ctx){
  const C=S.cfg,head=ctx.head;
    const keep=head.children[0],title=head.children[1];head.replaceChildren(keep,title);
    const el=head.querySelector('#cfg_scope'),f=el&&el.closest('.f');if(f)f.style.display='none';
  }

const LAYOUT_EXAM2={name:'段考版型：兩列無框（附答案卷）',tuneHead:ctx=>tuneHeadEx2(ctx),headEl:()=>ex2HeadEl(),idRow:true,ex2:true,line:true,two:true,enter:()=>ex2Apply(),leave:()=>ex2Leave(),enterMsg:'已套用段考版型：紙張 B4、不讀卡、選項用 (A)(B)、附答案卷。題目沒有變動。'};
