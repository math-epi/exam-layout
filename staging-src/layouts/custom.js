/* ============================================================
 * 版型｜自訂版型
 * ------------------------------------------------------------
 * 自訂版頭的資料（newCust／getCust／欄寬分隔線）、驗證（validCust）、轉成自訂（tuneAsCustom）、定位到版頭（focusCustomHead）。
 * 自訂版頭的繪製與 LaTeX 輸出在 header/render.js。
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

function validCust(c){
  return isObj(c)&&Array.isArray(c.rows)&&c.rows.length>=1&&c.rows.length<=5&&c.rows.every(r=>isObj(r)&&Array.isArray(r.cells)&&r.cells.length>=1&&r.cells.length<=MAX_COLS&&r.cells.every(x=>isObj(x)&&typeof x.type==='string'&&Number.isFinite(x.w)&&(x.text==null||typeof x.text==='string')));
}

function tuneAsCustom(){
  const st=layoutKeyOf(),two=st==='title'||st==='exam2',src=two?'title':'three';
  swapHead(()=>{
    if(two){
      const keep=S.cfg.custom;
      if(keep){const D=Object.assign({},S.cfg.customDrafts);D[keep.src]=keep;S.cfg.customDrafts=D;}
      S.cfg.custom=newCust('title',{idPos:idPosOf(S.cfg),idText:idTextOf(S.cfg),pages:st==='exam2'});
    }else if(S.cfg.custom)switchCust(src);else S.cfg.custom=newCust(src);
    S.cfg.hdStyle='custom';
  },'已轉成自訂版型（版面和剛才相同），可以用格線自己調整欄位與框線；不滿意可按「復原」。');
  const e=document.querySelector('.hdedit');if(e)e.scrollIntoView({block:'start'});
}

// 選了自訂版型：關掉設定視窗，直接在預覽的版頭開始（第一格浮出調整列）
function focusCustomHead(){
  try{closeCfg();}catch(e){}
  setTimeout(()=>{
    const hd=document.querySelector('#outMain .paper .hd.cust');
    if(!hd)return;
    try{hd.scrollIntoView({block:'center',behavior:'smooth'});}catch(e){}
    setTimeout(()=>hdfPick({k:'cell',ri:0,cj:0}),250);
  },250);
}

const LAYOUT_CUSTOM={name:'自訂版型',custom:true,packClean:(d,o)=>{
    if(!validCust(d.custom))return false;
    o.custom=clone(d.custom);o.customDrafts={};
    packCapCust(o.custom);
    if(isObj(d.customDrafts))CU_SRC.forEach(([k])=>{if(validCust(d.customDrafts[k])){o.customDrafts[k]=clone(d.customDrafts[k]);packCapCust(o.customDrafts[k]);}});
    const keep=S.cfg;
    try{S.cfg=Object.assign({},keep,clone(o));customHdEl(false);}catch(e){return false;}finally{S.cfg=keep;}
  },packSave:(C,d)=>{getCust();d.custom=clone(C.custom);d.customDrafts=clone(C.customDrafts||{});},headEl:HDE=>customHdEl(HDE,HDE?custToggle:undefined),texPost:st=>{const U=getCust();
    st.push('  header-style = custom,',`  header-line-style = ${pickOf(LINE_STYLES,U.style,'solid')},`,`  header-line-width = ${LINE_PT[U.width]||'1pt'},`,`  header-line-color = ${pickOf(LINE_COLORS,U.color,'blue')},`,`  custom-header = {${customTex()}},`);},enter:()=>{if(!S.cfg.custom){S.cfg.custom=newCust('own');S.cfg.custom.rows.forEach(evenRow);}}};
