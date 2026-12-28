/* ============================================================
 * 介面｜把題目複製到另一份考卷
 * ------------------------------------------------------------
 * 複製：勾選的題目連同用到的圖、表格，存進這個瀏覽器的 IndexedDB（所有分頁共用，只留最近一次）。
 *   同時放進系統剪貼簿（QC_MARK 開頭的文字），不同 Chrome 使用者、無痕視窗、不同瀏覽器用 Ctrl／⌘+V 貼上。
 * 貼上：放進同題型的最後一個大題，沒有就新增；題目和圖都換成這份考卷的新編號。
 * 剪貼內容（clip）：{v:1, t:時間, from:考卷名稱, letter:選項是不是用 (A)(B), units:[{type, name, pts, qs:[…]}], figs:[…]}
 *   units 的一項是一起搬的題目：混合題的題幹敘述和它後面的小題算一項，其他題目一題一項。
 * ============================================================ */

const QC_DB=STAGING?'exam-clip-staging':'exam-clip';
let qcMem=null;   // 瀏覽器不讓網頁存資料時，至少同一個分頁還能用

/** 對剪貼資料庫做一件事；fn 收到資料表，回傳要等的請求。 */
function qcStore(mode,fn){
  return new Promise((ok,no)=>{
    const t=setTimeout(()=>no(new Error('timeout')),4000),fail=e=>{clearTimeout(t);no(e);},rq=indexedDB.open(QC_DB,1);
    rq.onupgradeneeded=()=>rq.result.createObjectStore('clip');
    rq.onerror=()=>fail(rq.error);
    rq.onsuccess=()=>{
      const db=rq.result,tx=db.transaction('clip',mode),out=fn(tx.objectStore('clip'));
      tx.oncomplete=()=>{clearTimeout(t);db.close();ok(out.result);};
      tx.onerror=tx.onabort=()=>{db.close();fail(tx.error);};
    };
  });
}
/** 存起來；回傳別的分頁拿不拿得到。 */
async function qcPut(clip){
  qcMem=clip;
  try{await qcStore('readwrite',st=>st.put(clip,'last'));return true;}catch(e){return false;}
}
async function qcGet(){
  let c=null;try{c=await qcStore('readonly',st=>st.get('last'));}catch(e){}
  if(qcMem&&!(c&&c.t>=qcMem.t))c=qcMem;
  return c&&c.v===1?c:null;
}

// ---- 系統剪貼簿 ----
const QC_MARK='【考卷排版工作台的題目】請到另一份考卷的網頁按 Ctrl+V（Mac 按 ⌘V）貼上。';
async function qcToSystem(clip){try{await navigator.clipboard.writeText(QC_MARK+'\n'+JSON.stringify(clip));return true;}catch(e){return false;}}
/** 剪貼簿的文字 → 剪貼內容；不是題目回傳 null，內容不完整回傳 false。 */
function qcFromText(text){
  const t=String(text||'').trimStart();if(!t.startsWith(QC_MARK))return null;
  try{
    const c=JSON.parse(t.slice(QC_MARK.length)),kinds=Object.keys(KIND_NAME);
    const ok=c.v===1&&Array.isArray(c.figs)&&Array.isArray(c.units)&&c.units.length>0&&c.units.every(u=>TYPE_INFO[u.type]&&Array.isArray(u.qs)&&u.qs.length>0&&u.qs.every(q=>isObj(q)&&kinds.includes(q.kind)));
    return ok?c:false;
  }catch(e){return false;}
}
// 不管游標在哪裡：剪貼簿是題目就攔下來，不讓整段資料貼進題目欄。視窗開著就直接貼上，沒開就先打開視窗
document.addEventListener('paste',e=>{
  const clip=qcFromText(e.clipboardData&&e.clipboardData.getData('text/plain'));if(clip===null)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!clip){toast('剪貼簿裡的題目不完整，請回到原本的考卷再複製一次。');return;}
  const dlg=document.getElementById('qcDlg');
  if(dlg){dlg.dispatchEvent(new CustomEvent('qc-paste',{detail:clip}));return;}
  if([...document.querySelectorAll('[aria-modal="true"]')].some(x=>x.getClientRects().length))return;
  openQcDlg(clip);
},true);

const qcCount=units=>units.reduce((n,u)=>n+u.qs.filter(q=>q.kind!=='group').length,0);

// ---- 複製 ----
/** 一個大題 → 一起搬的題目，一組一個陣列。混合題從題幹敘述開始，到下一段題幹敘述之前是一組。 */
function qcGroups(s){
  const out=[];
  s.qs.forEach(q=>{const g=out[out.length-1];if(q.kind!=='group'&&g&&g[0].kind==='group')g.push(q);else out.push([q]);});
  return out;
}
/** 這一題用到的所有圖號，包含改題型時記住的舊選項圖。 */
function qcFigIds(q){
  const ids=[];eachFigRef(q,id=>ids.push(String(id)));
  Object.values(q.alts||{}).forEach(a=>(a.optFigs||[]).forEach(id=>{if(id!=null&&id!=='')ids.push(String(id));}));
  return ids;
}
/** 勾選的題目（題目 id 的 Set）→ 剪貼內容。題幹敘述跟著小題走，沒寫東西的不帶。 */
function qcMake(picked){
  HIST.commit();
  const units=[],used=new Set();
  S.sections.forEach(s=>qcGroups(s).forEach(g=>{
    const subs=g.filter(q=>picked.has(q.id));if(!subs.length)return;
    const head=g[0].kind==='group'&&qFilled(g[0])?[g[0]]:[];
    const qs=[...head,...subs].map(q=>{
      const c=clone(q),next=s.qs[s.qs.indexOf(q)+1];
      if(c.withNext&&!(next&&picked.has(next.id)))delete c.withNext;
      return c;
    });
    qs.forEach(q=>qcFigIds(q).forEach(id=>used.add(id)));
    // 題幹敘述沒帶走時，小題各自獨立
    (qs[0].kind==='group'?[qs]:qs.map(q=>[q])).forEach(L=>units.push({type:s.type,name:s.name,pts:s.pts,qs:L}));
  }));
  return {v:1,t:Date.now(),from:examFileBase(),letter:optStyle()==='letter',units,figs:clone(S.figs.filter(f=>used.has(String(f.id))))};
}

// ---- 貼上 ----
/** 把圖加進這份考卷的圖庫；回傳 {原圖號: 新圖號}。 */
function qcAddFigs(figs){
  const map={};
  figs.forEach(f=>{
    const c=clone(f),id=c.id=S.nextFig++;map[String(f.id)]=id;
    if(c.kind==='image')c.file='img-'+id+(/\.[^.]+$/.exec(c.file||'')||['.png'])[0];
    S.figs.push(c);
  });
  return map;
}
/** 題目裡所有記圖號的地方換成新圖號；圖庫裡已經沒有的圖就拿掉。 */
function qcRemapFigs(q,map){
  const one=id=>id==null||id===''?null:map[String(id)]??null,list=L=>L.map(one).filter(id=>id!=null);
  const keys=o=>Object.fromEntries(Object.entries(o).flatMap(([k,v])=>map[k]!=null?[[map[k],v]]:/^g\d+$/.test(k)?[[k,v]]:[]));   // g1、g2… 是排成一列的圖組，不是圖號
  const ids=list(figIds(q));
  q.figId=ids.length?ids[0]:null;if(ids.length>1)q.moreFigs=ids.slice(1);else delete q.moreFigs;
  q.optFigs=(q.optFigs||[]).map(one);
  Object.values(q.alts||{}).forEach(a=>{if(a.optFigs)a.optFigs=a.optFigs.map(one);});
  if(q.solFigs)setSolFigs(q,list(q.solFigs));
  if(q.figAt)q.figAt=keys(q.figAt);
  if(q.figFit&&q.figFit.r)q.figFit.r=keys(q.figFit.r);
  Object.values(q.figGrp||{}).forEach(g=>{g.ids=list(g.ids).map(String);if(g.ws)g.ws=keys(g.ws);});
}
/** 找同題型的最後一個大題；沒有就照題型順序新增，名稱和每題配分跟原本的大題一樣。 */
function qcSection(u,fresh){
  let s=[...S.sections].reverse().find(x=>x.type===u.type);if(s)return s;
  s=newSection(u.type);s.pts=u.pts||'';if(u.type!=='fill'&&u.name)s.name=u.name;
  const rank=TYPE_ORDER.indexOf(u.type),at=S.sections.findIndex(x=>TYPE_ORDER.indexOf(x.type)>rank);
  S.sections.splice(at<0?S.sections.length:at,0,s);fresh.add(s);
  return s;
}
/** 放在大題的哪裡：通常是最後面。混合題裡沒有題幹敘述的小題，要放在別人的題幹敘述前面，才不會變成那一組的小題。 */
function qcPlace(s,u){
  const at=s.type==='mixed'&&u.qs[0].kind!=='group'?s.qs.findIndex(q=>q.kind==='group'&&qFilled(q)):-1;
  return at<0?s.qs.length:at;
}
/** 貼上；回傳 {first: 第一題的 id, n: 題數, made: 新增的大題名稱, check: 詳解的選項編號要不要核對}。 */
function qcPaste(clip){
  HIST.commit();
  const map=qcAddFigs(clip.figs),fresh=new Set();let first=null,check=false;
  clip.units.forEach(u=>{
    const s=qcSection(u,fresh),qs=u.qs.map(clone);
    qs.forEach(q=>{
      q.id=newId();if(first===null)first=q.id;
      q.inc=true;q.pbAfter=false;q.collapsed=true;delete q.label;   // 題號和換頁照這份考卷
      if(!fresh.has(s)&&String(s.pts||'').trim())q.pts='';           // 配分照這份考卷的大題設定
      if(isChoiceQ(q)){
        if(clip.letter)q.sol=bankSol(q.sol||'',q.opts.length);
        else if(optStyle()==='letter'&&/[(（][1-9][)）]/.test(q.sol||''))check=true;
      }
      qcRemapFigs(q,map);
    });
    s.qs.splice(qcPlace(s,u),0,...qs);s.collapsed=false;
  });
  lastFocusQ=first;settingsBuilt=false;rerender();HIST.commit();
  return {first,n:qcCount(clip.units),made:[...fresh].map(s=>noBox(s.name)),check};
}
/** 貼上之後捲到第一題，並告訴老師結果。 */
function qcPasteAndTell(clip){
  const r=qcPaste(clip);
  toast('已貼上 '+r.n+' 題，題號已重新編排。'+(r.made.length?'新增了大題「'+r.made.join('」「')+'」，請核對配分和說明。':'')+(r.check?'這份考卷的選項是 (A)(B)，詳解裡寫的 (1)(2) 請自己核對。':''),()=>HIST.undo());
  setTimeout(()=>{const el=document.querySelector(`#sections [data-qid="${r.first}"]`);if(el){markProg();el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.add('flash');}},30);
}

// ---- 視窗 ----
const QC_KEY=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘V':'Ctrl+V';
/** 題目清單：每題一個勾選框；題幹敘述的勾選框管整組。picked 是勾選的題目 id，改變時呼叫 onchange。 */
function qcList(picked,onchange){
  const comp=compute(),sync=[],redraw=()=>{sync.forEach(f=>f());onchange();};
  const row=(cls,ids,...label)=>{
    const cb=h('input',{type:'checkbox'});
    cb.addEventListener('change',()=>{ids.forEach(id=>cb.checked?picked.add(id):picked.delete(id));redraw();});
    sync.push(()=>{const n=ids.filter(id=>picked.has(id)).length;cb.checked=n>0&&n===ids.length;cb.indeterminate=n>0&&n<ids.length;});
    return h('label',{class:'qc-r '+cls},cb,h('span',{},...label));
  };
  const no=q=>((comp.info[q.id]||{}).label||'—').replace(/\.$/,'')+'　';
  const qRow=(q,cls)=>row(cls,[q.id],h('b',{},no(q)),...stemPeek(q,60),q.inc===false?h('span',{class:'hint'},'（未排進考卷）'):null);
  const box=h('div',{class:'qc-list'},S.sections.filter(s=>s.qs.some(q=>q.kind!=='group')).map(s=>h('div',{class:'qc-sec',style:tcStyle(s.type)},
    row('qc-h',s.qs.filter(q=>q.kind!=='group').map(q=>q.id),(comp.secs[s.id].no)+'. '+noBox(s.name)),
    qcGroups(s).flatMap(g=>{
      const subs=g.filter(q=>q.kind!=='group');if(!subs.length)return [];
      if(g[0].kind!=='group'||!qFilled(g[0]))return subs.map(q=>qRow(q,''));
      return [row('',subs.map(q=>q.id),h('b',{},'題組　'),...stemPeek(g[0],60)),...subs.map(q=>qRow(q,'qc-sub'))];
    }))));
  redraw();
  return box;
}

/** given＝剛從系統剪貼簿貼進來的題目；沒有就用這個瀏覽器最近一次複製的。 */
async function openQcDlg(given){
  if(document.getElementById('qcDlg'))return;
  const clip=given||await qcGet();if(document.getElementById('qcDlg'))return;
  const picked=new Set();
  const box=modalBox('qcDlg','複製／貼上題目',null,close=>{
    const bCopy=h('button',{type:'button',class:'btn'+(clip?'':' primary'),id:'qcCopy',onclick:async()=>{
      bCopy.disabled=true;
      const c=qcMake(picked),[sys,shared]=await Promise.all([qcToSystem(c),qcPut(c)]);close();
      toast('已複製 '+qcCount(c.units)+' 題。'+(sys?'到另一份考卷按 '+QC_KEY+' 就能貼上。':shared?'到另一份考卷按「複製／貼上題目」就能貼上（要在同一個瀏覽器、同一個使用者）。':'這個瀏覽器不讓網頁共用資料，請在這個分頁「開啟舊檔」換成另一份考卷，再按「複製／貼上題目」。'));
    }});
    const show=()=>{bCopy.disabled=!picked.size;bCopy.classList.toggle('primary',!clip||picked.size>0);bCopy.textContent=picked.size?'複製選取的 '+picked.size+' 題':'複製選取的題目';};
    const some=S.sections.some(s=>s.qs.some(q=>q.kind!=='group'));
    const list=some?qcList(picked,show):h('div',{class:'hint'},'這份考卷還沒有題目可以複製。');show();
    const bPaste=clip&&h('button',{type:'button',class:'btn primary',id:'qcPaste',onclick:()=>{close();qcPasteAndTell(clip);}},'貼到這份考卷');
    setTimeout(()=>(bPaste||bCopy).focus(),0);
    return [h('div',{style:'font-weight:700;font-size:17px'},'複製／貼上題目'),
      clip?h('div',{class:'qc-clip'},h('div',{style:'flex:1 1 240px;min-width:0'},h('b',{},'已複製 '+qcCount(clip.units)+' 題'),'，來自「'+clip.from+'」（'+relTime(clip.t)+'）',
        h('div',{class:'hint'},'會放進相同題型的大題，沒有那個大題就自動新增。原本那份考卷不變。')),bPaste):null,
      h('div',{class:'hint',style:'margin-top:8px'},'在別份考卷複製過題目？直接按 '+QC_KEY+' 貼到這份考卷，不同 Chrome 使用者、無痕視窗都可以。'),
      h('div',{style:'font-weight:700;margin:12px 0 4px'},'從這份考卷複製'),
      h('div',{class:'hint'},'勾選題目後複製，選項、解答、詳解、圖和表格都會一起帶走；題組的小題會連同題幹敘述。'),
      list,
      h('div',{class:'qc-foot'},h('button',{type:'button',class:'btn',id:'qcClose',onclick:close},'關閉'),some?bCopy:null)];
  },680);
  box.ov.addEventListener('qc-paste',e=>{box.close();qcPasteAndTell(e.detail);});
}
$('#btnCopyQ').onclick=()=>openQcDlg();
