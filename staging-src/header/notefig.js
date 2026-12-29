/* ============================================================
 * 版頭｜試卷提醒、卷尾提醒裡的圖和表格
 * ------------------------------------------------------------
 * 圖和表格放在圖庫（S.figs），提醒的每一段只記編號：
 *   b.figs   圖庫編號的陣列；沒有就沒有這個欄位，輸出和以前完全相同。
 *   b.figW   圖寬（占整行 %）。同一段的圖共用；表格不看它，照內容的寬度。
 * 三種輸出（預覽、PDF、Word）的排法相同：印在這一段文字下面，跟著這一段靠左／置中／靠右；
 * 連續的圖排成一列，表格自己一列。有外框時，框和整行一樣寬。
 * 拖動過的段落多一個 b.figAt，改成每張圖記自己的位置（header/notemove.js）。
 * 版型檔不帶圖庫，所以存版型時把 figs 拿掉（noteBare）。
 * ============================================================ */

const NOTEFIG_W=30,NOTEFIG_MIN=5,NOTEFIG_MAX=6,NOTEFIG_GAP=2;

/** 讀檔時過濾：只留 figs、figW，沒有圖就不留欄位。 */
function noteFigClean(x){
  const ids=(Array.isArray(x.figs)?x.figs:[]).map(Number).filter(v=>Number.isInteger(v)&&v>0).slice(0,NOTEFIG_MAX);
  if(!ids.length)return {};
  const w=Number(x.figW),at=noteAtClean(x.figAt,ids);
  return {figs:ids,...(w>0?{figW:Math.max(NOTEFIG_MIN,Math.min(100,w))}:{}),...(at?{figAt:at}:{})};
}
/** 存進版型用的提醒：不帶圖，只有圖的段落整段不存。 */
function noteBare(list){
  return cleanBlocks(list).filter(b=>b.t.trim()||!b.figs).map(({figs,figW,figAt,...b})=>b);
}
function noteFigsOf(b){return (b.figs||[]).map(findFig).filter(Boolean);}
function noteHas(b){return !!(b.t.trim()||noteFigsOf(b).length);}
function noteFigsSet(b,ids){
  if(!ids.length){delete b.figs;delete b.figW;delete b.figAt;return;}
  b.figs=ids;
  if(b.figAt)Object.keys(b.figAt).forEach(id=>{if(!ids.some(v=>String(v)===id))delete b.figAt[id];});
}
/** 兩種提醒的每一段。 */
function eachNote(fn){['top','end'].forEach(k=>(S.cfg[k]||[]).forEach(b=>fn(b,k)));}
function eachNoteFig(fn){eachNote((b,k)=>(b.figs||[]).forEach(id=>fn(id,k)));}
/** 圖庫刪掉一張圖時，提醒裡也拿掉。 */
function noteFigForget(id){eachNote(b=>{if(b.figs)noteFigsSet(b,b.figs.filter(v=>String(v)!==String(id)));});}

/** 分列：連續的圖一列，表格自己一列。 */
function noteFigRows(b){
  const rows=[];
  noteFigsOf(b).forEach(f=>{
    const last=rows[rows.length-1];
    if(f.kind!=='table'&&last&&last[0].kind!=='table')last.push(f);else rows.push([f]);
  });
  return rows;
}
/** 一列 n 張圖時，每張的寬度（占整行 %）。 */
function noteFigEach(b,n){return Math.min(b.figW||NOTEFIG_W,Math.floor((100-NOTEFIG_GAP*(n-1))/n*10)/10);}

// ---- 預覽 ----
/** 一段的圖和表格；沒有就回傳 null。字級固定照題目內文，不跟著這一段的字級。 */
function noteFigsEl(b){
  const rows=noteFigRows(b);if(!rows.length)return null;
  const pos={l:'flex-start',c:'center',r:'flex-end'}[b.align]||'flex-start';
  return h('div',{class:'pvn-figs'},rows.map(row=>h('div',{class:'pvn-figrow',style:`justify-content:${pos}`},row.map(f=>{
    const it=figEl(f,100),w=noteFigEach(b,row.length),tbl=f.kind==='table';
    it.className='figit';it.dataset.nf=String(f.id);
    it.setAttribute('style',tbl?'max-width:100%;min-width:0':`flex:none;width:${w}%;min-width:0`);
    if(!tbl){it.dataset.w=String(w);figFitEl(it,1,w/100);}
    return it;
  }))));
}
/** 把圖和表格接在文字下面；有外框時文字和圖一起框。沒有圖就原樣傳回。 */
function noteWithFigs(b,textEl){
  const free=noteFree(b),figs=free?noteFreeEl(b):noteFigsEl(b);if(!figs)return textEl?[textEl]:[];
  if(free&&textEl)noteTextGap(b,textEl);
  const base=h('div',{class:'pvn-base'+(free?' free':'')},textEl,figs);
  if(!b.box)return [base];
  if(textEl)textEl.classList.remove('boxed');
  return [h('div',{class:'pvn-box'},base)];
}

// ---- PDF ----
/** 一張圖或一個表格；w＝圖寬（占整行的比例），表格照內容寬度，超過整行才縮小。 */
function noteFigTexOne(f,w){
  if(f.kind==='table')return '\\setbox0=\\hbox{'+tableTex(f)+'}\\ifdim\\wd0>\\linewidth\\resizebox{\\linewidth}{!}{\\box0}\\else\\box0\\fi';
  return '\\begin{minipage}[b]{'+w+'\\linewidth}\\centering '+figFitTex(f,1)+'\\end{minipage}';
}
function noteFigsTex(b){
  return noteFigRows(b).map(row=>'{\\examtext\\mdseries '+row.map(f=>noteFigTexOne(f,Math.round(noteFigEach(b,row.length)*10)/1000)).join('\\hskip'+NOTEFIG_GAP/100+'\\linewidth\\relax ')+'}').join('\\par\\vspace{4pt}\\noindent ');
}

/** 有圖的一段：文字（可以沒有）、圖和表格。dec、al、ls 是 noteTex 算好的字級、對齊、各行文字。 */
function noteFigBlockTex(b,dec,al,ls,figs){
  if(noteFree(b))return noteFreeTex(b,dec,al,ls);
  const body=(b.t.trim()?ls.join('\\par ')+'\\par\\vspace{4pt}\\noindent ':'')+figs;
  if(!b.box)return `  ${b.t.trim()?'':'\\vspace{4pt}'}\\ExamNotePlain{${dec}}{${al}}{${body}}`;
  return `  \\ExamNoteBoxed{${dec}}{${b.align}}{${al}}{\\ExamNoteMeasure{\\hskip\\linewidth}}{${body}}`;
}

// ---- 在預覽上編輯 ----
/** 改一段的圖：可以「上一步」，改完重畫提醒並選到那一段。 */
function noteFigEdit(k,i,fn,sel){
  const a=document.activeElement;if(a&&a.blur)a.blur();
  HIST.commit();fn(S.cfg[k][i]);
  changed();buildFigLib();buildSettings();hdeStale=true;
  hdSel={k:'note',list:k,i,...(sel?{fig:String(sel)}:{})};
  redrawNotes(k);
}
function noteFigAdd(k,i,ids){
  if(!ids.length)return;
  const now=S.cfg[k][i].figs||[],room=NOTEFIG_MAX-now.length;
  if(room<ids.length)toast(`一段最多放 ${NOTEFIG_MAX} 張圖或表格；要再放，請按「段落 ＋」新增一段。`);
  if(room>0){const y=noteBottom(k,i);noteFigEdit(k,i,b=>{noteFigsSet(b,[...now,...ids.slice(0,room)]);noteAtAdd(b,ids.slice(0,room),y);},ids[0]);};
}
async function noteFigUpload(k,i,files){
  const imgs=[...files].filter(f=>f.type&&f.type.startsWith('image/')),b=S.cfg[k][i];if(!imgs.length)return;
  HIST.commit();
  const ids=await addImages(imgs),at=(S.cfg[k]||[]).indexOf(b);   // 讀圖要一點時間，這段可能已經搬走或刪掉
  if(!ids.length){toast('這張圖片無法使用，請換一張 PNG 或 JPG。');return;}
  if(at>=0)noteFigAdd(k,at,ids);
}
function noteFigPickFile(k,i){
  const fin=h('input',{type:'file',accept:'image/png,image/jpeg,image/*',multiple:true,hidden:true});
  fin.addEventListener('change',()=>{noteFigUpload(k,i,fin.files);fin.remove();});
  document.body.append(fin);fin.click();
}
/** 提醒文字裡貼截圖：剪貼簿只有圖片時，放進這一段；有文字就照原本的方式貼文字。 */
function noteFigPaste(el,k,i){
  el.addEventListener('paste',e=>{
    const d=e.clipboardData,imgs=d?[...d.files].filter(f=>f.type.startsWith('image/')):[];
    if(!imgs.length||d.getData('text/plain').trim())return;
    e.preventDefault();e.stopImmediatePropagation();noteFigUpload(k,i,imgs);
  },true);
}

/** 表格內容的視窗；邊打邊更新後面的預覽。 */
function noteTableDlg(k,id){
  const f=findFig(id);if(!f)return;
  HIST.commit();
  const close=()=>{ov.remove();document.removeEventListener('keydown',esc,true);HIST.commit();changed();buildFigLib();redrawNotes(k);mjQ=mjQ.then(()=>noteTableW(k,id));};
  const esc=e=>{if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopPropagation();close();}};
  const ov=h('div',{class:'notetbl-ov',onclick:e=>{if(e.target===ov)close();}},
    h('div',{class:'ocr-box',role:'dialog','aria-modal':'true','aria-label':'表格內容'},
      h('b',{},'表格內容'),tableEditor(f,()=>{save();redrawNotes(k);}),
      h('div',{class:'addrow',style:'justify-content:flex-end'},h('button',{type:'button',class:'btn primary',onclick:close},'完成'))));
  document.body.append(ov);document.addEventListener('keydown',esc,true);
  const first=ov.querySelector('input[type=text]');if(first)first.focus();
}

/** 浮動工具列的「圖和表格」那一列。 */
function noteFigBar(k,i){
  const b=S.cfg[k][i],figs=noteFigsOf(b),full=(b.figs||[]).length>=NOTEFIG_MAX;
  const others=S.figs.filter(f=>!(b.figs||[]).some(v=>String(v)===String(f.id)));
  const rows=[h('div',{class:'hdf-r'},hdfG('圖和表格',
    hdfBtn('＋ 圖片','從電腦選 PNG 或 JPG，放在這一段文字下面。也可以點進文字後直接貼上截圖',()=>noteFigPickFile(k,i),false,full),
    hdfBtn('＋ 表格','在這一段文字下面放一個表格',()=>{HIST.commit();const f=newTable();noteFigAdd(k,i,[f.id]);noteTableDlg(k,f.id);},false,full),
    others.length&&!full?hdfSel([['','從圖庫選…'],...others.map(f=>[String(f.id),'圖 '+f.id+'｜'+(f.name||'')])],'',v=>{if(v)noteFigAdd(k,i,[Number(v)]);},'從圖庫選圖或表格'):null))];
  if(!figs.length)return rows;
  const chips=figs.map(f=>h('span',{class:'hdf-chip'},h('span',{class:'nm',title:f.name||''},f.name||'圖 '+f.id),
    f.kind==='table'?hdfBtn('改內容','修改表格的列、欄、文字和框線',()=>noteTableDlg(k,f.id)):null,
    hdfBtn('×','從提醒拿掉（圖庫裡還留著）',()=>noteFigEdit(k,i,x=>noteFigsSet(x,x.figs.filter(v=>String(v)!==String(f.id)))))));
  const pics=noteFigRows(b).filter(r=>r[0].kind!=='table');
  let width=null;
  if(noteFree(b))width=noteFreeBar(k,i);
  else if(pics.length){
    const max=Math.max(...pics.map(r=>noteFigEach({figW:100},r.length))),now=Math.round(Math.min(b.figW||NOTEFIG_W,max));
    const rg=h('input',{type:'range',min:NOTEFIG_MIN,max:Math.floor(max),step:1,value:now,'aria-label':'圖寬'}),v=h('span',{class:'hdf-v'},now+'%');
    rg.addEventListener('input',()=>{v.textContent=rg.value+'%';noteFigShowW(k,i,+rg.value);});
    rg.addEventListener('change',()=>noteFigEdit(k,i,x=>{x.figW=+rg.value;}));
    width=hdfG('圖寬（每張，占整行）',rg,v);
  }
  rows.push(h('div',{class:'hdf-r'},...chips,width));
  if(!noteFree(b))rows.push(h('div',{class:'hdf-r'},h('span',{class:'hdf-n'},'按住圖或表格，可以拖到想要的位置。')));
  return rows;
}

// ---- 選圖、拉控點 ----
const noteFigIn=(k,i)=>[...document.querySelectorAll(`#outMain .paper .pv-notice[data-pn="${k}"] .pvn[data-ni="${i}"] .figit`)];
/** 拖曳途中只改畫面上的寬度。 */
function noteFigShowW(k,i,w){
  noteFigIn(k,i).filter(it=>it.dataset.w).forEach(it=>{
    const n=it.parentElement.children.length,im=it.querySelector('img,svg[data-figsvg]');
    it.style.width=noteFigEach({figW:w},n)+'%';if(im){im.style.width='100%';im.style.maxWidth='100%';}
    figFrameFit(it);
  });
}
/** 選到圖時放選取框；表格沒有控點，因為寬度照內容。 */
function noteFigMark(){
  document.querySelectorAll('#outMain .pvn-figs .dgframe').forEach(e=>e.remove());
  if(!hdSel||hdSel.k!=='note'||!hdSel.fig)return;
  const it=noteFigIn(hdSel.list,hdSel.i).find(e=>e.dataset.nf===hdSel.fig);if(!it)return;
  figFrameOn(it);it.querySelector(':scope>.dgframe').classList.add('ntf');
  if(!it.dataset.w)it.querySelectorAll('.dgh').forEach(e=>e.remove());
}
function noteFigPull(e){
  const dot=e.target.closest&&e.target.closest('.pvn-figs .dgh');if(!dot||e.button)return;
  e.preventDefault();e.stopPropagation();
  if(noteFree(S.cfg[hdSel.list][hdSel.i])){noteFreePull(e,dot);return;}
  const {list:k,i}=hdSel,b=S.cfg[k][i],it=dot.closest('.figit'),row=it.parentElement,x0=e.clientX,w0=noteFigEach(b,row.children.length);
  const dir=figCornerDir(['tl','tr','bl','br'].find(c=>dot.classList.contains(c)))*(b.align==='c'?2:1);   // 置中時兩邊一起動，控點才跟得上滑鼠
  const W=row.getBoundingClientRect().width,n=row.children.length,max=noteFigEach({figW:100},n);let w=w0;
  const id=it.dataset.nf,on=f=>[['pointermove',mv],['pointerup',end],['pointercancel',end]].forEach(([t,g])=>window[f](t,g,true));   // 聽整個視窗：拖到一半預覽重畫、控點換新也不會斷
  const mv=ev=>{w=Math.round(Math.max(NOTEFIG_MIN,Math.min(max,w0+dir*(ev.clientX-x0)/W*100)));noteFigShowW(k,i,w);};
  const end=ev=>{
    on('removeEventListener');
    if(ev.type==='pointerup'&&w!==w0)noteFigEdit(k,i,x=>{x.figW=w;},id);else redrawNotes(k);
  };
  on('addEventListener');
}
function initNoteFigs(main){
  main.addEventListener('pointerdown',noteFigPull);
  initNoteMove(main);
  main.addEventListener('click',e=>{
    const it=outTab==='preview'&&e.target.closest?e.target.closest('.pvn-figs .figit'):null;if(!it||e.target.closest('.dgh'))return;
    const k=it.closest('[data-pn]').dataset.pn,i=+it.closest('.pvn').dataset.ni,a=document.activeElement;
    if(a&&a.classList&&a.classList.contains('hde'))a.blur();
    if(!it.dataset.w&&hdSel&&hdSel.fig===it.dataset.nf){noteTableDlg(k,it.dataset.nf);return;}   // 表格：再點一下就改內容
    hdfPick({k:'note',list:k,i,fig:it.dataset.nf});
  });
}
