/* ============================================================
 * 版頭｜試卷提醒、卷尾提醒：把圖和表格拖到想要的位置
 * ------------------------------------------------------------
 * 拖動過的段落記 b.figAt＝{圖庫編號:{x,y,w,s}}，同一段的圖和表格就都改用這個位置：
 *   x、w  左邊和寬度，占整行的比例（表格的 w 只是量到的寬度，用來算文字讓開多少）
 *   y     離這一段最上面多遠（em，內文字級）；可以是負的，圖就往上移
 *   s     'l'／'r'：圖在左邊／右邊，這一段的文字讓開；沒有就是文字不動
 * 這一段的高度取文字和圖比較低的那一個，後面的題目不會和圖重疊。
 * 沒有 figAt 的段落照 notefig.js 的排法。
 * ============================================================ */

const NOTEAT_GAP=0.02,NOTEAT_TEXTMIN=0.2,NOTEAT_YMAX=60;
const noteFree=b=>!!(b&&b.figAt);

/** 讀檔時過濾；每張圖都要有位置，缺的補在左上角。 */
function noteAtClean(at,ids){
  if(!at||typeof at!=='object'||Array.isArray(at))return null;
  const num=(v,a,z,d)=>Number.isFinite(v)?dgR(dgClamp(v,a,z)):d;
  return Object.fromEntries(ids.map(id=>{
    const a=at[id]||{},w=num(a.w,NOTEFIG_MIN/100,1,NOTEFIG_W/100);
    return [id,{x:num(a.x,0,1,0),y:num(a.y,-NOTEAT_YMAX,NOTEAT_YMAX,0),w,...(a.s==='l'||a.s==='r'?{s:a.s}:{})}];
  }));
}
/** 新加的圖：放在這一段最下面，三張一列。y0＝目前的底。 */
function noteAtAdd(b,ids,y0){
  if(b.figAt)ids.forEach((id,n)=>{b.figAt[id]={x:dgR(n%3*(NOTEFIG_W/100+NOTEAT_GAP)),y:dgR(y0+Math.floor(n/3)*10),w:NOTEFIG_W/100};});
}
/** 文字讓開後，左右各留多少（占整行的比例）；剩下的寬度太窄就不讓。 */
function noteGaps(b){
  let l=0,r=0;
  Object.values(b.figAt||{}).forEach(a=>{if(a.s==='l')l=Math.max(l,a.x+a.w+NOTEAT_GAP);else if(a.s==='r')r=Math.max(r,1-a.x+NOTEAT_GAP);});
  return 1-l-r<NOTEAT_TEXTMIN?{l:0,r:0}:{l:dgR(l),r:dgR(r)};
}

// ---- 預覽 ----
function noteFreeEl(b){
  return h('div',{class:'pvn-figs free'},noteFigsOf(b).map(f=>{
    const a=b.figAt[f.id],it=figEl(f,100),tbl=f.kind==='table';
    it.className='figit';it.dataset.nf=String(f.id);
    it.setAttribute('style',(tbl?'max-width:100%;':`width:${dgR(a.w*100)}%;`)+`margin-left:${dgR(a.x*100)}%;margin-top:${a.y}em`);
    if(tbl)it.dataset.tw=String(a.w);else{it.dataset.w=String(dgR(a.w*100));figFitEl(it,1,a.w);}
    return it;
  }));
}
function noteTextGap(b,el){const g=noteGaps(b);if(g.l||g.r){el.style.marginLeft=g.l*100+'%';el.style.marginRight=g.r*100+'%';}}
/** 圖壓到提醒文字時加紅框，和題目的附圖相同；只在畫面上，不會印。 */
function noteFigHits(root){
  root.querySelectorAll('.pvn-base.free .figit').forEach(it=>{
    const r=it.getBoundingClientRect(),boxes=[];
    it.closest('.pv-notice').querySelectorAll('.pvn-in>div').forEach(d=>{const g=document.createRange();g.selectNodeContents(d);boxes.push(...g.getClientRects());});
    it.classList.toggle('hit',boxes.some(b=>b.width>1&&r.left<b.right-1&&r.right>b.left+1&&r.top<b.bottom-5&&r.bottom>b.top+5));
  });
}

// ---- PDF ----
function noteFreeTex(b,dec,al,ls){
  const g=noteGaps(b),figs=noteFigsOf(b).map(f=>{const a=b.figAt[f.id];return `\\ExamNoteFig{${a.x}}{${a.y}}{${noteFigTexOne(f,a.w)}}`;}).join('');
  const body=`\\ExamNoteFree{${dec}}{${al}}{${g.l}}{${dgR(1-g.l-g.r)}}{${b.t.trim()?ls.join('\\par '):''}}{${figs}}`;
  return b.box?`  \\ExamNoteBoxed{${dec}}{${b.align}}{}{\\ExamNoteMeasure{\\hskip\\linewidth}}{${body}}`:'  '+body;
}

// ---- 量位置 ----
const noteBaseEl=(k,i)=>document.querySelector(`#outMain .paper .pv-notice[data-pn="${k}"] .pvn[data-ni="${i}"] .pvn-base`);
/** 這一段的範圍（畫面上的 px）和內文 1em 的大小。 */
function noteGeom(base){
  const r=base.getBoundingClientRect(),k=r.width/(base.offsetWidth||r.width)||1;
  return {r,W:r.width,em:(parseFloat(getComputedStyle(base.querySelector('.pvn-figs')).fontSize)||13)*k};
}
function noteBottom(k,i){const e=noteBaseEl(k,i);if(!e)return 0;const g=noteGeom(e);return dgR(g.r.height/g.em+.3);}
/** 文字占滿整行時的高度：先拿掉讓開的留白再量。 */
function noteTextH(base){
  const t=base.querySelector('.pvn-in');if(!t||!t.textContent.trim())return 0;
  const {marginLeft:l,marginRight:r}=t.style;t.style.marginLeft=t.style.marginRight='';
  const v=t.getBoundingClientRect().height;t.style.marginLeft=l;t.style.marginRight=r;return v;
}
/** 還沒拖過的段落：把現在看到的位置記下來，其他圖才不會跟著跑。 */
function noteAtNow(k,i){
  const b=S.cfg[k][i];if(b.figAt)return clone(b.figAt);
  const base=noteBaseEl(k,i),g=noteGeom(base),at={};
  base.querySelectorAll('.figit').forEach(it=>{const r=it.getBoundingClientRect();at[it.dataset.nf]={x:dgR((r.left-g.r.left)/g.W),y:dgR((r.top-g.r.top)/g.em),w:dgR(Math.min(1,r.width/g.W))};});
  return noteAtClean(at,b.figs);
}
const noteXClamp=(x,w)=>dgR(dgClamp(x,0,Math.max(0,1-w)));
/** 放下的位置和文字同高，就讓文字讓開；放在文字下面就不用。 */
function noteSideOf(a,hh,textH,em){
  const top=a.y*em;return textH&&top<textH-.4*em&&top+hh>.4*em?(a.x+a.w/2<.5?'l':'r'):undefined;
}
function noteAtSet(a,o){Object.assign(a,o);if(!a.s)delete a.s;}

/** 表格內容改過以後，重新量寬度。 */
function noteTableW(k,id){
  (S.cfg[k]||[]).forEach((b,i)=>{
    const a=b.figAt&&b.figAt[id],it=a&&noteFigIn(k,i).find(x=>x.dataset.nf===String(id));if(!it)return;
    const w=dgR(Math.min(1,it.getBoundingClientRect().width/noteGeom(noteBaseEl(k,i)).W));
    if(Math.abs(w-a.w)>.002){a.w=w;a.x=noteXClamp(a.x,w);changed();redrawNotes(k);}
  });
}

// ---- 拖動 ----
let noteYield=true;   // 上一次選的「文字讓開」，下一張圖照用
function noteMoveStart(e){
  const it=!e.button&&e.target.closest?e.target.closest('#outMain .paper .pvn-figs .figit'):null;
  if(!it||outTab!=='preview'||e.target.closest('.dgh')||!it.closest('.pvn[data-ni]'))return;
  e.preventDefault();
  const k=it.closest('[data-pn]').dataset.pn,i=+it.closest('.pvn').dataset.ni,id=it.dataset.nf,r=it.getBoundingClientRect();
  const d={k,i,id,r,ox:e.clientX-r.left,oy:e.clientY-r.top,x0:e.clientX,y0:e.clientY,ghost:null,t:null};
  const on=f=>{[['pointermove',mv],['pointerup',up],['pointercancel',stop]].forEach(([t,g])=>window[f](t,g,true));window[f]('keydown',esc,true);};
  const stop=()=>{on('removeEventListener');dgGuidesOff();if(d.ghost){d.ghost.remove();dgJustDragged=true;}};
  const mv=ev=>{if(d.ghost||Math.hypot(ev.clientX-d.x0,ev.clientY-d.y0)>=4)noteMoveTo(d,ev);};
  const up=()=>{stop();if(d.t)noteMoveDrop(d);};
  const esc=ev=>{if(ev.key==='Escape'&&d.ghost){ev.preventDefault();ev.stopImmediatePropagation();stop();}};
  on('addEventListener');
}
function noteGhost(d){
  const it=noteFigIn(d.k,d.i).find(x=>x.dataset.nf===d.id),src=it&&it.querySelector('img,table,svg');
  d.ghost=h('div',{class:'dgghost'});
  if(src){const c=src.cloneNode(true);if(!c.matches('table'))c.style.cssText='width:100%;height:100%;max-width:none';d.ghost.append(c);}
  d.ghost.style.cssText=`width:${d.r.width}px;height:${d.r.height}px;font-size:${it?getComputedStyle(it).fontSize:'13px'}`;
  document.body.append(d.ghost);
}
function noteMoveTo(d,e){
  const base=noteBaseEl(d.k,d.i);if(!base)return;
  if(!d.ghost)noteGhost(d);
  const g=noteGeom(base),nr=base.closest('.pv-notice').getBoundingClientRect(),w=d.r.width/g.W;
  if(!d.others){   // 對齊線：整行的左右和中間、文字的上下、同一段的其他圖
    d.a={w};d.selfH=d.r.height;d.others=[{l:0,r:g.W,t:0,b:noteTextH(base)||d.r.height}];
    base.querySelectorAll('.figit').forEach(x=>{if(x.dataset.nf===d.id)return;const r=x.getBoundingClientRect();d.others.push({l:r.left-g.r.left,r:r.right-g.r.left,t:r.top-g.r.top,b:r.bottom-g.r.top});});
  }
  let gx=e.clientX-d.ox-g.r.left,gy=e.clientY-d.oy-g.r.top;
  if(e.altKey)dgGuidesOff();else({gx,gy}=dgSnap(base,d,gx,gy));
  gx=dgClamp(gx,0,Math.max(0,g.W-d.r.width));gy=dgClamp(gy,nr.top-g.r.top,NOTEAT_YMAX*g.em);
  d.ghost.style.left=g.r.left+gx+'px';d.ghost.style.top=g.r.top+gy+'px';
  d.t={x:noteXClamp(gx/g.W,w),y:Math.round(gy/g.em*100)/100,w:dgR(w)};
}
function noteMoveDrop(d){
  const base=noteBaseEl(d.k,d.i);if(!base)return;
  const at=noteAtNow(d.k,d.i),a=at[d.id];if(!a)return;
  noteAtSet(a,{...d.t,s:noteYield?noteSideOf(d.t,d.r.height,noteTextH(base),noteGeom(base).em):undefined});
  noteFigEdit(d.k,d.i,b=>{b.figAt=at;},d.id);
}
/** 拖動過的圖拉控點：對面的角留在原處，只改這一張。 */
function noteFreePull(e,dot){
  const {list:k,i}=hdSel,it=dot.closest('.figit'),id=it.dataset.nf,o=S.cfg[k][i].figAt[id];
  const c=['tl','tr','bl','br'].find(x=>dot.classList.contains(x)),dir=figCornerDir(c),g=noteGeom(noteBaseEl(k,i)),ar=it.getBoundingClientRect().height/(o.w*g.W),x0=e.clientX;
  let n=null;
  const on=f=>[['pointermove',mv],['pointerup',end],['pointercancel',end]].forEach(([t,fn])=>window[f](t,fn,true));
  const mv=ev=>{
    const w=dgR(dgClamp(o.w+dir*(ev.clientX-x0)/g.W,NOTEFIG_MIN/100,dir<0?o.x+o.w:1-o.x)),d=w-o.w;
    n={w,x:noteXClamp(dir<0?o.x-d:o.x,w),y:c[0]==='t'?Math.round((o.y-d*ar*g.W/g.em)*100)/100:o.y};
    noteFreeShow(k,i,id,n);
  };
  const end=ev=>{
    on('removeEventListener');dgJustDragged=!!n;
    if(ev.type==='pointerup'&&n&&n.w!==o.w)noteFigEdit(k,i,b=>Object.assign(b.figAt[id],n),id);else redrawNotes(k);
  };
  on('addEventListener');
}
/** 拖曳途中只改畫面，放開才存檔。 */
function noteFreeShow(k,i,id,a){
  const it=noteFigIn(k,i).find(x=>x.dataset.nf===id);if(!it)return;
  it.style.width=a.w*100+'%';it.style.marginLeft=a.x*100+'%';it.style.marginTop=a.y+'em';
  const im=it.querySelector('img,svg[data-figsvg]');if(im){im.style.width='100%';im.style.maxWidth='100%';}
  figFrameFit(it);
}
function noteNudge(dx,dy){
  const {list:k,i,fig:id}=hdSel,at=noteAtNow(k,i),a=at[id];if(!a)return;
  a.x=noteXClamp(a.x+dx*.003,a.w);a.y=Math.round(dgClamp(a.y+dy*.15,-NOTEAT_YMAX,NOTEAT_YMAX)*100)/100;
  noteFigEdit(k,i,b=>{b.figAt=at;},id);
}
/** 浮動工具列：選到的那張圖的位置和大小。 */
function noteFreeBar(k,i){
  const b=S.cfg[k][i],id=hdSel&&hdSel.fig,a=id&&b.figAt[id],f=a&&findFig(id),edit=fn=>noteFigEdit(k,i,fn,id);
  const back=hdfBtn('回到文字下面','取消這一段拖過的位置，圖和表格排回文字下面',()=>edit(x=>{delete x.figAt;}));
  if(!f)return hdfG('位置',h('span',{class:'hdf-n'},'點一下圖或表格再調整'),back);
  const wide=()=>{const r=noteFigIn(k,i).find(x=>x.dataset.nf===id);return r?dgR(r.getBoundingClientRect().width/noteGeom(noteBaseEl(k,i)).W):a.w;};   // 表格的寬度跟內容，要現量
  const els=[hdfBtn('文字讓開','這一段的文字排在圖的旁邊，不會被圖蓋住；再按一次，文字就不動',()=>{noteYield=!a.s;const w=wide();edit(x=>noteAtSet(x.figAt[id],{w,s:noteYield?(a.x+w/2<.5?'l':'r'):undefined}));},!!a.s),
    hdfBtn('水平置中','左右移到整行的正中央，高低不變',()=>{const w=wide();edit(x=>noteAtSet(x.figAt[id],{w,x:noteXClamp((1-w)/2,w),s:undefined}));})];
  if(f.kind!=='table'){
    const max=Math.max(NOTEFIG_MIN,Math.floor((1-a.x)*100)),now=Math.round(a.w*100),v=h('span',{class:'hdf-v'},now+'%');
    const rg=h('input',{type:'range',min:NOTEFIG_MIN,max,step:1,value:now,'aria-label':'圖寬'});
    rg.addEventListener('input',()=>{v.textContent=rg.value+'%';noteFreeShow(k,i,id,{...a,w:rg.value/100});});
    rg.addEventListener('change',()=>edit(x=>{x.figAt[id].w=rg.value/100;}));
    els.push(rg,v);
  }
  return hdfG('選到的'+(f.kind==='table'?'表格':'圖'),...els,back);
}
function initNoteMove(main){
  main.addEventListener('pointerdown',noteMoveStart);
  main.addEventListener('dragstart',e=>{if(e.target.closest&&e.target.closest('.pvn-figs'))e.preventDefault();});
  document.addEventListener('keydown',e=>{
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!d||!hdSel||hdSel.k!=='note'||!hdSel.fig||e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||e.target.isContentEditable)return;
    e.preventDefault();const s=e.shiftKey?8:1;noteNudge(d[0]*s,d[1]*s);
  },true);
}
