/* ============================================================
 * 輸出｜瀏覽器列印：比一頁還長的詳解，拆成幾段接到下一頁
 * ------------------------------------------------------------
 * 分頁時一題（計算證明題是一列方格）是一整塊，比一頁還高的部分會被紙張蓋掉。
 * 這裡把這種題目切成幾段：每一段是同一份內容，只露出其中一截（外層固定高度、內層往上移），
 * 所以內容不會少。切的位置選在行與行之間，不切到字、算式和圖。
 *   splitCells(k)       量出每一格的內容、總高和不能切的範圍
 *   splitCutAt(c,avail) 這一格下一刀切在哪裡
 *   splitPiece(...)     做出一段
 * 只處理有詳解的題目；一頁放得下的照舊。
 * ============================================================ */

const SPLIT_MIN_ROOM=180;   // 這一頁剩不到這麼高（px）就先換頁
const SPLIT_GAP=2;         // 切的位置離下一行至少這麼遠（px），除非兩行緊貼著
const hasLongSol=k=>!!(k.querySelector&&k.querySelector('.psol'));

/** 不能切過去的範圍（相對於內容頂端）：每一行文字、每個算式、圖和表格。比一頁還高的多行算式改用它的每一列。 */
function splitSolids(box,top,full){
  // 第三項是算式、圖和表格的元素，文字沒有
  const out=[],add=(r,e)=>{if(r.height>1&&r.width>0)out.push([r.top-top,r.bottom-top,e]);};
  const math=e=>{
    const r=e.getBoundingClientRect(),rows=r.height>full?[...e.querySelectorAll('[data-mml-node="mtr"]')]:[];
    if(rows.length)rows.forEach(x=>add(x.getBoundingClientRect(),x));else add(r,e.matches('mjx-container')?null:e);
  };
  const walk=n=>{
    if(n.nodeType===3){if(n.textContent.trim()){const g=document.createRange();g.selectNodeContents(n);[...g.getClientRects()].forEach(x=>add(x));}return;}
    if(n.nodeType!==1)return;
    if(n.matches('mjx-container'))return [n,...n.querySelectorAll('svg')].forEach(math);   // 會換行的算式分成好幾個 svg，外框量不到分數的高度
    if(n.matches('img,svg,table,canvas'))return add(n.getBoundingClientRect(),n);
    n.childNodes.forEach(walk);
  };
  walk(box);return out;
}

/** 詳解至少要印到哪裡才算有印到內容：「詳解：」和出處那幾行，再加一行內容。沒有詳解回傳 0。 */
function splitSolMin(sol,top,full){
  if(!sol)return 0;
  const lb=sol.querySelector('.pslb'),meta=sol.querySelector('.psmeta'),next=lb.nextSibling;
  const bottom=(meta||lb).getBoundingClientRect().bottom-top;
  // 內容接在「詳解：」同一行：印到這一行就好；有出處，或一開頭就是條列時，內容從下面一行開始
  if(!meta&&!(next&&next.nodeType===1&&next.classList.contains('sli')))return bottom;
  const below=splitSolids(sol,top,full).filter(([a,b])=>(a+b)/2>bottom).map(x=>x[1]);
  return below.length?Math.min(...below):bottom;
}

/** 一塊題目 → 各格的資料。計算證明題一列有一或兩格；其他題型整題算一格。 */
function splitCells(k,full){
  const calc=k.classList.contains('pv-calc');
  return (calc?[...k.children]:[k]).map(box=>{
    const cs=getComputedStyle(box),r=box.getBoundingClientRect(),px=p=>parseFloat(cs[p])||0;
    const top=calc?r.top+px('borderTopWidth')+px('paddingTop'):r.top;
    const chrome=calc?px('borderTopWidth')+px('paddingTop')+px('borderBottomWidth')+px('paddingBottom'):0;
    const kids=[...box.children].filter(x=>!x.classList.contains('qgrip')),sol=box.querySelector('.psol');
    const bottom=calc&&kids.length?Math.max(...kids.map(x=>x.getBoundingClientRect().bottom)):r.bottom;
    const line=parseFloat(getComputedStyle(sol||box).lineHeight)||24;
    const solids=splitSolids(box,top,full),solMin=splitSolMin(sol,top,full);
    if(solMin)solids.push([sol.querySelector('.pslb').getBoundingClientRect().top-top,solMin]);   // 「詳解：」、出處和第一行內容不分開
    return {box,calc,kids,chrome,line,h:bottom-top,off:0,solMin,solids};
  });
}

/** 從 c.off 開始，最多 avail 高：切在最下面、沒有碰到任何一行的位置。找不到就直接切在 avail（內容接在下一頁，不會少）。 */
function splitCutAt(c,avail){
  const max=c.off+avail;
  if(c.h<=max+.5)return c.h;
  let y=max;
  for(;;){
    const hit=c.solids.filter(([a,b])=>a<y-.05&&b>y+.5);
    if(!hit.length)break;
    y=Math.min(...hit.map(x=>x[0]));
  }
  if(y<=c.off+SPLIT_GAP+1)return max;   // 上一刀讓出來的那一點不算有進度
  // 不貼著下一行切：往上讓一點，下一行的上緣才不會印在這一頁
  return Math.min(y,Math.max(y-SPLIT_GAP,...c.solids.map(x=>x[1]).filter(b=>b<=y+.5)));
}

/** 上下兩行的分數會緊貼著，照高度切還是會露出一點邊：做這一段時，先把不屬於這一段的算式和圖藏起來。 */
function splitHideRest(c,to,make){
  const rest=c.solids.filter(([a,b,e])=>e&&(a>=to-1&&a+b>=2*to||b<=c.off+1&&a+b<2*c.off)).map(x=>[x[2],x[2].style.visibility]);
  rest.forEach(([e])=>{e.style.visibility='hidden';});
  try{return make();}finally{rest.forEach(([e,v])=>{e.style.visibility=v;});}
}

/** 一格的一段；這一格已經印完就留空白。 */
function splitCellPiece(c,to,cont){
  if(c.off>=c.h)return h('div',{});
  return splitHideRest(c,to,()=>splitWindow(c,to,cont));
}
function splitWindow(c,to,cont){
  const win=h('div',{style:`flex:none;overflow:hidden;height:${to-c.off}px`});
  if(!c.calc){
    const q=c.box.cloneNode(true);q.style.marginTop=-c.off+'px';q.style.marginBottom='0';
    win.style.display='flow-root';win.append(q);return win;
  }
  win.append(h('div',{style:`display:flex;flex-direction:column;margin-top:${-c.off}px`},...c.kids.map(x=>x.cloneNode(true))));
  const box=c.box.cloneNode(false),n=c.box.querySelector('.ct>.n');
  if(cont)box.append(h('div',{class:'ct',style:`flex:none;height:${c.line}px`},h('span',{class:'n'},n?n.textContent:''),'（續）'));
  box.append(win);return box;
}

/**
 * 把太長的一塊 k 從目前的位置開始印，一頁一頁接下去。
 * page：{col() 目前的欄、advance() 換到下一欄或下一頁}
 */
function splitPlace(k,page){
  const cells=splitCells(k,page.col().clientHeight);k.remove();
  const calc=k.classList.contains('pv-calc'),mb=getComputedStyle(cells[0].box).marginBottom;
  const room=()=>{const p=h('div',{});page.col().append(p);const v=page.col().getBoundingClientRect().bottom-p.getBoundingClientRect().top;p.remove();return v;};
  let cont=false;
  for(let guard=0;guard<200&&cells.some(c=>c.off<c.h);guard++){
    const col=page.col(),empty=!col.childNodes.length,r=room()-2;
    const cut=cells.map(c=>c.off<c.h?splitCutAt(c,Math.max(20,r-c.chrome-(cont&&calc?c.line:0))):c.off);
    // 這一頁剩太少，或印不到詳解的第一行內容：先換頁；大題標題跟著走
    if(!empty&&!cont&&(r<SPLIT_MIN_ROOM||cells.some((c,i)=>c.solMin&&cut[i]<c.h&&cut[i]<c.solMin-1))){
      const last=col.lastElementChild,carry=last&&last.classList.contains('pv-sec')&&col.childNodes.length>1?last:null;
      if(carry||!last.classList.contains('pv-sec')){
        if(carry)carry.remove();
        page.advance();if(carry)page.col().append(carry);
        if(!carry)continue;
        cont=null;continue;   // 標題後面不再換一次頁
      }
    }
    const pieces=cells.map((c,i)=>splitCellPiece(c,cut[i],!!cont));
    const row=calc?h('div',{class:k.className},...pieces):pieces[0];
    col.append(row);
    cells.forEach((c,i)=>{c.off=c.solids.some(x=>x[1]>cut[i]+1)?cut[i]:c.h;});   // 剩下的只有作答留白時，不再接到下一頁
    cont=true;
    if(cells.some(c=>c.off<c.h))page.advance();
    else if(!calc)row.style.marginBottom=mb;
  }
}
