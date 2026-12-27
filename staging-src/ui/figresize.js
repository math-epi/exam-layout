/* ============================================================
 * 介面｜在預覽上縮放附圖、選圖的位置
 * ------------------------------------------------------------
 * 圖有兩種狀態：
 *   照題目排法（q.figAt 沒有值）：縮放只改圖寬（core/figsize.js），排法不變。
 *   拖過位置（q.figAt 有值）：縮放改 figAt 裡的寬度，由拖曳程式（index.src.html 的 dg… 函式）處理。
 * 不管哪一種，都從畫面上看到的大小開始算。
 * ============================================================ */

/** 正在看的那份預覽裡，這一題照題目排法放的圖：[{id, el, im}]。 */
function figShownEls(q){
  const root=document.querySelector(FX.on?'.fx-pv':'#outMain');if(!root)return [];
  return [...root.querySelectorAll('[data-fid]')].filter(el=>el.offsetWidth&&!el.closest('.pv-stage,.fx-stage')&&el.closest(`[data-pq="${q.id}"]`))
    .map(el=>({id:el.dataset.fid,el,im:el.querySelector('img,svg[data-figsvg],table')})).filter(x=>x.im);
}

/** 圖寬 100% 有多少 px。「接在文字後面」的圖以整張紙的寬度算，其他由圖那一格的寬度反推。 */
function figBasePx(x){
  const row=x.el.closest('.figl')&&x.el.closest('.pvq');
  return row?figArea(row).w:x.el.getBoundingClientRect().width/parseFloat(x.el.dataset.each);
}

/** 每張圖現在實際的寬度（占版面 %）；預覽上找不到圖時回傳 null。 */
function figShownW(q){
  const L=figShownEls(q);if(!L.length)return null;
  return Object.fromEntries(L.map(x=>[x.id,x.im.getBoundingClientRect().width/figBasePx(x)*100]));
}

/** 開始拖曳時用：每張圖占題目文字寬度的比例。表格不算（字不縮放，照圖寬）。 */
function figShownAt(q){
  const out={};
  figShownEls(q).forEach(x=>{
    const pq=x.el.closest(`[data-pq="${q.id}"]`),row=pq.matches('.figbox')?pq.parentElement.querySelector(`.pvq[data-pq="${q.id}"]`):pq,b=row&&row.querySelector('.b');
    if(!b||x.im.matches('table'))return;
    const box=(x.el.closest('.figbox')||x.el).getBoundingClientRect(),rb=b.getBoundingClientRect(),inFlow=!x.el.closest('.figl');
    const right=Math.max(row.getBoundingClientRect().right,rb.right,inFlow?box.right:0),left=inFlow?Math.min(rb.left,box.left):rb.left;
    out[x.id]=x.im.getBoundingClientRect().width/(right-left);
  });
  return out;
}

/** 照題目排法時，把一張圖設成指定的寬度（占版面 %），排法不變。shown＝目前每張圖的寬度。 */
function figSetW(q,id,w,shown){
  const f=findFig(id);if(!f||!shown||!shown[id])return;
  if(f.kind==='table'){q.figW=Math.round(dgClamp(w,10,FIG_W_MAX));return;}
  const imgs=figsOf(q).filter(x=>x.kind!=='table'&&shown[String(x.id)]);
  const mark=hasFigMark(q)&&figPlan(q).sides.some(Boolean),cap=figGroupW({...q,figW:FIG_W_MAX},figsOf(q).length,mark).each*100;
  const widths=Object.fromEntries(imgs.map(x=>[String(x.id),shown[String(x.id)]]));
  widths[String(id)]=dgClamp(w,FIG_FIT_MIN,cap);
  figFitSave(q,widths);
}
/** 工具列的「−」「＋」：從畫面上的大小乘上倍數。表格從圖寬欄位算。 */
function figScaleBy(q,id,k){
  const shown=figShownW(q),f=findFig(id);if(!shown||!f)return;
  figSetW(q,id,(f.kind==='table'?figWOf(q):shown[id])*k,shown);
}

// ---- 選取框和四個角的控點 ----
const FIG_CORNERS=[['tl','左上角'],['tr','右上角'],['bl','左下角'],['br','右下角']];

/** 在圖的四周放選取框和控點。el＝圖的外框；框貼著圖本身，不是貼著外框。 */
function figFrameOn(el){
  const fr=h('div',{class:'dgframe'},...FIG_CORNERS.map(([c,t])=>h('div',{class:'dgh '+c,title:'拉'+t+'改大小'})));
  el.append(fr);figFrameFit(el);
}
function figFrameFit(el){
  const fr=el.querySelector(':scope>.dgframe');if(!fr)return;
  const im=!el.matches('.dggrp')&&el.querySelector('img,svg[data-figsvg],table')||el;
  const a=el.getBoundingClientRect(),r=im.getBoundingClientRect(),k=a.width/(el.offsetWidth||a.width)||1;
  fr.style.cssText=`left:${(r.left-a.left)/k}px;top:${(r.top-a.top)/k}px;width:${r.width/k}px;height:${r.height/k}px`;
}
/** 拉控點時的方向：往外拉是放大。 */
const figCornerDir=c=>c.includes('l')?-1:1;

/** 照題目排法時拉控點：先只改畫面上的寬度，放開才存檔重排。 */
function figPullStart(q,id){
  const x=figShownEls(q).find(e=>e.id===String(id)),shown=figShownW(q);
  return x&&shown?{...x,shown,base:figBasePx(x),w:shown[id]}:null;
}
function figPullMove(n,dx){
  n.w=dgClamp(n.shown[n.id]+dx/n.base*100,FIG_FIT_MIN,FIG_W_MAX);
  const k=n.el.getBoundingClientRect().width/(n.el.offsetWidth||1)||1;
  if(!n.im.matches('table')){n.im.style.maxWidth='none';n.im.style.width=n.w/100*n.base/k+'px';}
  figFrameFit(n.el);
}

// ---- 取消拖曳 ----
const FIG_STATE_KEYS=['figW','figFit','figAt','figGrp','figPad'];
/** 記下這一題圖的大小和位置，拖到一半取消時用 figStateBack 還原。 */
function figState(q){return JSON.stringify(FIG_STATE_KEYS.filter(k=>k in q).map(k=>[k,q[k]]));}
function figStateBack(q,state){FIG_STATE_KEYS.forEach(k=>delete q[k]);Object.assign(q,Object.fromEntries(JSON.parse(state)));}

// ---- 圖的位置 ----
/** 取消拖過的位置，圖照題目的排法放。 */
function figUnplace(q){delete q.figGrp;delete q.figAt;delete q.figPad;}
/** 題目換成另一批圖（ids）時：原本拖過、縮放過的圖都不在了，就清掉紀錄，新的圖從原排法開始。 */
function figForget(q,ids){
  const kept=figIds(q).some(id=>ids.some(v=>String(v)===String(id)))||ids.some(id=>q.figAt&&q.figAt[String(id)]);
  if(!kept){figFitClear(q);figUnplace(q);}
}
const FIG_POS_CHOICE=[['wrap','文繞圖（靠右）','圖放在右上角，文字繞著圖排'],['right','靠右（不繞）','圖固定在題目右邊，文字不繞'],['bottom','選項旁','圖放在選項旁邊（選項多或長時自動用這個）']];
const FIG_POS_TEXT=[['wrap','文繞圖（靠右）','圖放在右上角，文字繞著圖排'],['right','靠右（不繞）','圖固定在題目右邊，文字不繞'],['left','靠左（不繞）','圖固定在題目左邊'],['last','接在文字後面','圖接在題目最後一行後面（可在預覽左右拖曳微調）']];
const FIG_POS_GROUP=[['wrap','右邊，小題排左邊','圖放在右邊，題幹和小題都排在圖的左邊，最省空間'],['right','只在題幹右邊','圖放在題幹右邊，小題從圖下面開始'],['left','只在題幹左邊','圖放在題幹左邊，小題從圖下面開始'],['last','接在題幹後面','圖接在題幹最後一行後面']];
const figPosModes=q=>q.kind==='group'?FIG_POS_GROUP:q.kind==='single'||q.kind==='multi'?FIG_POS_CHOICE:FIG_POS_TEXT;

/** 現在用的是哪一種位置；拖過、照【插圖】標記排、或多張圖排在題目下方時，都不是，回傳空字串。 */
function figPosNow(q){
  if(figBelow(q))return '';
  if(wrapOn(q))return 'wrap';
  const choice=q.kind==='single'||q.kind==='multi',pos=choice&&(q.figPos==='left'||q.figPos==='last')?'auto':q.figPos;
  return pos==='auto'?(choice&&q.opts.join('').length>70?'bottom':'right'):pos;
}
/** 改用指定的位置，圖的大小不變。題幹裡的【插圖】標記會拿掉，因為標記也在指定位置。 */
function figPosSet(q,m){
  HIST.commit();
  figKeepDragW(q);
  figUnplace(q);
  if(hasFigMark(q))q.stem=q.stem.replace(FIG_MARK_RE,'').replace(/\s+$/,'');
  if(figsOf(q).length>1&&figLay(q)==='below')q.figLay='side';
  q.figWrap=m==='wrap';if(m!=='wrap')q.figPos=m;
  dgSel=null;dgMarkSel();changed();rerender(true);
}
/** 拖過的圖要改回題目排法前，先把拖曳時的寬度換成圖寬。題目文字的寬度約是版面的 96%。 */
function figKeepDragW(q){
  if(!figDrag(q))return;
  const w={};
  figsOf(q).forEach(f=>{const id=String(f.id),g=dgGrpOf(q,id),a=q.figAt[id];if(f.kind!=='table'&&(g||a))w[id]=dgClamp((g?dgMW(q.figGrp[g],id):a.w)*96,FIG_FIT_MIN,FIG_W_MAX);});
  if(Object.keys(w).length)figFitSave(q,w);
}

/** 題組的圖原本排在題幹和小題的右邊：拖一下又放回右上角附近時，維持原本的排法。 */
function figBackToSide(a,host){
  if(a.m==='r')return a.line===0;
  if(a.m!=='f')return false;
  const g=dgGeom(host);
  return a.x+a.w>=0.88&&a.y*g.em<=(a.ar||0.8)*a.w*g.W*0.6;
}


/** 圖寬滑桿：一開始顯示畫面上的實際寬度，拉動就照那個寬度印。 */
function figWidthRow(q){
  const rg=h('input',{type:'range',min:FIG_FIT_MIN,max:FIG_W_MAX,step:1,'aria-label':'圖寬'}),lb=h('span',{class:'lsv'});
  const one=()=>String(figsOf(q)[0].id),single=()=>figsOf(q).length===1&&figsOf(q)[0].kind!=='table';
  const show=()=>{const s=single()&&figShownW(q);rg.value=String(Math.round(s&&s[one()]||figWOf(q)));lb.textContent=rg.value+'%';};
  const set=()=>{const v=parseInt(rg.value,10);if(single())figFitSave(q,{[one()]:v});else q.figW=Math.max(10,v);lb.textContent=v+'%';};
  rg.addEventListener('input',set);
  rg.addEventListener('change',()=>{set();changed();});
  rg.addEventListener('pointerenter',show);rg.addEventListener('focus',show);
  show();
  return h('div',{class:'fpk-w'},h('span',{class:'lsl'},q.kind==='calc'?'圖寬（占方格 %）':'圖寬（占版面 %）'),rg,lb);
}
