/* ============================================================
 * 版頭｜自訂版頭的資料
 * ------------------------------------------------------------
 * 自訂版頭是「幾列幾欄的表格」：newCust 建立、switchCust 換來源、getCust 取得並整理、evenRow／moveBoundary／snapX 處理欄寬與分隔線位置。只管資料，不畫畫面。
 * ============================================================ */

function newCust(base,o){
  let id=1;o=o||{};
  const c=(type,w,align,size,bold,text)=>({id:id++,type,w,align:align||'l',size:size||'M',bold:!!bold,text:text||''});
  const r=cells=>({id:id++,cells,spare:[]});
  const title=()=>r([c('title',100,'c','L',true)]);
  const idc=(w,a)=>o.idText?c('free',w,a,'M',false,o.idText):c('name',w,a);
  const pg=o.pages?[r([c('pages',100,'c')])]:[];
  const pos=o.idPos||'r2',tpos=pos==='same'?[r([c('blank',20),c('title',45,'c','L',true),idc(35,'r')]),...pg]:pos==='none'?[title(),...pg]:[title(),...pg,r([idc(100,{r2:'r',c2:'c',l2:'l'}[pos])])];
  const rows=base==='own'?[title()]:base==='title'?(o.idPos||o.pages?tpos:[title(),r([c('name',100,'r')])]):[title(),r([c('scope',52),c('name',48)]),r([c('free',39.5,'l','M',false,'是否電腦讀卡：'+CARD_TOKEN),c('free',30,'l','M',false,recycleText()),c('pages',8.5,'c'),c('note',22)])];
  return {src:base,rows,spare:[],base:base==='title'?'none':'all',over:{},style:'solid',width:'thick',color:'blue',nid:id};
}
const CU_SRC=[['three','套用三列版型'],['title','套用兩列版型'],['own','自行設計']];
const MAX_COLS=8;

// © math.epi
function switchCust(src){
  const C=S.cfg,U=getCust();if(U.src===src)return;
  const D=Object.assign({},C.customDrafts);D[U.src]=U;
  C.custom=D[src]||newCust(src);delete D[src];C.customDrafts=D;
}

function getCust(){
  const C=S.cfg;
  if(!C.custom||!Array.isArray(C.custom.rows)||!C.custom.rows.length){C.custom=newCust('three');C.custom.rows.forEach(evenRow);}
  if(!CU_SRC.some(x=>x[0]===C.custom.src))C.custom.src='own';
  return textCells(C.custom);
}

function evenRow(row){row.cells.forEach(c=>{c.w=Math.round(100000/row.cells.length)/1000;});}

function moveBoundary(row,j,x){
  const sp=rowSpans(row),a=sp[j-1][0],b=sp[j][1],min=Math.min(0.05,(b-a)/2);
  x=Math.min(b-min,Math.max(a+min,x));
  sp.forEach((p,i)=>{const l=i===j?x:p[0],r=i===j-1?x:p[1];row.cells[i].w=Math.round((r-l)*100000)/1000;});
}

function snapX(U,r,j,x){
  const marks=[j/U.rows[r].cells.length];
  for(let n=2;n<=6;n++)for(let k=1;k<n;k++)marks.push(k/n);
  U.rows.forEach((row,i)=>{if(i!==r)rowSpans(row).slice(1).forEach(p=>marks.push(p[0]));});
  let best=x,d=0.012;marks.forEach(m=>{if(Math.abs(m-x)<d){d=Math.abs(m-x);best=m;}});
  return best;
}