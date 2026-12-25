/* ============================================================
 * 版頭｜線條與框線樣式
 * ------------------------------------------------------------
 * 版頭種類（HD_TYPES）、線條樣式／粗細／顏色的選項、把框線設定轉成 CSS 變數（applyBoxVars）。其他版頭檔都從這裡取用線條設定。
 * ============================================================ */

// © math.epi
const HD_TYPES=[['title','大標題'],['free','自行輸入'],['scope','命題範圍'],['name','班級座號姓名'],['pages','共幾頁'],['note','備註'],['blank','空白']];
const LINE_STYLES=[['solid','單線'],['double','雙線'],['dashed','虛線']];
const LINE_WIDTHS=[['thin','細'],['mid','中'],['thick','粗']];
const LINE_COLORS=[['blue','藍色'],['black','黑色']];
const MB_OPTS=[['flex','在符號前換行（預設）：=、＋、− 會和後面的數在同一行'],['none','不斷行：整段數學式移到下一行'],['tex','LaTeX 原本的斷法（= 可能留在行尾，和後面的數分開）']];
const mbOf=q=>pickOf(MB_OPTS,(q&&q.mathBreak)||S.cfg.mathBreak,'flex');
const qpT=(q,t)=>(String(t||'').trim()?mbSwitchTex(q):'')+texMath(q,qp(q,t));
const BOX_C=[['','黑色（預設）'],['blue','藍色']];
const BOX_W=[['thin','細（預設）'],['mid','中'],['thick','粗']],BOX_PT={thin:'0.6pt',mid:'1pt',thick:'1.6pt'};
function applyBoxVars(){
  const C=S.cfg,r=document.documentElement;
  [['d','D','#000'],['t','T','currentColor'],['n','N','var(--l-000000)']].forEach(([k,K,col0])=>{
    const cc=C['boxColor'+K]||C.boxColor||'',col=cc==='blue'?LINE_HEX.blue:cc==='black'?'#000':col0;
    const st=pickOf(LINE_STYLES,C['boxStyle'+K]||C.boxStyle,'solid'),w={thin:1,mid:1.6,thick:2.6}[C['boxW'+K]||C.boxW]||1;
    if(st==='solid'&&w===1&&!cc){r.style.removeProperty('--bx-'+k);r.style.removeProperty('--bxw-'+k);}
    else{const px=(st==='double'?Math.max(3,w*3):w)+'px';r.style.setProperty('--bx-'+k,`${px} ${st} ${col}`);r.style.setProperty('--bxw-'+k,px);}
  });
}
const LINE_PT={thin:'0.5pt',mid:'1pt',thick:'1.6pt'},LINE_PX={thin:1,mid:2,thick:3},LINE_HEX={blue:'#3A5896',black:'#000000'};
const pickOf=(list,v,d)=>list.some(x=>x[0]===v)?v:d;