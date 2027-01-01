/* ============================================================
 * 版頭｜浮動工具列與表格操作
 * ------------------------------------------------------------
 * 點到版頭某處時，浮在旁邊的調整工具列（hdf*）、滑過預告（peek*）、儲存格拖曳把手（cgrip*）、增減列欄（cust*）。
 * ============================================================ */

// © math.epi
// 版頭旁邊的浮動工具列：選到欄位或儲存格才出現，點別處消失
let hdSel=null,hdfEl=null,hdfHd=null,hdfBuiltKey=null;
const custToggle=g=>{getCust().over[g.key]=!g.on;changed();redrawCustPv();};
const MAX_ROWS=6;
function redrawCustPv(noFloat){
  const old=document.querySelector('#outMain .paper .hd.cust');
  if(!old||!LAY(S.cfg).custom)return;
  let nh;HDE=true;try{nh=customHdEl(true,custToggle);}finally{HDE=false;}
  nh.dataset.ph='1';old.replaceWith(nh);
  if(!noFloat)hdFloatSync();else{hdfHd=nh;hdfMark();}
}
function hdfMark(){
  document.querySelectorAll('#outMain .paper .pv-sec.hsel').forEach(e=>{if(!hdSel||hdSel.k!=='sec'||e.dataset.ps!==String(hdSel.id))e.classList.remove('hsel');});
  if(hdSel&&hdSel.k==='sec'){const e=document.querySelector(`#outMain .paper .pv-sec[data-ps="${hdSel.id}"]`);if(e)e.classList.add('hsel');}
  document.querySelectorAll('#outMain .paper .hd.cust .cc.hsel').forEach(e=>e.classList.remove('hsel'));
  if(hdSel&&hdSel.k==='cell'){const c=document.querySelector(`#outMain .paper .hd.cust .cc[data-ri="${hdSel.ri}"][data-cj="${hdSel.cj}"]`);if(c)c.classList.add('hsel');}
  try{cgripSync();}catch(e){}
  noteFigMark();
  hdfPlace();
}
// 拖整格換位置：選取的格子右上角有一個小把手，按住拖到另一格再放開，兩格內容互換（欄寬留在原位置）
var CGD=null;
function cgripSync(){
  if(CGD)return;
  document.querySelectorAll('#outMain .paper .hd.cust .cgrip').forEach(e=>e.remove());
  if(!hdSel||hdSel.k!=='cell')return;
  const c=document.querySelector(`#outMain .paper .hd.cust .cc[data-ri="${hdSel.ri}"][data-cj="${hdSel.cj}"]`);
  if(!c||!c.parentNode)return;
  const U=getCust();if(U.rows.length<2&&U.rows[0].cells.length<2)return;
  const sp=rowSpans(U.rows[hdSel.ri])[hdSel.cj];
  const g=h('span',{class:'cgrip',title:'按住拖到另一格，兩格互換位置','aria-label':'拖曳這一格換位置',role:'button'});
  g.style.left=`calc(${sp[1]*100}% - 21px)`;
  g.addEventListener('pointerdown',cgripDown);
  g.addEventListener('mousedown',e=>e.preventDefault());
  c.parentNode.append(g);
}
function custSwapCells(a,b){
  const U=getCust(),ra=U.rows[a.ri],rb=U.rows[b.ri];if(!ra||!rb)return;
  const ca=ra.cells[a.cj],cb=rb.cells[b.cj];if(!ca||!cb||ca===cb)return;
  const w=ca.w;ca.w=cb.w;cb.w=w;ra.cells[a.cj]=cb;rb.cells[b.cj]=ca;
  custAfter({ri:b.ri,cj:b.cj});
}
function cgripDown(e){
  if(e.button!==0&&e.pointerType==='mouse')return;
  const g=e.currentTarget,from={ri:hdSel.ri,cj:hdSel.cj};
  e.preventDefault();e.stopPropagation();
  try{g.setPointerCapture(e.pointerId);}catch(_){}
  CGD={from,to:null};g.classList.add('on');document.body.classList.add('cdragging');
  const at=ev=>{const el=document.elementFromPoint(ev.clientX,ev.clientY),c=el&&el.closest?el.closest('#outMain .paper .hd.cust .cc'):null;
    return c&&c.dataset.ri!=null?{ri:+c.dataset.ri,cj:+c.dataset.cj,el:c}:null;};
  const mark=t=>{document.querySelectorAll('#outMain .paper .hd.cust .cc.cdrop').forEach(x=>x.classList.remove('cdrop'));
    if(t&&!(t.ri===from.ri&&t.cj===from.cj))t.el.classList.add('cdrop');};
  const mv=ev=>{const t=at(ev);CGD.to=t;mark(t);};
  const end=ev=>{
    g.removeEventListener('pointermove',mv);g.removeEventListener('pointerup',end);g.removeEventListener('pointercancel',cancel);
    const t=ev&&ev.type==='pointerup'?at(ev):null;
    mark(null);document.body.classList.remove('cdragging');CGD=null;
    if(t&&!(t.ri===from.ri&&t.cj===from.cj)){HIST.commit();custSwapCells(from,t);}else cgripSync();
  };
  const cancel=()=>end(null);
  g.addEventListener('pointermove',mv);g.addEventListener('pointerup',end);g.addEventListener('pointercancel',cancel);
}
const hdfAnchor=()=>hdSel&&hdSel.k==='sec'?document.querySelector(`#outMain .paper .pv-sec[data-ps="${hdSel.id}"]:not(.gs)`):hdSel&&hdSel.k==='note'?document.querySelector(`#outMain .paper .pv-notice[data-pn="${hdSel.list}"]`):document.querySelector('#outMain .paper .hd');
function hdfPlace(){
  if(PEEK.shown||PEEK.t1)return;   // 滑過預告時工具列不跟著跑，免得滑鼠一下子離開按鈕
  let hd=hdfAnchor();const el=hdfEl;
  if(hd&&hdSel&&hdSel.k==='note'){const f=hd.querySelector(`.hde[data-hde-key="note:${hdSel.list}:${hdSel.i}"]`);if(f)hd=f.closest('.pvn')||f;}
  if(!el||!hd)return;
  const r=hd.getBoundingClientRect(),m=document.getElementById('outMain').getBoundingClientRect(),w=el.offsetWidth,hh=el.offsetHeight;
  let top=r.top-hh-8;if(top<m.top+4)top=r.bottom+8;
  let left=r.left+r.width/2-w/2;left=Math.max(m.left+4,Math.min(left,Math.min(innerWidth,m.right)-w-4));
  el.style.top=top+'px';el.style.left=left+'px';
  el.style.visibility=(r.bottom<m.top||r.top>m.bottom)?'hidden':'visible';
}
function hdfHide(){document.querySelectorAll('#outMain .paper .hd.cust .cgrip').forEach(e=>e.remove());if(hdfEl){hdfEl.remove();hdfEl=null;try{hdSugSync();}catch(e){}}hdSel=null;noteFigMark();hdfHd=null;hdfBuiltKey=null;document.querySelectorAll('#outMain .paper .pv-sec.hsel').forEach(e=>e.classList.remove('hsel'));document.querySelectorAll('#outMain .paper .hd.cust .cc.hsel').forEach(e=>e.classList.remove('hsel'));}
// 滑過預告：滑鼠停在按鈕上，預覽先顯示「按下去會變成什麼樣子」，移開就還原；沒按下去就不會進「上一步」、不會存檔。
// peek＝{t:被改的物件, k:會動到的欄位名稱, f:改的動作}；只在滑鼠上有用（觸控沒有滑過）。
var PEEK={tgt:null,snap:null,r:null,t1:0,t2:0,shown:false};
const peekRender=()=>{const r=PEEK.r;if(r){r();return;}const a=document.activeElement;if(a&&a.classList&&a.classList.contains('hde'))a.blur();scheduleOutput(true);};   // 正在打字的欄位先收起來，預覽才會重畫（和按下按鈕時一樣）
function peekData(){
  clearTimeout(PEEK.t1);PEEK.t1=0;
  if(!PEEK.snap)return false;
  const t=PEEK.tgt;PEEK.snap.forEach(([k,v,has])=>{if(has)t[k]=v;else delete t[k];});
  PEEK.snap=null;PEEK.tgt=null;return true;
}
function peekCancel(){
  peekCur=null;clearTimeout(PEEK.t2);peekData();
  if(PEEK.shown){PEEK.shown=false;document.body.classList.remove('peeking');peekRender();}
}
function peekIn(pk){
  clearTimeout(PEEK.t2);clearTimeout(PEEK.t1);PEEK.t1=0;
  const go=()=>{
    PEEK.t1=0;peekData();
    const t=pk.t;PEEK.tgt=t;PEEK.snap=pk.k.map(k=>[k,t[k]===undefined?undefined:JSON.parse(JSON.stringify(t[k])),k in t]);
    PEEK.r=pk.r||null;pk.f();PEEK.shown=true;document.body.classList.add('peeking');peekRender();
  };
  if(PEEK.shown)go();else PEEK.t1=setTimeout(go,150);
}
function peekOut(){
  clearTimeout(PEEK.t1);PEEK.t1=0;clearTimeout(PEEK.t2);
  PEEK.t2=setTimeout(()=>{if(!PEEK.shown)return;peekData();PEEK.shown=false;document.body.classList.remove('peeking');peekRender();},60);
}
// 用滑鼠移動事件判斷停在哪顆按鈕上（比 pointerenter 可靠：工具列剛好出現在滑鼠底下、或瀏覽器漏發 enter 時也會動）
var PEEK_BTN=new WeakMap(),peekCur=null;
document.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse')return;
  const b=e.target.closest?e.target.closest('.hdf-b'):null;
  const pk=b&&PEEK_BTN.get(b)||null;
  const nb=pk?b:null;
  if(nb===peekCur)return;
  const had=peekCur;peekCur=nb;
  if(nb)peekIn(pk);else if(had)peekOut();
},true);
document.addEventListener('pointerleave',e=>{if(peekCur&&e.pointerType==='mouse'&&e.target===document){peekCur=null;peekOut();}},true);
// 調整列的圖示按鈕：label 傳 {ic:'名稱',t:'文字'} 就畫圖示（文字留給滑過提示與讀屏）；傳字串就是文字按鈕
const HDF_IC={
  alignL:'M2 3h12M2 6.5h8M2 10h12M2 13.5h8',alignC:'M2 3h12M4 6.5h8M2 10h12M4 13.5h8',alignR:'M2 3h12M6 6.5h8M2 10h12M6 13.5h8',
  sizeL:'M2 14L8 2l6 12M4.3 9.5h7.4',sizeM:'M3 14l5-10 5 10M4.9 10.5h6.2',sizeS:'M4.5 14L8 6.5l3.5 7.5M5.8 11.5h4.4',
  bold:'M4 2.5h4.2a2.8 2.8 0 010 5.6H4zM4 8.1h5a2.9 2.9 0 010 5.8H4z',
  trash:'M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5M7 7v4M9 7v4'
};
function hdfIcon(name){
  const NS='http://www.w3.org/2000/svg',sv=document.createElementNS(NS,'svg'),pa=document.createElementNS(NS,'path');
  sv.setAttribute('viewBox','0 0 16 16');sv.setAttribute('width','16');sv.setAttribute('height','16');sv.setAttribute('aria-hidden','true');sv.setAttribute('class','hdf-svg');
  pa.setAttribute('d',HDF_IC[name]);pa.setAttribute('fill','none');pa.setAttribute('stroke','currentColor');pa.setAttribute('stroke-width','1.6');pa.setAttribute('stroke-linecap','round');pa.setAttribute('stroke-linejoin','round');
  sv.append(pa);return sv;
}
function hdfBtn(label,title,fn,on,dis,peek){
  const ic=label&&typeof label==='object'?label:null;
  const b=h('button',{type:'button',class:'hdf-b'+(ic?' hdf-i':'')+(on?' on':''),title:title||(ic?ic.t:''),'aria-pressed':on?'true':'false'},ic?hdfIcon(ic.ic):label);
  if(ic)b.setAttribute('aria-label',ic.t+(title?'：'+title:''));
  if(dis)b.disabled=true;
  b.addEventListener('mousedown',e=>e.preventDefault());
  b.addEventListener('click',()=>{if(!b.disabled)fn();});
  if(peek&&!on&&!dis)PEEK_BTN.set(b,peek);
  return b;
}
const hdfG=(name,...els)=>h('div',{class:'hdf-g'},name?h('span',{class:'hdf-n'},name):null,...els);
function hdfSel(list,val,fn,label){
  const e=h('select',{'aria-label':label},list.map(x=>h('option',{value:x[0]},x[1])));e.value=val;
  e.addEventListener('change',()=>fn(e.value));return e;
}
// 自訂版頭的結構操作（版頭設定欄與預覽共用同一份資料）
function custAfter(sel){if(sel)hdSel=Object.assign({k:'cell'},sel);rebuildHead();redrawCustPv();}
function custNewCell(U){return {id:U.nid++,type:'free',w:0,align:'l',size:'M',bold:false,text:''};}
function custAddCol(ri,cj){const U=getCust(),row=U.rows[ri];if(row.cells.length>=MAX_COLS)return;row.cells.splice(cj+1,0,custNewCell(U));evenRow(row);custAfter({ri,cj:cj+1});}
function custDelCol(ri,cj){const U=getCust(),row=U.rows[ri];if(row.cells.length<2)return;(row.spare=row.spare||[]).push(row.cells.splice(cj,1)[0]);evenRow(row);custAfter({ri,cj:Math.min(cj,row.cells.length-1)});}
function custAddRow(ri){const U=getCust();if(U.rows.length>=MAX_ROWS)return;const c=custNewCell(U);c.w=100;U.rows.splice(ri+1,0,{id:U.nid++,cells:[c],spare:[]});U.over={};custAfter({ri:ri+1,cj:0});}
function custDelRow(ri){const U=getCust();if(U.rows.length<2)return;U.spare.push(U.rows.splice(ri,1)[0]);U.over={};custAfter({ri:Math.min(ri,U.rows.length-1),cj:0});}
function custMoveRow(ri,d){const U=getCust(),j=ri+d;if(j<0||j>=U.rows.length)return;[U.rows[ri],U.rows[j]]=[U.rows[j],U.rows[ri]];U.over={};custAfter({ri:j,cj:hdSel?hdSel.cj:0});}
const ID_POS_SHORT={r2:'靠右',c2:'置中',l2:'靠左',same:'同一列',none:'不印'};
function hdfBar(){
  const C=S.cfg,rows=[];
  if(hdSel.k==='cell'){
    const U=getCust(),ri=Math.min(hdSel.ri,U.rows.length-1),row=U.rows[ri],cj=Math.min(hdSel.cj,row.cells.length-1),c=row.cells[cj];
    hdSel.ri=ri;hdSel.cj=cj;
    const fmt=(fn)=>{fn();rebuildHead();redrawCustPv();};
    const sp=rowSpans(row)[cj],wv=Math.round((sp[1]-sp[0])*100);
    const slider=h('input',{type:'range',min:8,max:92,step:1,value:Math.min(92,Math.max(8,wv)),'aria-label':'欄寬'});
    const wl=h('span',{class:'hdf-v'},wv+'%');
    slider.disabled=row.cells.length<2;
    slider.addEventListener('input',()=>{
      const v=+slider.value/100,s2=rowSpans(row)[cj];
      if(cj<row.cells.length-1)moveBoundary(row,cj+1,s2[0]+v);else if(cj>0)moveBoundary(row,cj,s2[1]-v);
      wl.textContent=slider.value+'%';save();redrawCustPv(true);
    });
    slider.addEventListener('change',()=>{rebuildHead();redrawCustPv();});
    rows.push(h('div',{class:'hdf-r'},
      hdfG('內容',hdfSel(HD_TYPES,c.type,v=>fmt(()=>{c.type=v;}),'這一格的內容')),
      hdfG('對齊',...[['l','靠左'],['c','置中'],['r','靠右']].map(([v,n])=>hdfBtn({ic:'align'+v.toUpperCase(),t:n},'',()=>fmt(()=>{c.align=v;}),c.align===v,false,{t:c,k:['align'],f:()=>{c.align=v;},r:()=>redrawCustPv(true)}))),
      hdfG('字級',...[['L','大'],['M','中'],['S','小']].map(([v,n])=>hdfBtn({ic:'size'+v,t:'字級'+n},'',()=>fmt(()=>{c.size=v;}),c.size===v,false,{t:c,k:['size'],f:()=>{c.size=v;},r:()=>redrawCustPv(true)}))),
      hdfBtn({ic:'bold',t:'粗體'},'',()=>fmt(()=>{c.bold=!c.bold;}),c.bold,false,{t:c,k:['bold'],f:()=>{c.bold=!c.bold;},r:()=>redrawCustPv(true)}),
      c.type==='free'?hdfBtn('插入【讀卡方式】','在這一格文字最後加上【讀卡方式】，印出時會自動塗黑選到的方框',()=>fmt(()=>{const t=c.text||'';if(!t.includes(CARD_TOKEN))c.text=t+CARD_TOKEN;}),String(c.text||'').includes(CARD_TOKEN)):null));
    rows.push(h('div',{class:'hdf-r'},
      hdfG('欄寬',slider,wl),
      hdfG('欄',hdfBtn('＋','在這格右邊加一欄',()=>custAddCol(ri,cj),false,row.cells.length>=MAX_COLS),hdfBtn('－','刪掉這一欄',()=>custDelCol(ri,cj),false,row.cells.length<2),
        hdfBtn('均分','這一列的欄寬平均分配',()=>fmt(()=>evenRow(row)),false,row.cells.length<2)),
      hdfG('列',hdfBtn('＋','在這一列下面加一列',()=>custAddRow(ri),false,U.rows.length>=MAX_ROWS),hdfBtn('－','刪掉這一列',()=>custDelRow(ri),false,U.rows.length<2),
        hdfBtn('↑','這一列往上移',()=>custMoveRow(ri,-1),false,ri===0),hdfBtn('↓','這一列往下移',()=>custMoveRow(ri,1),false,ri===U.rows.length-1))));
    const base=[['all','全部有框'],['none','不要框線'],['outer','只留外框'],['hline','只留橫線']];
    const rs=h('button',{type:'button',class:'hdf-b',title:'只把目前選的這一個回到剛開始的樣子'},'重新開始');
    rs.addEventListener('mousedown',e=>e.preventDefault());
    twoClick(rs,()=>{HIST.commit();S.cfg.custom=newCust(U.src);rebuildHead();redrawCustPv();},'清掉這個起點的修改？再按一次');
    rows.push(h('div',{class:'hdf-r'},
      hdfG('起點（可來回切換，各自保留）',...CU_SRC.map(([v,n])=>hdfBtn(n.replace('套用',''),'',()=>{HIST.commit();switchCust(v);rebuildHead();redrawCustPv();},U.src===v)),rs)));
    rows.push(h('div',{class:'hdf-r'},
      hdfG('框線',...base.map(([v,n])=>hdfBtn(n,'',()=>fmt(()=>{U.base=v;U.over={};}),U.base===v&&!Object.keys(U.over||{}).length))),
      hdfG('線型',hdfSel(LINE_STYLES,U.style,v=>fmt(()=>{U.style=v;}),'框線線型')),
      hdfG('粗細',hdfSel(LINE_WIDTHS,U.width,v=>fmt(()=>{U.width=v;}),'框線粗細')),
      hdfG('顏色',hdfSel(LINE_COLORS,U.color,v=>fmt(()=>{U.color=v;}),'框線顏色'))));
    if(c.type==='title')rows.push(h('div',{class:'hdf-r'},hdfBtn('帶入範例大標題','把依今天日期產生的範例變成真正的文字',()=>{HIST.commit();C.titleText=titleExample(C);C.titleMode='free';rebuildHead();redrawCustPv();})));
    rows.push(h('div',{class:'hdf-r'},h('span',{class:'hdf-n'},'點框線可開關；左右拖拉欄與欄之間的界線可調欄寬。')));
  }else if(hdSel.k==='sec'){
    const s=S.sections.find(x=>x.id===hdSel.id);
    if(!s||isGsat())return rows;
    const field=(val,set,o)=>{
      const i=h('input',{type:'text',value:val==null?'':val,placeholder:o.ph||'','aria-label':o.label,style:`width:${o.w||'8em'}`});
      if(o.ascii)i.dataset.ascii='math';
      i.addEventListener('input',()=>{set(i.value);changed();if(o.live)o.live();});
      i.addEventListener('change',()=>{try{renderTypePicker();}catch(e){}});
      i.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();i.blur();}});
      return i;
    };
    const redo=fn=>{HIST.commit();fn();changed();try{renderTypePicker();}catch(e){}hdfBuiltKey=null;hdfHd=null;hdFloatSync();};
    rows.push(h('div',{class:'hdf-r'},
      hdfG('題型名稱',field(s.name,v=>{s.name=v;},{label:'題型名稱',w:'9em'})),
      hdfG(`每${ptsUnit(s)}配分`,field(s.pts,v=>{s.pts=v;},{label:'每題配分',ph:'各題不同可留空',w:'7em',ascii:true}),h('span',{class:'hdf-v'},'分'))));
    const ta=h('textarea',{rows:1,'aria-label':'大題說明',placeholder:s.type==='multi'?'留空＝依下方「答錯給分」自動產生':'例如：答案若為分數，請化為最簡分數',style:'width:30em'});
    ta.value=s.desc||'';ta.dataset.fmt='1';
    ta.addEventListener('input',()=>{s.desc=ta.value;changed();});
    ta.addEventListener('change',()=>{try{renderTypePicker();}catch(e){}});
    ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&!descBoxed(s))e.preventDefault();});
    const fb=[...fmtButtons(ta).slice(1,4),colorBtn('btn small',k=>applyFmt(ta,'col:'+k),()=>colorOf(ta))];
    rows.push(h('div',{class:'hdf-r'},hdfG('大題說明',ta)));
    rows.push(h('div',{class:'hdf-r'},hdfG('選取文字',...fb)));
    rows.push(h('div',{class:'hdf-r'},
      hdfG('標題版式',...HEAD_LAYOUTS.map(l=>hdfBtn(l.name,l.tip,()=>redo(()=>{setHeadLayout(s,l);}),l===headLayoutOf(s),false,{t:s,k:['ptsPos','descPos'],f:()=>setHeadLayout(s,l)})))));
    if(s.type==='multi'){
      const au=C.multiN===5?partialAuto(s):null;
      const pi=(k,ph)=>field(C[k],v=>{C[k]=v;},{label:'答錯給分',ph:ph,w:'3.2em',ascii:true,live:()=>{}});
      rows.push(h('div',{class:'hdf-r'},hdfG('答錯給分','只錯一個選項',pi('multiP1',au?fmt(au.p1):''),'分，錯兩個',pi('multiP2',au?fmt(au.p2):''),'分，錯三個以上',pi('multiP3','0'),'分'),
        h('span',{class:'hdf-n'},'留空＝依大考規則自動算')));
    }
  }else if(hdSel.k==='note'){
    const k=hdSel.list,L=C[k]||[];
    if(!L.length)return rows;
    const i=Math.min(hdSel.i,L.length-1);hdSel.i=i;const b=L[i];
    const op=fn=>{const a=document.activeElement;if(a&&a.blur)a.blur();HIST.commit();fn();changed();buildSettings();hdeStale=true;redrawNotes(k);};
    rows.push(h('div',{class:'hdf-r'},
      hdfG('這一段',...[['l','靠左'],['c','置中'],['r','靠右']].map(([v,n])=>hdfBtn({ic:'align'+v.toUpperCase(),t:n},'',()=>op(()=>{b.align=v;}),b.align===v))),
      hdfG('字級',hdfSel(NOTE_SIZE,b.size,v=>op(()=>{b.size=v;}),'字級')),
      hdfBtn({ic:'bold',t:'粗體'},'整段粗體',()=>op(()=>{b.bold=!b.bold;}),b.bold),
      hdfBtn('底線','整段加底線',()=>op(()=>{b.under=!b.under;}),b.under),
      hdfBtn('外框','整段加外框',()=>op(()=>{b.box=!b.box;}),b.box)));
    const fb=(key,html,tip)=>{const x=h('button',{type:'button',class:'hdf-b',title:tip});x.innerHTML=html;x.addEventListener('mousedown',e=>e.preventDefault());x.addEventListener('click',()=>noteFmt(key));return x;};
    rows.push(h('div',{class:'hdf-r'},hdfG('選取文字',fb('b','<b>B</b>','粗體（Ctrl/⌘＋B）'),fb('u','<span class="fu">U</span>','底線（Ctrl/⌘＋U）'),fb('d','<span class="fd">U</span>','雙底線（Ctrl/⌘＋Shift＋U）'),fb('w','<span class="fw">U</span>','波浪線'),fb('e','<span class="fe">點</span>','著重點'),fb('f','<span class="fb">框</span>','加外框（再按一次取消）'),colorBtn('hdf-b',k=>noteFmt('col:'+k)),fb('x','清除','清除選取範圍內的格式'))));
    rows.push(...noteFigBar(k,i));
    const mv=j=>op(()=>{const t=L[i];L[i]=L[j];L[j]=t;hdSel.i=j;});
    rows.push(h('div',{class:'hdf-r'},
      hdfG('段落',hdfBtn('＋','在這一段下面新增一段',()=>{const a=document.activeElement;if(a&&a.blur)a.blur();noteAdd(k,i+1);},false,L.length>=12),
        hdfBtn({ic:'trash',t:'刪除'},'刪掉這一段',()=>{op(()=>{L.splice(i,1);hdSel.i=Math.max(0,i-1);});if(!(C[k]||[]).length)hdfHide();},false),
        hdfBtn('↑','往上移',()=>mv(i-1),false,i===0),hdfBtn('↓','往下移',()=>mv(i+1),false,i===L.length-1)),
      k==='top'?hdfBtn('插入劃卡提醒範例','把「請將答案劃記於答案卡上…」放進來',()=>op(()=>{if(!b.t.trim())b.t=NOTE_CARD;else if(L.length<12){L.splice(i+1,0,noteBlock(NOTE_CARD));hdSel.i=i+1;}})):null,
      k==='end'?(()=>{const r=h('input',{type:'range',min:0,max:100,step:5,value:cleanPos(C.endPos),'aria-label':'卷尾提醒上下位置'});const l=h('span',{class:'hdf-v'},cleanPos(C.endPos)+'%');
        r.addEventListener('input',()=>{C.endPos=+r.value;l.textContent=r.value+'%';save();});r.addEventListener('change',()=>{HIST.commit();changed();buildSettings();});
        return hdfG('印出時的上下位置（0% 緊接最後一題，100% 貼近頁尾）',r,l);})():null));
  }else{
    const key=hdSel.key;
    if(key==='title')rows.push(h('div',{class:'hdf-r'},hdfG('標題',hdfBtn('帶入範例','把依今天日期產生的範例變成真正的文字',()=>{
      HIST.commit();
      const t=titleExample(C),f=document.querySelector('#outMain .paper .hde[data-hde-key="title"]');
      C.titleText=t;C.titleMode='free';if(f)f.textContent=t;hdeStale=true;changed();}),
      ...(LAY(C).titleFit?[hdfBtn('標題自動縮小成一行','標題太長時自動縮小字級，讓它維持一行（印出來也一樣）；再按一次取消',()=>{
        const a=document.activeElement;if(a&&a.blur)a.blur();HIST.commit();C.titleFit=!C.titleFit;rebuildHead();},!!C.titleFit,false,{t:C,k:['titleFit'],f:()=>{C.titleFit=true;}})]:[]))));
    if((key==='title'||key==='id')&&ID_ROW_LAYOUTS.includes(layoutKeyOf(C))){
      rows.push(h('div',{class:'hdf-r'},hdfG('班級座號姓名位置',...idPosList(C).map(([v])=>hdfBtn(ID_POS_SHORT[v]||v,'',()=>{
        const a=document.activeElement;if(a&&a.blur)a.blur();C.idPos=v;rebuildHead();},idPosOf(C)===v,false,{t:C,k:['idPos'],f:()=>{C.idPos=v;}})))));
    }
    if((key==='title'||key==='id')&&!LAY(C).quiz&&(ID_ROW_LAYOUTS.includes(layoutKeyOf(C))||LAY(C).titleSimple))
      rows.push(h('div',{class:'hdf-r'},hdfBtn('自由調整版頭…','轉成自訂版頭，用格線自己排（可按「復原」）',()=>{const a=document.activeElement;if(a&&a.blur)a.blur();hdfHide();tuneAsCustom();})));
  }
  if(rows.length){
    const hb=(cls,label,tip,fn,dis)=>{
      const b=hdfBtn(label,tip,()=>{},false,dis);b.classList.add(cls);
      b.addEventListener('click',e=>{const a=document.activeElement;if(a&&a.classList&&a.classList.contains('hde'))a.blur();fn(e);});
      return b;
    };
    rows[0].append(hdfG('',hb('hist-undo','↶ 上一步','回到上一步（Ctrl+Z／⌘Z）',e=>HIST.undo(e),!HIST.canUndo()),hb('hist-redo','↷ 下一步','重做剛剛退回的動作（Ctrl+Shift+Z／⌘⇧Z）',e=>HIST.redo(e),!HIST.canRedo())));
  }
  return rows;
}
function hdFloatSync(){
  if(PEEK.shown){hdfMark();return;}   // 滑過預告時工具列不重建（重建會讓滑鼠下的按鈕消失）
  const hd=hdfAnchor();
  if(!hdSel||!hd||outTab!=='preview'){if(!hd||outTab!=='preview')hdfHide();return;}
  if(hdfEl&&(hdfHd===hd||(hdSel.k==='sec'&&hdfBuiltKey==='sec'+hdSel.id))){hdfHd=hd;hdfMark();return;}
  const rows=hdfBar();
  if(!rows.length){if(hdfEl){hdfEl.remove();hdfEl=null;}hdfHd=hd;return;}
  if(!hdfEl){hdfEl=h('div',{id:'hdFloat',role:'toolbar','aria-label':'版頭調整'});document.body.append(hdfEl);}
  hdfEl.replaceChildren(...rows);hdfHd=hd;hdfBuiltKey=hdSel.k==='sec'?'sec'+hdSel.id:null;
  hdfMark();
  try{hdSugSync();}catch(e){}
}
function hdfPick(sel){
  try{if(sel&&sel.k)bubbleSeen(sel.k==='sec'?'sec':'hd');}catch(e){}
  hdSel=sel;hdfHd=null;hdFloatSync();
}
function initHdFloat(){
  if(initHdFloat.done)return;initHdFloat.done=true;
  const main=document.getElementById('outMain');
  initNoteFigs(main);
  main.addEventListener('focusin',e=>{
    if(outTab!=='preview')return;
    const f=e.target.closest&&e.target.closest('.hde');
    if(f&&/^note:/.test(f.dataset.hdeKey||'')&&f.closest('.paper')){const m=f.dataset.hdeKey.split(':');hdfPick({k:'note',list:m[1],i:+m[2]});return;}
    if(!f||!f.closest('.paper .hd'))return;
    const cc=f.closest('.cc');
    if(cc&&cc.dataset.ri!=null)hdfPick({k:'cell',ri:+cc.dataset.ri,cj:+cc.dataset.cj});
    else if(f.dataset.hdeKey==='title'||f.dataset.hdeKey==='id')hdfPick({k:'fixed',key:f.dataset.hdeKey});
    else hdfHide();
  });
  main.addEventListener('click',e=>{
    if(outTab!=='preview')return;
    const ps=e.target.closest&&e.target.closest('.pv-sec[data-ps]');
    if(ps&&!ps.classList.contains('gs')&&!e.target.closest('.hde')){if(!hdSel||hdSel.k!=='sec'||hdSel.id!==+ps.dataset.ps)hdfPick({k:'sec',id:+ps.dataset.ps});return;}
    const cc=e.target.closest&&e.target.closest('.hd.cust .cc');
    if(cc&&!e.target.closest('.hit')&&cc.dataset.ri!=null&&(!hdSel||hdSel.k!=='cell'||hdSel.ri!==+cc.dataset.ri||hdSel.cj!==+cc.dataset.cj))hdfPick({k:'cell',ri:+cc.dataset.ri,cj:+cc.dataset.cj});
  });
  document.addEventListener('pointerdown',e=>{
    if(!hdfEl&&!hdSel)return;
    if(e.target.closest&&(e.target.closest('#hdFloat')||e.target.closest('#outMain .paper .hd')||e.target.closest('#outMain .paper .pv-notice')||e.target.closest('#outMain .paper .pv-sec')))return;
    hdfHide();
  },true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&hdfEl&&!e.defaultPrevented)hdfHide();});
  main.addEventListener('scroll',()=>{hdfPlace();hdSugSync();},{passive:true});
  addEventListener('resize',()=>{hdfPlace();hdSugSync();});
}