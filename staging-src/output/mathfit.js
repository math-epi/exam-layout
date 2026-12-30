/* ============================================================
 * 輸出｜詳解裡放不下的算式：太寬、太長
 * ------------------------------------------------------------
 * 太寬＝計算證明題的方格裡，算式沒有可以換行的地方，比方格還寬；太長＝切不開的大括號、矩陣比一頁還高（longmath.js）。
 * 工作台只提醒是哪一題，由老師決定（記在 q.mathFit，存進考卷檔）：
 *   ''       還沒選：照原來的大小印，會超出去，編 PDF 前後都提醒
 *   'shrink' 縮小到放得下
 *   'self'   老師自己改寫：照原來的大小印，改短以前仍會提醒
 * 編 PDF 之前的寬度是在畫面外排一次量出來的（估計值）；編譯時類別檔再實際量，編譯頁會列出放不下的題目。
 *   wideTex(line,one)  給類別檔量寬度的 LaTeX
 *   wideMathOf(s,q)    量到的結果 {sol,stem}：放得下的比例，1＝放得下；還沒量好就排進去量，先當成放得下
 *   wideInPdf(s,q)     編譯時實際量到太寬
 *   wideHints(paper)   預覽上，直接放在太寬的算式下面的提醒
 *   fitMath(root)      預覽和瀏覽器列印：選了「縮小」的題目，把太寬的算式縮小
 * ============================================================ */

const MATH_FIT_OPTS=[['','先提醒我'],['shrink','縮小到放得下'],['self','我自己調整']];
const mathFitOf=q=>pickOf(MATH_FIT_OPTS,q.mathFit,'');
const PDF_WIDER=1.13;       // 同一個算式，PDF 比預覽寬這麼多（35 種算式實際編譯：多半 1.06～1.13 倍）；寧可多提醒，不要漏掉
const PDF_WIDER_IN={frac:1.07,dfrac:1.10,text:1.08};   // 分數（小、大）和算式裡的中文寬得比較少（20 種實測：最多 1.06、1.09、1.07 倍）
const CASES_EXTRA=1.6;      // cases 在 PDF 的欄距更寬，再加這麼多字
const FIT_SMALL=.8;         // 縮到不到原來的八成，次方和下標太小，建議改用別的做法
const WIDE_MIN_CHARS=14;    // 比這短的算式不可能超出半欄，不必量

const MATH_LEN=t=>t.replace(/\\(?:begin|end)\{[^}]*\}|\\opbrk(?:in)?(?![A-Za-z])|\s/g,'').length;
const DISPLAY_MATH=/^(?:\$\$([\s\S]*)\$\$|\\\[([\s\S]*)\\\])$/;
// 緊貼著算式、中間不能換行的字：後面的標點和英數字、前面的左括號和英數字（指令的名字不算）
const GLUE_AFTER=/^[，。、；：！？）」』】》〉…—,.;:!?)A-Za-z0-9]+/, GLUE_BEFORE=/(?:^|[^\\A-Za-z0-9{（「『【《〈(])([（「『【《〈(A-Za-z0-9]+)$/;
/**
 * 把一行文字切成一段一段，連在一起、中間不能換行的算式和標點合成一段：$S=$$\begin{aligned}…$。
 * 回傳 [{t,parts}]：parts＝這一段裡的 [{t,m}]，一般文字沒有 parts；display＝自己占一行的 $$…$$。
 */
function wideRuns(line){
  const out=[];let run=null;
  const text=t=>{if(t)out.push({t});},end=()=>{if(run){run.t=run.parts.map(x=>x.t).join('');out.push(run);run=null;}};
  splitMath(line).forEach(sg=>{
    if(sg.m&&DISPLAY_MATH.test(sg.t)){end();out.push({t:sg.t,parts:[sg],display:true});return;}
    if(sg.m){
      if(!run){
        run={parts:[]};
        const last=out[out.length-1],g=last&&!last.parts&&GLUE_BEFORE.exec(last.t);
        if(g){last.t=last.t.slice(0,-g[1].length);run.parts.push({t:g[1],m:false});if(!last.t)out.pop();}
      }
      run.parts.push(sg);return;
    }
    const g=run&&GLUE_AFTER.exec(sg.t),n=g?g[0].length:0;
    if(n)run.parts.push({t:g[0],m:false});
    if(n<sg.t.length||!run){end();text(sg.t.slice(n));}
  });
  end();return out;
}
const wideCandidate=r=>!!r.parts&&r.parts.reduce((a,x)=>a+(x.m?MATH_LEN(x.t):x.t.length),0)>=WIDE_MIN_CHARS;
/** 一行詳解的 LaTeX：可能太寬的算式交給類別檔量；one(sg) 處理每一個算式（太長的檢查）。 */
const wideTex=(line,one)=>wideRuns(line).map(r=>{
  if(!r.parts)return r.t;
  const t=r.parts.map(x=>x.m?one(x):x.t).join('');
  if(!wideCandidate(r))return t;
  if(!r.display)return `\\ExamWideMath{${t}}`;
  const d=DISPLAY_MATH.exec(r.t);return `\\ExamWideDisplay{${t}}{$\\displaystyle ${d[1]||d[2]}$}`;
}).join('');

/** 放在詳解最前面：老師選了縮小。 */
const fitSwitchTex=q=>mathFitOf(q)==='shrink'?'\\ExamFitShrink ':'';

/** 每列幾題的方格裡，詳解一行有多寬（px；和瀏覽器列印同一套尺寸）。 */
function calcCellPx(s){
  const fs=16*bodyK(),pw=Math.floor(paperMM()[0]*MM2PX),col=qzTwo()?Math.floor((pw-2*PG_SIDE-QZ_GAP)/2):pw-2*PG_SIDE;
  return (calcColsOf(s)===1?col:(col-.6*fs)/2)-2*4.6*96/72.27-1.6*fs;
}

const WIDE={done:new Map(),want:new Map(),pdf:new Map(),pdfTall:new Map(),timer:0};
const wideKey=(s,q)=>JSON.stringify([q.sol,q.stem,mbOf(q),S.cfg.parenSz,Math.round(calcCellPx(s)),bodyPt()]);
const NO_WIDE={sol:1,stem:1};
/** 詳解、題目的每一行：{t,indent}（條列往內縮幾個字）。 */
const wideLines=(q,f)=>f==='sol'?solBlocks(q.sol||'',q).flatMap(b=>b.lines.map(t=>({t,indent:b.item?b.item.x+b.item.w:0}))):qp(q,q.stem||'').split('\n').map(t=>({t,indent:0}));

function wideMathOf(s,q){
  if(q.kind!=='calc'||![q.sol,q.stem].some(t=>wideRuns(t||'').some(wideCandidate)))return NO_WIDE;
  const key=wideKey(s,q),hit=WIDE.done.get(q.id);
  if(!hit||hit.key!==key){
    WIDE.want.set(q.id,{q,key,w:calcCellPx(s)});
    if(!WIDE.timer)WIDE.timer=setTimeout(measureWide,350);
    return hit||NO_WIDE;   // 還在打字：先用上一次的結果，提醒才不會一閃一閃
  }
  return hit;
}
/** 編譯時實際量到太寬，而題目和老師的選擇後來都沒改過。 */
const wideInPdf=(s,q)=>{const p=WIDE.pdf.get(q.id);return !!p&&p.key===wideKey(s,q)&&p.fit===mathFitOf(q);};

/** 一段連在一起的算式，在 PDF 可以換行的地方切開；每一截是一串 {t,m}，截與截之間才能換行。 */
function wideChunks(r,q){
  const out=[[]],put=(t,m)=>out[out.length-1].push({t,m});
  r.parts.forEach(x=>{
    if(!x.m)return put(x.t,false);
    const d=DISPLAY_MATH.exec(x.t),body=d?d[1]||d[2]:x.t.replace(/^(?:\$|\\\()|(?:\$|\\\))$/g,'');
    if(d)return put('\\displaystyle '+body,true);
    const big=/^\s*\\displaystyle(?![A-Za-z])/.test(body)?'\\displaystyle ':'';
    (mbOf(q)==='none'?[body]:mathOpBreaks(body).split(/\\opbrk(?:in)?(?![A-Za-z])/)).forEach((p,i)=>{if(i)out.push([]);put((i?big+'{}':'')+p,true);});
  });
  return out;
}

/** 預覽排出來的一截算式，在 PDF 大約多寬（px）。 */
function pdfWidth(el){
  const w=e=>e.getBoundingClientRect().width;
  let less=0;
  el.querySelectorAll('[data-mml-node="mfrac"],[data-mml-node="mtext"]').forEach(e=>{
    if(e.parentElement.closest('[data-mml-node="mfrac"]')||e.querySelector('[data-mml-node="mtable"]'))return;
    const kind=e.dataset.mmlNode==='mtext'?'text':e.querySelector(':scope>g[transform*="scale"]')?'frac':'dfrac';
    less+=w(e)*(PDF_WIDER-PDF_WIDER_IN[kind]);
  });
  return w(el)*PDF_WIDER-less;
}

/** 在畫面外把等著量的題目排一次，結果有變就更新提醒。 */
async function measureWide(){
  const jobs=[...WIDE.want];WIDE.want.clear();
  const host=h('div',{class:'paper',style:`position:fixed;left:0;top:0;z-index:-1;visibility:hidden;width:20000px;padding:0;margin:0;box-shadow:none;font-size:${16*bodyK()}px;--bs:${bodyK()}`});
  const rows=[];   // {id,f,room,el,extra}
  jobs.forEach(([id,{q,w}])=>['sol','stem'].forEach(f=>wideLines(q,f).forEach(({t,indent})=>wideRuns(t).filter(wideCandidate).forEach(r=>wideChunks(r,q).forEach(c=>{
    const el=h('span',{style:'white-space:nowrap'},c.map(x=>x.m?'\\('+x.t.replace(/\\blank(?![A-Za-z])/g,'\\underline{\\phantom{000000}}')+'\\)':x.t).join(''));
    host.append(h('div',{},el));
    rows.push({id,f,el,room:w-indent*16*bodyK(),extra:c.some(x=>/\\begin\{cases\}/.test(x.t))?CASES_EXTRA*16*bodyK():0});
  })))));
  document.body.append(host);
  try{typeset(host);await mjQ;}finally{WIDE.timer=0;}
  let changed=false;
  if(host.querySelector('mjx-container'))jobs.forEach(([id,{key}])=>{
    const fit=f=>Math.min(1,...rows.filter(r=>r.id===id&&r.f===f).map(r=>{const x=pdfWidth(r.el)+r.extra;return x>r.room+1?+(r.room/x).toFixed(3):1;}));
    const sol=fit('sol'),stem=fit('stem'),old=WIDE.done.get(id)||NO_WIDE;
    if(old.sol!==sol||old.stem!==stem)changed=true;
    WIDE.done.set(id,{key,sol,stem});
  });
  host.remove();
  if(changed){wdUpdate(compute());hdSugSync();}
}

/** 一個算式最寬的一行（會換行的算式分成好幾個 svg）。 */
const mathWidth=m=>Math.max(0,...[...m.querySelectorAll(':scope>svg')].map(v=>v.getBoundingClientRect().width));
/** 這個算式最多能排多寬：它所在那一塊的內容寬。 */
function mathSpace(m){
  const b=m.closest('.sli,.psol,.b')||m.parentElement,cs=getComputedStyle(b);
  return b.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
}

function fitMath(root){
  root.querySelectorAll('.pvcalc>.psol.fitw mjx-container').forEach(m=>{
    m.style.removeProperty('font-size');
    const w=mathWidth(m),r=mathSpace(m);
    if(w>r+1)m.style.setProperty('font-size',(93.5*(r-parseFloat(getComputedStyle(m.parentElement).fontSize))/w).toFixed(1)+'%','important');   // 留一個字給後面的標點
  });
}

/** 編譯時量到有算式比一頁還長，而詳解後來沒改過。 */
const tallInPdf=q=>WIDE.pdfTall.has(q.id)&&WIDE.pdfTall.get(q.id)===q.sol;

/** 編譯頁說哪些題目放不下：記下來，讓檢查提醒列出這幾題，並打開提醒讓老師選。 */
function noteMisfits({wide,tall}){
  S.sections.forEach(s=>s.qs.forEach(q=>{
    if(wide.includes(q.id))WIDE.pdf.set(q.id,{key:wideKey(s,q),fit:mathFitOf(q)});
    if(tall.includes(q.id))WIDE.pdfTall.set(q.id,q.sol);
  }));
  wdUpdate(compute());hdSugSync();
}

function setMathFit(q,v){HIST.commit();q.mathFit=v;rerender();}

/** 一塊裡最放不下的那個算式（要對著它提醒）。 */
function widestMath(box){
  let best=null,top=0;
  box.querySelectorAll('mjx-container').forEach(m=>{
    const r=mathWidth(m)/Math.max(1,mathSpace(m));
    if(r>top){top=r;best=[...m.querySelectorAll(':scope>svg')].reduce((a,b)=>b.getBoundingClientRect().width>a.getBoundingClientRect().width?b:a);}
  });
  return best;
}
/** 預覽上的提醒（畫法見 hintSync）：貼在太寬的算式下面，在原地選。已經選了縮小的不再提醒。 */
function wideHints(paper){
  const out=[];
  S.sections.forEach(s=>s.qs.forEach(q=>{
    if(q.kind!=='calc'||q.inc===false||!(WIDE.done.has(q.id)||WIDE.pdf.has(q.id)))return;
    const k=wideMathOf(s,q),off='wide'+q.id,fit=mathFitOf(q),sol=k.sol<1||wideInPdf(s,q);
    if(!sol&&k.stem>=1){hintOff.delete(off+'sol');hintOff.delete(off+'stem');return;}   // 改好了；以後又太寬時要再提醒
    const cell=paper.querySelector(`.pvcalc[data-pq="${q.id}"]`);if(!cell)return;
    const add=(f,box,text,btns)=>{const a=box&&widestMath(box);if(a)out.push({key:[off,f,fit,k[f]].join('|'),off:off+f,a,under:true,text,btns});};
    const edit=f=>h('button',{type:'button',title:'不縮小，跳到這一題自己改寫',onclick:()=>{if(f==='sol'&&fit!=='self')setMathFit(q,'self');goWarn({q:q.id,f});}},'自行調整');
    if(sol&&fit!=='shrink')add('sol',cell.querySelector(':scope>.psol'),'▲ 算式太寬',()=>[
      h('button',{type:'button',class:'sug-go',title:'由工作台縮小到放得下'+(k.sol<FIT_SMALL?'。字會很小，建議自行調整':''),onclick:()=>setMathFit(q,'shrink')},k.sol<1?`縮小（剩 ${Math.round(k.sol*100)}%）`:'縮小'),edit('sol')]);
    if(k.stem<1)add('stem',cell.querySelector('.ct .b'),'▲ 算式太寬',()=>[edit('stem')]);
  }));
  return out;
}

/** 提醒後面的兩個按鈕。選了就記在題目裡；「自行調整」順便跳到詳解。 */
function mathFitButtons(id,before){
  const q=S.sections.flatMap(s=>s.qs).find(x=>x.id===id);if(!q)return [];
  const pick=(v,then)=>e=>{e.stopPropagation();setMathFit(q,v);if(then)then();};
  const btn=(v,t,title,then)=>h('button',{type:'button',class:'btn small fitpick','data-fit':v,title,'aria-pressed':mathFitOf(q)===v?'true':'false',onclick:pick(v,then)},t);
  return [btn('shrink','縮小','由工作台把這一題放不下的算式縮小到放得下'),
    btn('self','自行調整','不縮小，跳到這一題的詳解自己改寫',()=>{if(before)before();goWarn({q:id,f:'sol'});})];
}
