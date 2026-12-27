/* ============================================================
 * 聯立方程式的左大括號｜預覽和 PDF 用同一個形狀
 * ------------------------------------------------------------
 * 形狀照數學式編輯器輸入區的大括號（KaTeX 字型），直的部分是直的。原本的數學字型，直的部分是歪斜的。
 * 只換筆畫：高度、位置、佔的寬度都不變，所以不影響行距和換頁。Word 用自己的大括號，不受影響。
 * 預覽（考卷和題目欄位的小預覽）：MathJax 排好版之後，braceFix() 換掉筆畫。
 * PDF：texBraces() 把 \left\{…\right. 換成 \ExamSysL…\ExamSysR，由類別檔（EXAM_CLS）畫；cases 由類別檔直接處理。
 * 兩邊的形狀和尺寸要一致：改這裡的 BRACE_* 時，類別檔的 \exam@sysbrace 也要改。
 * ============================================================ */

/** 筆畫（1em＝1000）：M 起點、L 直線、Q 曲線；上下對稱於 BRACE_MID */
const BRACE_SHAPE='M661 -1243L655 -1249L622 -1249L604 -1240Q480 -1179 410 -1075Q361 -1001 348 -909Q346 -897 346 -499L345 -98Q343 -58 332 -24Q313 53 267.5 117Q222 181 157 223Q144 230 144 240L144 261Q144 270 157 278Q222 320 267.5 384Q313 448 332 525Q343 559 345 600L346 1001Q346 1398 348 1410Q355 1459 371 1500Q413 1610 520 1689Q553 1714 600 1739L622 1750L655 1750L661 1744L661 1727Q661 1706 651 1702Q603 1675 561.5 1630Q520 1585 495 1533Q465 1470 459 1398Q458 1389 458 1001Q458 614 457 605Q446 477 356 370Q281 290 202 251Q261 215 301 185Q325 165 356 131Q446 24 457 -104Q458 -113 458 -501Q458 -888 459 -897Q469 -1017 543 -1108Q589 -1167 651 -1201Q661 -1205 661 -1226Z';
const BRACE_HEIGHT=2999,BRACE_MID=250.5,BRACE_CENTER=402.5;   // 全高、上下的中線、左右的中線
const BRACE_WIDE=.8;                                          // 左右縮窄的倍率，才放得進原本的位置
const BRACE_STEM=[400,800];                                   // 直的部分（離中線的距離），比原本高時拉長這裡

const braceBoxes=new Map();       // 筆畫 → 範圍，量過就記住
/** 量一段筆畫的範圍。放在看不見的地方量，預覽收起來時也量得到 */
function braceBox(d){
  if(!braceBoxes.has(d)){
    const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg'),path=document.createElementNS(NS,'path');
    svg.style.cssText='position:absolute;width:0;height:0;visibility:hidden';
    path.setAttribute('d',d);svg.append(path);document.body.append(svg);
    const {x,y,width,height}=path.getBBox();svg.remove();
    braceBoxes.set(d,{x,y,width,height});
  }
  return braceBoxes.get(d);
}
/** 以 (cx,cy) 為中心、高度 height 的大括號筆畫。比較矮時整個壓扁，比較高時只拉長直的部分 */
function bracePath(cx,cy,height){
  const k=Math.min(1,height/BRACE_HEIGHT),stretch=Math.max(0,height-BRACE_HEIGHT)/2,cut=(BRACE_STEM[0]+BRACE_STEM[1])/2;
  return BRACE_SHAPE.replace(/(-?[\d.]+) (-?[\d.]+)/g,(m,x,y)=>{
    const v=y-BRACE_MID,far=Math.abs(v)>cut?Math.sign(v)*stretch:0;
    return (cx+(x-BRACE_CENTER)*BRACE_WIDE).toFixed(1)+' '+(cy+v*k+far).toFixed(1);
  });
}
/** 這個大括號是不是聯立方程式的：後面接表格，而且右邊沒有大括號 */
function braceIsSystem(mo){
  const row=mo.parentElement;
  return !!row&&row.firstElementChild===mo&&!!row.querySelector('g[data-mml-node="mtable"]')&&!/^(7D|23A[BCD])$/.test(row.lastElementChild.querySelector('path')?.getAttribute('data-c')||'');
}
/** 原本大括號的範圍：矮的是一個字，很高的是好幾個零件拼起來的，要把零件的位置算進去 */
function braceSpan(paths){
  const boxes=paths.map(p=>{
    const b=braceBox(p.getAttribute('d')),dy=parseFloat((p.getAttribute('transform')||'').split(/[ ,]+/)[1])||0;
    return {l:b.x,r:b.x+b.width,b:b.y+dy,t:b.y+b.height+dy};
  });
  const l=Math.min(...boxes.map(b=>b.l)),r=Math.max(...boxes.map(b=>b.r)),b=Math.min(...boxes.map(b=>b.b)),t=Math.max(...boxes.map(b=>b.t));
  return {cx:(l+r)/2,cy:(b+t)/2,height:t-b};
}
function braceRedraw(mo){
  const {cx,cy,height}=braceSpan([...mo.querySelectorAll(':scope>path')]),path=mo.querySelector('path').cloneNode();
  path.setAttribute('d',bracePath(cx,cy,height));path.setAttribute('data-c','brace');path.removeAttribute('transform');
  mo.replaceChildren(path);
}
/** MathJax 排好版之後，換掉聯立方程式的左大括號。考卷預覽和題目欄位的小預覽都會用到（typeset） */
function braceFix(root){
  root.querySelectorAll('g[data-mml-node="mo"]>path:is([data-c="7B"],[data-c="23A7"])').forEach(p=>{
    if(braceIsSystem(p.parentElement))braceRedraw(p.parentElement);
  });
}

const BRACE_ENVS='aligned|alignedat|gathered|split|array|matrix';
const BRACE_OPEN=new RegExp(String.raw`\\left\s*(?:\\\{|\\lbrace(?![A-Za-z]))\s*(?=\\begin\{(?:${BRACE_ENVS})\})`,'g');
/** 從 \begin 開始，找到和它成對的 \end{…} 後面；找不到回傳 -1 */
function braceEnvEnd(tex,from){
  const re=/\\(begin|end)\{[^}]*\}/g;re.lastIndex=from;
  for(let m,depth=0;(m=re.exec(tex));){
    depth+=m[1]==='begin'?1:-1;
    if(!depth)return re.lastIndex;
  }
  return -1;
}
/** LaTeX：\left\{\begin{…}…\end{…}\right. → \ExamSysL \begin{…}…\end{…}\ExamSysR。中間還有別的東西就不換 */
function texBraces(tex){
  let out='',at=0;
  for(const m of tex.matchAll(BRACE_OPEN)){
    const begin=m.index+m[0].length,end=braceEnvEnd(tex,begin),close=end<0?null:/^\s*\\right\s*\./.exec(tex.slice(end));
    if(!close||m.index<at)continue;
    out+=tex.slice(at,m.index)+'\\ExamSysL '+texBraces(tex.slice(begin,end))+'\\ExamSysR ';
    at=end+close[0].length;
  }
  return out+tex.slice(at);
}
