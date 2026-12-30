/* ============================================================
 * 輸出｜詳解裡放不下的算式：太寬、太長
 * ------------------------------------------------------------
 * 太寬＝計算證明題的方格裡，算式沒有可以換行的地方，比方格還寬；太長＝切不開的大括號、矩陣比一頁還高（longmath.js）。
 * 工作台只提醒是哪一題，由老師決定（記在 q.mathFit，存進考卷檔）：
 *   ''       還沒選：照原來的大小印，會超出去，編 PDF 前後都提醒
 *   'shrink' 縮小到放得下
 *   'self'   老師自己改寫：照原來的大小印，改短以前仍會提醒
 * 編 PDF 之前的寬度是在畫面外排一次量出來的（估計值）；編譯時類別檔再實際量，編譯頁會列出放不下的題目。
 *   wideTex(t)         給類別檔量寬度的 LaTeX
 *   wideMathOf(s,q)    量到的結果 {sol,stem}：放得下的比例，1＝放得下；還沒量好就排進去量，先當成放得下
 *   fitMath(root)      預覽和瀏覽器列印：選了「縮小」的題目，把太寬的算式縮小
 * ============================================================ */

const MATH_FIT_OPTS=[['','先提醒我'],['shrink','縮小到放得下'],['self','我自己調整']];
const mathFitOf=q=>pickOf(MATH_FIT_OPTS,q.mathFit,'');
const PDF_WIDER=1.08;      // 同一個算式，PDF 的字型比預覽寬這麼多（實際編譯量到 1.07～1.14 倍）
const FIT_SMALL=.6;         // 縮到不到原來的六成，字太小，再提醒一次
const WIDE_MIN_CHARS=14;    // 比這短的算式不可能超出半欄，不必量

const wideCandidate=sg=>sg.m&&!/^(?:\$\$|\\\[)/.test(sg.t)&&sg.t.replace(/\\(?:begin|end)\{[^}]*\}|\\opbrk(?:in)?(?![A-Za-z])|\s/g,'').length>=WIDE_MIN_CHARS;
const wideTex=sg=>wideCandidate(sg)?`\\ExamWideMath{${sg.t}}`:sg.t;
/** 放在詳解最前面：老師選了縮小。 */
const fitSwitchTex=q=>mathFitOf(q)==='shrink'?'\\ExamFitShrink ':'';

/** 每列幾題的方格裡，詳解一行有多寬（px；和瀏覽器列印同一套尺寸）。 */
function calcCellPx(s){
  const fs=16*bodyK(),pw=Math.floor(paperMM()[0]*MM2PX),col=qzTwo()?Math.floor((pw-2*PG_SIDE-QZ_GAP)/2):pw-2*PG_SIDE;
  return (calcColsOf(s)===1?col:(col-.6*fs)/2)-2*4.6*96/72.27-1.6*fs;
}

const WIDE={done:new Map(),want:new Map(),pdf:new Map(),pdfTall:new Map(),timer:0};
const wideKey=(s,q)=>JSON.stringify([q.sol,q.stem,q.mathBreak,S.cfg.mathBreak,S.cfg.parenSz,Math.round(calcCellPx(s)),bodyPt()]);
const NO_WIDE={sol:1,stem:1};

function wideMathOf(s,q){
  if(q.kind!=='calc'||![q.sol,q.stem].some(t=>splitMath(t||'').some(wideCandidate)))return NO_WIDE;
  const key=wideKey(s,q),pdf=WIDE.pdf.get(q.id),hit=WIDE.done.get(q.id);
  if(!hit||hit.key!==key){
    WIDE.want.set(q.id,{q,key,w:calcCellPx(s)});
    if(!WIDE.timer)WIDE.timer=setTimeout(measureWide,350);
    return hit||NO_WIDE;   // 還在打字：先用上一次的結果，提醒才不會一閃一閃
  }
  // 編譯時實際量到太寬，而題目後來沒改過：以編譯的結果為準
  return pdf===key&&hit.sol>=1?{...hit,sol:.99}:hit;
}

/** 在畫面外把等著量的題目排一次，結果有變就更新提醒。 */
async function measureWide(){
  const jobs=[...WIDE.want];WIDE.want.clear();
  const host=h('div',{class:'paper',style:`position:fixed;left:0;top:0;z-index:-1;visibility:hidden;padding:0;margin:0;box-shadow:none;font-size:${16*bodyK()}px;--bs:${bodyK()}`});
  const boxes=jobs.map(([,{q}])=>['sol','stem'].map(f=>{
    const d=h('div',{class:f==='sol'?'psol':'',style:'width:1px;padding:0;margin:0;border:0;font-size:inherit'});
    d.innerHTML=f==='sol'?solHtml(q.sol||'',q):richHtml(qp(q,q.stem),plainBlank);host.append(d);return d;
  }));
  document.body.append(host);
  try{typeset(host);await mjQ;}finally{WIDE.timer=0;}
  let changed=false;
  jobs.forEach(([id,{key,w}],i)=>{
    const [sol,stem]=boxes[i].map(b=>mathRoom(b,w)),old=WIDE.done.get(id)||NO_WIDE;
    if(old.sol!==sol||old.stem!==stem)changed=true;
    if(host.querySelector('mjx-container'))WIDE.done.set(id,{key,sol,stem});
  });
  host.remove();
  if(changed)wdUpdate(compute());
}

/** 一個算式最寬的一行（會換行的算式分成好幾個 svg）。 */
const mathWidth=m=>Math.max(0,...[...m.querySelectorAll(':scope>svg')].map(v=>v.getBoundingClientRect().width));
/** 這個算式最多能排多寬：它所在那一塊的內容寬。 */
function mathSpace(m){
  const b=m.closest('.sli,.psol,.b')||m.parentElement,cs=getComputedStyle(b);
  return b.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
}
/** 一塊內容裡，算式在 PDF 要縮到幾成才放得下（room＝一行的寬度）；都放得下是 1。box 排得極窄，能換行的地方都換了，剩下的最寬一截就是切不開的。 */
function mathRoom(box,room){
  return Math.min(1,...[...box.querySelectorAll('mjx-container')].map(m=>{
    const it=m.closest('.sli'),r=room-(it?parseFloat(getComputedStyle(it).paddingLeft):0),w=mathWidth(m)*PDF_WIDER;
    return w>r+1?+(r/w).toFixed(3):1;
  }));
}

function fitMath(root){
  root.querySelectorAll('.pvcalc>.psol.fitw mjx-container').forEach(m=>{
    m.style.removeProperty('font-size');
    const k=mathSpace(m)/mathWidth(m);
    if(k<.999)m.style.setProperty('font-size',(93.5*k*.99).toFixed(1)+'%','important');
  });
}

/** 編譯時量到有算式比一頁還長，而詳解後來沒改過。 */
const tallInPdf=q=>WIDE.pdfTall.has(q.id)&&WIDE.pdfTall.get(q.id)===q.sol;

/** 編譯頁說哪些題目放不下：記下來，讓檢查提醒列出這幾題，並打開提醒讓老師選。 */
function noteMisfits({wide,tall}){
  S.sections.forEach(s=>s.qs.forEach(q=>{
    if(wide.includes(q.id))WIDE.pdf.set(q.id,wideKey(s,q));
    if(tall.includes(q.id))WIDE.pdfTall.set(q.id,q.sol);
  }));
  wdUpdate(compute());
}

/** 提醒後面的兩個按鈕。選了就記在題目裡；「自行調整」順便跳到詳解。 */
function mathFitButtons(id,before){
  const q=S.sections.flatMap(s=>s.qs).find(x=>x.id===id);if(!q)return [];
  const pick=(v,then)=>e=>{e.stopPropagation();q.mathFit=v;rerender();if(then)then();};
  const btn=(v,t,title,then)=>h('button',{type:'button',class:'btn small fitpick','data-fit':v,title,'aria-pressed':mathFitOf(q)===v?'true':'false',onclick:pick(v,then)},t);
  return [btn('shrink','縮小','由工作台把這一題放不下的算式縮小到放得下'),
    btn('self','自行調整','不縮小，跳到這一題的詳解自己改寫',()=>{if(before)before();goWarn({q:id,f:'sol'});})];
}
