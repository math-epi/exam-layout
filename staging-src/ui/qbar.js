/* ============================================================
 * 介面｜每題工具列
 * ------------------------------------------------------------
 * 題目欄正下方的一排按鈕：圖、行距、題後空白，加上「更多排版」（題前空白、分隔線、換頁）。
 * 只改這一題（q）原本就有的欄位（figWrap、figPos、figW、ls、gapA、gapB、rule、keep、withNext），預覽、PDF、Word 的排法不變。
 * 選項排列在題目卡的「選項數」下面（colsPicker）；多張圖的排列、表格、圖庫在「附圖／表格」（figPicker）。
 * ============================================================ */

// 每一題打開的是哪一塊：題目 id → 'fig'（圖）或 'more'（更多排版）；沒有就是都收起
const QBAR_OPEN=new Map();

// 「更多排版」按鈕上的摘要：收起來時也看得到這題改過什麼（行距、題後空白已經在工具列上，不重複寫）
function qbarSummary(q){
  const a=[],gb=gapOf(q,'gapB');
  if(gapOK(q)&&gb)a.push('題前 '+(gb>0?'+':'')+gb+' pt');
  if(gapOK(q)&&(q.rule==='solid'||q.rule==='dashed'))a.push('分隔線');
  if(q.keep==='yes')a.push('不拆頁');else if(q.keep==='no')a.push('可拆頁');
  if(q.withNext)a.push('同頁下題');
  return a;
}

/** 題目卡用：回傳 {tools: 放進題目欄下方那一排的按鈕, panel: 接在下面的面板}。 */
function questionBar(q){
  const panel=h('div',{class:'lyq-panel',hidden:true});
  const mk=key=>h('button',{type:'button',class:'btn small lyq-btn qbar-b','data-qbar':key,onclick:()=>{QBAR_OPEN.get(q.id)===key?QBAR_OPEN.delete(q.id):QBAR_OPEN.set(q.id,key);draw();}});
  const bFig=mk('fig'),bMore=mk('more');
  const paint=()=>{
    const open=QBAR_OPEN.get(q.id),n=figIds(q).length,more=qbarSummary(q),arrow=k=>open===k?' ▲':' ▼';
    bFig.textContent='圖'+(n?'（'+n+'）':'')+arrow('fig');bFig.title=n?'調整這題的圖：位置和大小':'在這題加一張圖';
    bMore.textContent='更多排版'+arrow('more')+(more.length?'　'+more.join('・'):'');bMore.title='題前空白、分隔線、換頁';
    bFig.classList.toggle('set',n>0);bMore.classList.toggle('set',more.length>0);
    [bFig,bMore].forEach(b=>b.setAttribute('aria-expanded',String(open===b.dataset.qbar)));
  };
  const draw=()=>{
    const open=QBAR_OPEN.get(q.id);
    panel.replaceChildren(...(open==='fig'?qbarFigRows(q):open==='more'?qbarMoreRows(q):[]));
    panel.hidden=!open;paint();
  };
  // 面板裡任何一項改動後，更新按鈕上的摘要
  ['click','change'].forEach(t=>panel.addEventListener(t,()=>setTimeout(paint,0)));
  draw();
  if(q.kind==='group')return {tools:[bFig],panel}; // 題幹敘述只需要調圖
  return {tools:[bFig,lsControl(q,'行距'),gapOK(q)?gapLineControl(q):null,bMore].filter(Boolean),panel};
}

const qbarRow=(t,...k)=>h('div',{class:'lyq-row'},h('span',{class:'lyq-t'},t),h('span',{class:'lyq-c'},...k));

// 「圖」：有圖時先給位置和大小，再給加圖的地方
function qbarFigRows(q){
  const rows=[];
  if(figIds(q).length)rows.push(qbarRow('位置大小',figPosPicker(q)));
  if(MATHFIG_URL)rows.push(qbarRow('數學圖形',mfNewBtn((id,cm)=>{addFigId(q,id);mfFitWidth(q,cm);QBAR_OPEN.set(q.id,'fig');}),...figsOf(q).map(mfAgainBtn)));
  rows.push(qbarRow(figIds(q).length?'再加一張':'加一張圖',imgUploader(q)));
  rows.push(h('div',{class:'lyq-row'},h('button',{type:'button',class:'btn small',onclick:e=>openFigSection(e.currentTarget)},'圖庫、表格、手繪圖轉向量圖…')));
  return rows;
}
// 帶到同一張題目卡的「附圖／表格」並打開
function openFigSection(from){
  const card=from.closest('[data-qid]'),det=card&&card.querySelector('details.qfigsec');if(!det)return;
  det.open=true;det.scrollIntoView({block:'center',behavior:'smooth'});
}

// 「更多排版」：題前空白、題後空白細調、分隔線、換頁
function qbarMoreRows(q){
  const rows=[];
  if(gapOK(q))rows.push(qbarRow('前後空白',gapControl(q,'gapB','題前','這一題上面多留（或縮小）的空白，單位 pt。'),gapControl(q,'gapA','題後細調','這一題下面多留（或縮小）的空白，單位 pt。'),gapQuick(q),ruleSelect(q)));
  rows.push(qbarRow('換頁',pgControl(q)));
  return rows;
}

// 一行文字的高度（pt），題後空白用「行」顯示時的單位；和「題後快速設定」的 1 行相同
const gapLinePt=()=>bodyPt()*1.8;
// 題後空白（pt）換成好懂的字：剛好是半行的倍數就寫幾行，其他寫 pt
function gapLineText(pt){
  if(!pt)return '預設';
  const n=Math.round(pt/gapLinePt()*2)/2;
  return (pt>0?'+':'')+(n&&Math.abs(n*gapLinePt()-pt)<=0.5?n+' 行':pt+' pt');
}
// 往上（d=1）或往下（d=-1）跳到下一個半行，範圍和 gapOf 相同（-30～200 pt）
function gapLineNext(pt,d){
  const half=gapLinePt()/2,k=pt/half,r=Math.round(k),at=Math.abs(r*half-pt)<=0.5?r:d>0?Math.floor(k):Math.ceil(k);
  return Math.max(-30,Math.min(200,Math.round((at+d)*half)));
}
// 工具列上的「題後空白」：每按一下半行
function gapLineControl(q){
  const v=h('span',{class:'lsv'}),w=h('span',{class:'lsctl gapctl','data-gapq':q.id,title:'這一題後面多留的空白，每按一下半行。也可以在右邊預覽拖題目下方的藍線。'});
  const set=n=>{if(n)q.gapA=String(n);else delete q.gapA;gapSync(q);changed();};
  const mk=(t,tip,fn,cls)=>h('button',{type:'button',class:'btn small '+(cls||''),title:tip,'aria-label':tip,onmousedown:e=>e.preventDefault(),onclick:fn},t);
  w._paint=()=>{const g=gapOf(q,'gapA');v.textContent=gapLineText(g);w.classList.toggle('set',!!g);};
  w.append(h('span',{class:'lsl'},'題後空白'),mk('−','題後空白減少半行',()=>set(gapLineNext(gapOf(q,'gapA'),-1))),v,mk('＋','題後空白增加半行',()=>set(gapLineNext(gapOf(q,'gapA'),1))),mk('↺','恢復成照全卷間距',()=>set(0),'lsr'));
  w._paint();return w;
}
// 同一題的空白按鈕可能有好幾組，改了一組就全部更新
function gapSync(q){document.querySelectorAll('.gapctl[data-gapq="'+q.id+'"]').forEach(w=>w._paint());}

/** 題目欄直接貼截圖：剪貼簿只有圖片時，把圖加到這一題並打開「圖」；有文字時照原本的方式貼文字。 */
function pasteFigInto(box,q){
  box.addEventListener('paste',e=>{
    const d=e.clipboardData,imgs=d?[...d.files].filter(f=>f.type.startsWith('image/')):[];
    if(!imgs.length||d.getData('text/plain').trim())return;
    e.preventDefault();e.stopPropagation();
    addPastedFigs(q,imgs);
  },true);
}
async function addPastedFigs(q,imgs){
  const before=figIds(q),ids=await addImages(imgs);
  if(!ids.length){toast('這張圖片無法使用，請換一張。');return;}
  setFigIds(q,[...before,...ids]);QBAR_OPEN.set(q.id,'fig');changed();rerender(true);
  toast('已把圖加到這一題。',()=>{setFigIds(q,figIds(q).filter(id=>!ids.includes(id)));S.figs=S.figs.filter(f=>!ids.includes(f.id));changed();rerender(true);});
}
