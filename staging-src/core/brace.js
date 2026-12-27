/* ============================================================
 * 聯立方程式的左大括號｜只改預覽上的筆畫
 * ------------------------------------------------------------
 * 字型裡較矮的大括號是歪斜的一筆，很高的才是「上勾＋中間尖角＋下勾」拼起來的，彎勾比較圓、直線是直的。
 * 這裡用同一套零件，把較矮的左大括號也畫成拼起來的樣子：高度、位置、佔的寬度都不變，所以不影響行距和換頁。
 * 在 MathJax 排好版之後才換筆畫；不碰題目內容，也不影響 PDF 和 Word。
 * ============================================================ */

const BRACE_HOOK=450;             // 上勾、下勾彎曲部分的高度（1em＝1000），中間的零件不可以伸進去
const BRACE_NARROW=.88;           // 左右縮窄的倍率
const braceBoxes=new Map();       // 筆畫 → 範圍，量過就記住
let braceKit=null;                // 上勾、中間、下勾的筆畫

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
/** 請 MathJax 畫一個很高的大括號，取出三個零件 */
async function braceParts(){
  if(!braceKit){
    const box=await MathJax.tex2svgPromise('\\left\\{\\rule[-3em]{0pt}{6em}\\right.');
    const kit=['23A7','23A8','23A9'].map(c=>box.querySelector(`path[data-c="${c}"]`)?.getAttribute('d'));
    if(kit.every(Boolean))braceKit=kit;
  }
  return braceKit;
}
/** 這個大括號是不是聯立方程式的：後面接表格，而且右邊沒有大括號 */
function braceIsSystem(mo){
  const row=mo.parentElement;
  return !!row&&row.firstElementChild===mo&&!!row.querySelector('g[data-mml-node="mtable"]')&&!row.lastElementChild.querySelector('path[data-c="7D"]');
}
/** 把一個大括號換成拼起來的筆畫：上下對齊原本的兩端；零件比較寬，縮窄一點再置中，左右才不會碰到旁邊的字 */
function braceRedraw(path,kit){
  const old=braceBox(path.getAttribute('d')),[top,mid,bot]=kit.map(braceBox);
  if(old.height<4*BRACE_HOOK)return;
  const k=Math.min(1,(old.height-2*BRACE_HOOK)/mid.height),
    left=Math.min(top.x,mid.x),right=top.x+top.width,x=old.x+old.width/2-(left+right)/2*BRACE_NARROW;
  const place=[
    [kit[0],old.y+old.height-(top.y+top.height),1],
    [kit[1],old.y+old.height/2-(mid.y+mid.height/2)*k,k],
    [kit[2],old.y-bot.y,1]
  ];
  path.replaceWith(...place.map(([d,y,s])=>{
    const p=path.cloneNode();
    p.setAttribute('d',d);p.setAttribute('data-c','brace');p.setAttribute('transform',`translate(${x},${y}) scale(${BRACE_NARROW},${s})`);
    return p;
  }));
}
/** 考卷預覽排好版之後，換掉裡面聯立方程式的左大括號 */
async function braceFix(root){
  const list=[...root.querySelectorAll('g[data-mml-node="mo"]>path[data-c="7B"]:only-child')].filter(p=>p.closest('.paper')&&braceIsSystem(p.parentElement));
  const kit=list.length&&await braceParts();
  if(kit)list.forEach(p=>braceRedraw(p,kit));
}
